(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var notesEl = $('notes'), msgEl = $('notesMsg');
  var quizCard = $('quizCard'), questionsEl = $('questions');
  var askInput = $('askInput'), askResult = $('askResult');
  var photoPanel = $('photoPanel'), photoImg = $('photoImg'), photoOverlay = $('photoOverlay'), ocrStatus = $('ocrStatus');
  var ocrLines = [], ocrImgSize = null;
  var camStream = null;
  var chatHistory = [];
  var llmConfig = null;
  try { llmConfig = JSON.parse(localStorage.getItem('monkeyLLM') || 'null'); } catch (e) { llmConfig = null; }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function highlight(sentence, start, end) {
    return esc(sentence.slice(0, start)) + '<mark>' +
      esc(sentence.slice(start, end)) + '</mark>' + esc(sentence.slice(end));
  }
  function showMsg(text, type) { msgEl.textContent = text; msgEl.className = 'msg ' + type; }
  function hideMsg() { msgEl.className = 'msg'; msgEl.textContent = ''; }

  /* ---------- 图片高亮 ---------- */
  function clearImageHighlights() { photoOverlay.innerHTML = ''; }
  function drawImageHighlights(lines) {
    clearImageHighlights();
    if (!ocrImgSize || !lines.length) return false;
    lines.forEach(function (ln) {
      var b = ln.bbox;
      var box = document.createElement('div');
      box.className = 'hl-box';
      box.style.left = (b.x0 / ocrImgSize.w * 100) + '%';
      box.style.top = (b.y0 / ocrImgSize.h * 100) + '%';
      box.style.width = ((b.x1 - b.x0) / ocrImgSize.w * 100) + '%';
      box.style.height = ((b.y1 - b.y0) / ocrImgSize.h * 100) + '%';
      photoOverlay.appendChild(box);
    });
    return true;
  }

  /* ---------- 出题与判分 ---------- */
  function renderQuestions(questions) {
    questionsEl.innerHTML = '';
    quizCard.style.display = '';
    questions.forEach(function (q, i) {
      var card = document.createElement('div');
      card.className = 'qcard';
      var tag = q.kind === 'cloze' ? '第 ' + (i + 1) + ' 题 · 填空' : '第 ' + (i + 1) + ' 题 · 判断';
      var html = '<div class="qhead"><span class="qtag">' + tag + '</span>';
      if (q.kb) {
        html += '<span class="kbtag">知识库 · ' + esc(q.kb.level) + ' · ' + esc(q.kb.subject) + '</span>';
      } else {
        html += '<span class="kbtag none">仅依据笔记</span>';
      }
      html += '</div><p class="qprompt">' + esc(q.prompt) + '</p>';
      if (q.kind === 'cloze') {
        html += '<div class="answerrow"><input id="ans' + i + '" placeholder="填写答案">' +
          '<button class="primary" id="sub' + i + '">提交答案</button></div>';
      } else {
        html += '<div class="answerrow"><button class="judgebtn" id="true' + i + '">对</button>' +
          '<button class="judgebtn" id="false' + i + '">错</button></div>';
      }
      html += '<div class="result" id="res' + i + '"></div>';
      card.innerHTML = html;
      questionsEl.appendChild(card);

      function finish(userAnswer) {
        var g = Quiz.gradeAnswer(q, userAnswer);
        var res = $('res' + i);
        var out;
        if (g.correct) {
          out = '<span class="ok">回答正确，真棒！</span>';
        } else {
          out = '<span class="bad">回答错误。</span> 正确答案：<mark>' + esc(g.correctAnswer) + '</mark>';
          if (q.kind === 'judge' && q.tampered) {
            out += '<div class="evidence"><span class="label">题目表述（数字已被篡改）</span>' +
              highlight(q.prompt, q.shown.start, q.shown.end) + '</div>';
          }
          out += '<div class="evidence"><span class="label">原文依据（笔记原句）</span>' +
            highlight(q.evidence.sentence, q.evidence.start, q.evidence.end) + '</div>';
          if (q.kb) {
            out += '<div class="kbsource">知识库依据（' + esc(q.kb.level) + ' · ' + esc(q.kb.subject) + '）：' +
              esc(q.kb.factText) + ' <a href="' + esc(q.kb.source.url) + '" target="_blank" rel="noopener">' +
              esc(q.kb.source.title) + '</a></div>';
          }
          if (ocrLines.length) {
            var matched = Quiz.mapEvidenceToLines(q.evidence.sentence, ocrLines);
            if (drawImageHighlights(matched)) {
              out += '<div class="imghint">已在上方照片中高亮对应内容。</div>';
              photoPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }
        }
        res.innerHTML = out;
        res.style.display = 'block';
        ['ans' + i, 'sub' + i, 'true' + i, 'false' + i].forEach(function (id) {
          var el = $(id);
          if (el) el.disabled = true;
        });
      }

      if (q.kind === 'cloze') {
        $('sub' + i).addEventListener('click', function () { finish($('ans' + i).value); });
        $('ans' + i).addEventListener('keydown', function (e) {
          if (e.key === 'Enter') finish($('ans' + i).value);
        });
      } else {
        $('true' + i).addEventListener('click', function () { finish('对'); });
        $('false' + i).addEventListener('click', function () { finish('错'); });
      }
    });
  }

  $('genBtn').addEventListener('click', function () {
    hideMsg();
    clearImageHighlights();
    var r = Quiz.generateQuestions(notesEl.value, Math.random, KB);
    if (r.error) { quizCard.style.display = 'none'; showMsg(r.error, 'error'); return; }
    renderQuestions(r.questions);
    quizCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  $('sampleBtn').addEventListener('click', function () {
    notesEl.value = Quiz.SAMPLE_NOTES;
    hideMsg();
    showMsg('已载入示例笔记（大学 · 计算机 · TCP/UDP）。点击“生成两道题”开始自测。', 'info');
  });

  /* ---------- 拍照 / 上传 / OCR ---------- */
  function handleImage(dataURL) {
    photoPanel.style.display = '';
    clearImageHighlights();
    ocrLines = []; ocrImgSize = null;
    photoImg.src = dataURL;
    photoImg.onload = function () {
      ocrImgSize = { w: photoImg.naturalWidth, h: photoImg.naturalHeight };
    };
    ocrStatus.textContent = '正在加载识别引擎并识别文字…';
    ocrStatus.className = 'ocrstatus busy';
    OCR.recognize(dataURL, function (m) {
      if (m.status === 'recognizing text') {
        ocrStatus.textContent = 'AI 识别中… ' + Math.round((m.progress || 0) * 100) + '%';
      }
    }).then(function (r) {
      ocrLines = r.lines;
      if (r.text) {
        notesEl.value = r.text;
        ocrStatus.textContent = '识别完成。文字已填入下方，可手动修改后点击“生成两道题”。';
        ocrStatus.className = 'ocrstatus done';
      } else {
        ocrStatus.textContent = '未识别到文字，请换更清晰的照片，或直接手动输入笔记。';
        ocrStatus.className = 'ocrstatus warn';
      }
    }).catch(function (e) {
      ocrStatus.textContent = '识别失败：' + e.message + '。可手动输入笔记。';
      ocrStatus.className = 'ocrstatus warn';
    });
  }

  $('uploadBtn').addEventListener('click', function () { $('fileInput').click(); });
  $('fileInput').addEventListener('change', function () {
    var f = $('fileInput').files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function () { handleImage(reader.result); };
    reader.readAsDataURL(f);
    $('fileInput').value = '';
  });

  $('cameraBtn').addEventListener('click', function () {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showMsg('当前环境不支持摄像头，请改用“上传图片”。', 'error');
      return;
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      .then(function (stream) {
        camStream = stream;
        $('camModal').style.display = 'flex';
        $('camVideo').srcObject = stream;
      })
      .catch(function (e) { showMsg('无法打开摄像头：' + e.message + '。请改用“上传图片”。', 'error'); });
  });
  function closeCam() {
    if (camStream) { camStream.getTracks().forEach(function (t) { t.stop(); }); camStream = null; }
    $('camModal').style.display = 'none';
  }
  $('camCancel').addEventListener('click', closeCam);
  $('camShot').addEventListener('click', function () {
    var v = $('camVideo');
    var c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    closeCam();
    handleImage(c.toDataURL('image/png'));
  });

  /* ---------- 向笔记提问 ---------- */
  function doAsk(question) {
    if (!question) return;
    var r = Quiz.askNotes(notesEl.value, question);
    var html = '<p class="askq">问题：' + esc(question) + '</p>';
    if (r.found) {
      html += '<div class="hit">' + esc(r.message);
      r.evidence.forEach(function (s) { html += '<blockquote>' + esc(s) + '</blockquote>'; });
      html += '</div>';
    } else {
      html += '<div class="refuse"><span class="label">拒答 · 不猜测</span>' + esc(r.message) + '</div>';
    }
    askResult.innerHTML = html;
    askResult.style.display = 'block';
  }
  $('askBtn').addEventListener('click', function () { doAsk(askInput.value.trim()); });
  askInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') doAsk(askInput.value.trim());
  });

  $('demoBtn').addEventListener('click', function () {
    notesEl.value = Quiz.SAMPLE_NOTES;
    quizCard.style.display = 'none';
    questionsEl.innerHTML = '';
    clearImageHighlights();
    askInput.value = Quiz.DEMO_QUESTION;
    showMsg('演示：已载入只讲 TCP/UDP 的示例笔记，并提出笔记完全没提到的问题——“' +
      Quiz.DEMO_QUESTION + '”。请看下方拒答结果。', 'info');
    doAsk(Quiz.DEMO_QUESTION);
    askResult.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  /* ---------- 小猴子智能体对话 ---------- */
  var chatPanel = $('chatPanel'), chatMsgs = $('chatMsgs'), chatInput = $('chatInput');
  var greeted = false;

  function modeLabel() {
    $('chatMode').textContent = (llmConfig && llmConfig.apiKey) ? '大模型模式' : '离线知识库模式';
  }
  function appendBubble(role, html) {
    var div = document.createElement('div');
    div.className = 'bubble ' + role;
    div.innerHTML = html;
    chatMsgs.appendChild(div);
    chatMsgs.scrollTop = chatMsgs.scrollHeight;
    return div;
  }
  function agentHTML(res) {
    var html = esc(res.text).replace(/\n/g, '<br>');
    if (res.sources && res.sources.length) {
      html += '<div class="chips">';
      res.sources.forEach(function (s) {
        html += '<a class="chip" href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a>';
      });
      html += '</div>';
    }
    return html;
  }
  function openChat() {
    chatPanel.style.display = 'flex';
    $('monkeyFab').style.display = 'none';
    $('fabLabel').style.display = 'none';
    modeLabel();
    if (!greeted) {
      greeted = true;
      appendBubble('agent', '你好呀，我是<b>小猴学伴</b>！可以问我知识类问题（覆盖小学、初中、高中、大学各科目）。' +
        '我只依据内置知识库和你的笔记回答，查不到就会明说，绝不乱猜。');
    }
    chatInput.focus();
  }
  function closeChat() {
    chatPanel.style.display = 'none';
    $('monkeyFab').style.display = '';
    $('fabLabel').style.display = '';
  }
  $('monkeyFab').addEventListener('click', openChat);
  $('peekMonkey').addEventListener('click', openChat);
  $('chatClose').addEventListener('click', closeChat);

  function sendChat() {
    var q = chatInput.value.trim();
    if (!q) return;
    chatInput.value = '';
    appendBubble('user', esc(q));
    chatHistory.push({ role: 'user', content: q });
    var typing = appendBubble('agent typing', '小猴思考中…');
    Agent.answer(q, notesEl.value, KB, llmConfig, chatHistory.slice(0, -1))
      .then(function (res) {
        typing.remove();
        appendBubble('agent', agentHTML(res));
        chatHistory.push({ role: 'assistant', content: res.text });
        if (chatHistory.length > 12) chatHistory = chatHistory.slice(-12);
      })
      .catch(function (e) {
        typing.remove();
        appendBubble('agent', '出错了：' + esc(e.message));
      });
  }
  $('chatSend').addEventListener('click', sendChat);
  chatInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') sendChat();
  });

  $('chatSettingsBtn').addEventListener('click', function () {
    var box = $('chatSettings');
    var show = box.style.display === 'none' || !box.style.display;
    box.style.display = show ? 'block' : 'none';
    if (show && llmConfig) {
      $('cfgBase').value = llmConfig.baseURL || '';
      $('cfgModel').value = llmConfig.model || '';
      $('cfgKey').value = llmConfig.apiKey || '';
    }
  });
  $('cfgSave').addEventListener('click', function () {
    llmConfig = {
      baseURL: $('cfgBase').value.trim(),
      model: $('cfgModel').value.trim(),
      apiKey: $('cfgKey').value.trim()
    };
    localStorage.setItem('monkeyLLM', JSON.stringify(llmConfig));
    modeLabel();
    $('chatSettings').style.display = 'none';
    appendBubble('agent', llmConfig.apiKey ? '已切换到大模型模式（回答仍限定在知识库与笔记范围内）。' : '已保存。未填 Key，继续使用离线知识库模式。');
  });
  $('cfgClear').addEventListener('click', function () {
    llmConfig = null;
    localStorage.removeItem('monkeyLLM');
    $('cfgBase').value = ''; $('cfgModel').value = ''; $('cfgKey').value = '';
    modeLabel();
    appendBubble('agent', '已清除大模型配置，回到离线知识库模式。');
  });

  /* ---------- file:// 提示 ---------- */
  if (location.protocol === 'file:') {
    $('fileTip').style.display = 'block';
    $('cameraBtn').disabled = true;
    $('uploadBtn').disabled = true;
    $('cameraBtn').title = '请先通过“启动工具.bat”打开本页面';
    $('uploadBtn').title = '请先通过“启动工具.bat”打开本页面';
  }
})();