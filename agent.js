(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./quiz.js'), require('./kb.js'));
  } else {
    root.Agent = factory(root.Quiz, root.KB);
  }
})(typeof self !== 'undefined' ? self : this, function (Quiz, KB) {
  'use strict';

  var REFUSE = '这个问题在知识库和你的笔记里都没有提到，我不猜测答案。可以补充相关笔记，或换一个问题问我。';

  function retrieve(question, notes, kb) {
    kb = kb || KB;
    var t = Quiz.tokenize(question);
    var lower = String(question || '').toLowerCase();
    var kbHits = [];
    kb.ENTRIES.forEach(function (e) {
      var kwHits = e.keywords.filter(function (k) {
        return lower.indexOf(k.toLowerCase()) >= 0;
      }).length;
      e.facts.forEach(function (f) {
        var ft = Quiz.tokenize(f.text);
        var wordHits = ft.words.filter(function (w) { return lower.indexOf(w) >= 0; }).length;
        var bgHits = ft.bigrams.filter(function (b) { return question.indexOf(b) >= 0; }).length;
        var score = kwHits * 2 + wordHits * 3 + bgHits;
        if (kwHits >= 1 || wordHits >= 1 || bgHits >= 2) {
          kbHits.push({ score: score, level: e.level, subject: e.subject, text: f.text, source: f.source });
        }
      });
    });
    kbHits.sort(function (a, b) { return b.score - a.score; });
    var noteRes = Quiz.askNotes(notes || '', question);
    return {
      kbFacts: kbHits.slice(0, 3),
      noteLines: noteRes.found ? noteRes.evidence : []
    };
  }

  function answerOffline(question, notes, kb) {
    var r = retrieve(question, notes, kb);
    if (!r.kbFacts.length && !r.noteLines.length) {
      return { mode: 'offline', found: false, text: REFUSE, sources: [], noteLines: [] };
    }
    var parts = [];
    var sources = [];
    if (r.kbFacts.length) {
      var f = r.kbFacts[0];
      parts.push('根据知识库（' + f.level + ' · ' + f.subject + '）：' + f.text);
      sources.push(f.source);
      r.kbFacts.slice(1).forEach(function (g) {
        if (g.text !== f.text) {
          parts.push('补充：' + g.text);
          if (!sources.some(function (s) { return s.url === g.source.url; })) sources.push(g.source);
        }
      });
    }
    if (r.noteLines.length) {
      parts.push('你的笔记中也提到：' + r.noteLines.join('；'));
    }
    return { mode: 'offline', found: true, text: parts.join('\n'), sources: sources, noteLines: r.noteLines };
  }

  function buildContext(question, notes, kb) {
    var r = retrieve(question, notes, kb);
    var lines = [];
    r.kbFacts.forEach(function (f) {
      lines.push('[知识库 ' + f.level + '·' + f.subject + '] ' + f.text + '（来源：' + f.source.title + ' ' + f.source.url + '）');
    });
    Quiz.splitSentences(notes || '').slice(0, 30).forEach(function (s) {
      lines.push('[笔记] ' + s);
    });
    return { retrieval: r, context: lines.join('\n') };
  }

  function answerLLM(question, notes, kb, config, history) {
    var built = buildContext(question, notes, kb);
    var system =
      '你是学习工具里的IP形象“小猴学伴”，一只友好活泼的小猴子。回答规则：' +
      '1. 只能依据下面提供的【资料】（知识库条目与用户笔记）回答知识问题；' +
      '2. 资料中没有的内容，必须明确回答“资料中未提及，我不猜测”，绝不编造；' +
      '3. 回答简洁友好，引用知识库时带上来源链接；' +
      '4. 用中文回答。\n\n【资料】\n' + (built.context || '（空）');
    var messages = [{ role: 'system', content: system }];
    (history || []).slice(-6).forEach(function (m) { messages.push(m); });
    messages.push({ role: 'user', content: question });
    var url = String(config.baseURL || '').replace(/\/+$/, '') + '/chat/completions';
    return fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + config.apiKey
      },
      body: JSON.stringify({ model: config.model, messages: messages, temperature: 0.2 })
    }).then(function (resp) {
      if (!resp.ok) throw new Error('接口返回 ' + resp.status);
      return resp.json();
    }).then(function (data) {
      var text = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      if (!text) throw new Error('接口未返回内容');
      return { mode: 'llm', found: true, text: text, sources: built.retrieval.kbFacts.map(function (f) { return f.source; }), noteLines: built.retrieval.noteLines };
    });
  }

  function answer(question, notes, kb, config, history) {
    if (config && config.apiKey && config.baseURL && config.model) {
      return answerLLM(question, notes, kb, config, history).catch(function (e) {
        var off = answerOffline(question, notes, kb);
        off.text = '（大模型调用失败：' + e.message + '，已回退到离线知识库回答）\n' + off.text;
        off.mode = 'offline-fallback';
        return off;
      });
    }
    return Promise.resolve(answerOffline(question, notes, kb));
  }

  return {
    REFUSE: REFUSE,
    retrieve: retrieve,
    answerOffline: answerOffline,
    answer: answer
  };
});