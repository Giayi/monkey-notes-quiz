(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.Quiz = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SAMPLE_NOTES =
    'TCP 通过三次握手建立连接。' +
    '第一次握手客户端发送 SYN 报文。' +
    '第二次握手服务器回复 SYN+ACK 报文。' +
    '第三次握手客户端发送 ACK 报文。' +
    'TCP 首部固定部分长度为 20 字节。' +
    'UDP 首部长度为 8 字节。' +
    'TCP 提供面向连接的可靠传输。' +
    'UDP 提供无连接的不可靠传输。';

  var DEMO_QUESTION = '光合作用的场所是什么？';

  var STOP_TERMS = ['我们', '你们', '他们', '今天', '明天', '昨天', '一起', '非常', '可以', '因为', '所以', '但是', '如果', '就是', '还有', '这个', '那个'];

  var STOP_CHARS = '什吗呢么哪如请的了是在有和与怎为多何少个下我一告解释很都还就';

  function splitSentences(notes) {
    return String(notes || '')
      .split(/[。！？!?；;\n]+/)
      .map(function (s) { return s.trim(); })
      .filter(function (s) {
        return s.length >= 4 && (/[\u4e00-\u9fff]/.test(s) || /[a-zA-Z0-9]/.test(s));
      });
  }

  function halfWidth(s) {
    return String(s).replace(/[\uff10-\uff19]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0xfee0);
    });
  }

  function normalizeAnswer(s) {
    return String(s || '')
      .replace(/[\uff01-\uff5e]/g, function (c) {
        return String.fromCharCode(c.charCodeAt(0) - 0xfee0);
      })
      .replace(/\u3000/g, ' ')
      .replace(/\s+/g, '')
      .toLowerCase();
  }

  function extractDefinition(s) {
    var subject, link, rest;
    var mc = s.match(/^([^：:]{2,30})[：:]\s*(.{2,})$/);
    if (mc) {
      subject = mc[1]; link = '：'; rest = mc[2];
    } else {
      var m = s.match(/是指|指的是|被称为|称为|叫做|是|(?<![因认作成以难])为/);
      if (!m || m.index < 2 || m.index > 30) return null;
      subject = s.slice(0, m.index); link = m[0]; rest = s.slice(m.index + m[0].length);
    }
    if (rest.length < 2) return null;
    var clause = rest.split(/[，、；,]/)[0].trim();
    if (clause.length < 2) return null;
    var start = s.indexOf(clause, s.length - rest.length);
    if (start < 0) return null;
    return {
      type: 'definition', sentence: s,
      subject: subject, link: link, value: clause, index: start,
      full: rest === clause
    };
  }

  function extractFacts(sentences) {
    var facts = [];
    sentences.forEach(function (s, si) {
      var hw = halfWidth(s);
      var m = hw.match(/\d+(?:\.\d+)?/);
      if (m) {
        facts.push({
          type: 'number', si: si, sentence: s,
          value: s.slice(m.index, m.index + m[0].length), index: m.index
        });
        return;
      }
      var d = extractDefinition(s);
      if (d) { d.si = si; facts.push(d); }
    });
    return facts;
  }

  function shuffle(arr, rng) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function tamperNumber(value) {
    var n = parseFloat(value);
    var out = n === 0 ? 1 : n * 2;
    var s = String(out);
    return s === value ? String(n + 1) : s;
  }

  function makeCloze(fact) {
    var start = fact.index, end = fact.index + fact.value.length, answer = fact.value;
    if (fact.type === 'definition' && fact.value.length > 16) {
      start = 0; end = fact.subject.length; answer = fact.subject;
    }
    var prompt = fact.sentence.slice(0, start) + '____' + fact.sentence.slice(end);
    return {
      kind: 'cloze',
      prompt: prompt,
      answer: answer,
      evidence: { sentence: fact.sentence, start: start, end: end }
    };
  }

  function makeTermCloze(sentence) {
    var runs = (sentence.match(/[\u4e00-\u9fff]{2,8}/g) || []).filter(function (r) {
      if (STOP_TERMS.indexOf(r) >= 0) return false;
      for (var i = 0; i < r.length; i++) {
        if (STOP_CHARS.indexOf(r[i]) < 0) return true;
      }
      return false;
    });
    if (!runs.length) return null;
    runs.sort(function (a, b) { return b.length - a.length; });
    var term = runs[0];
    var idx = sentence.indexOf(term);
    return {
      kind: 'cloze',
      prompt: sentence.slice(0, idx) + '____' + sentence.slice(idx + term.length),
      answer: term,
      evidence: { sentence: sentence, start: idx, end: idx + term.length }
    };
  }

  function makeVerbatimJudge(sentence) {
    return {
      kind: 'judge',
      prompt: sentence,
      answer: '对',
      tampered: false,
      shown: { start: 0, end: sentence.length },
      evidence: { sentence: sentence, start: 0, end: sentence.length }
    };
  }

  function makeJudge(fact, allFacts, rng) {
    var tamper = rng() < 0.5;
    var statement = fact.sentence;
    var shownStart = fact.index, shownEnd = fact.index + fact.value.length;
    if (fact.type === 'number') {
      if (tamper) {
        var fake = tamperNumber(fact.value);
        statement = fact.sentence.slice(0, fact.index) + fake +
          fact.sentence.slice(fact.index + fact.value.length);
        shownEnd = fact.index + fake.length;
      }
    } else {
      var other = null;
      for (var i = 0; i < allFacts.length; i++) {
        var f = allFacts[i];
        if (f.type === 'definition' && f.si !== fact.si && f.value !== fact.value) { other = f; break; }
      }
      if (tamper && other && fact.full && other.full) {
        statement = fact.subject + fact.link + other.value;
        shownEnd = fact.index + other.value.length;
      } else {
        tamper = false;
      }
    }
    return {
      kind: 'judge',
      prompt: statement,
      answer: tamper ? '错' : '对',
      tampered: tamper,
      shown: { start: shownStart, end: shownEnd },
      evidence: {
        sentence: fact.sentence,
        start: fact.index,
        end: fact.index + fact.value.length
      }
    };
  }

  function generateQuestions(notes, rng, kb) {
    rng = rng || Math.random;
    var sentences = splitSentences(notes);
    if (!sentences.length) {
      return { error: '笔记为空或没有完整句子，请先粘贴一段课程笔记。' };
    }
    var facts = extractFacts(sentences);
    if (sentences.length < 2) {
      return { error: '笔记内容太少：至少需要两句完整的话才能出两道题，请补充笔记。' };
    }
    var pool = shuffle(facts, rng);
    var q1Fact = null, q2Fact = null;
    for (var i = 0; i < pool.length; i++) {
      if (pool[i].type === 'number') { q1Fact = pool[i]; break; }
    }
    if (!q1Fact && pool.length) q1Fact = pool[0];
    if (q1Fact) {
      for (var j = 0; j < pool.length; j++) {
        if (pool[j].si !== q1Fact.si && pool[j].type === 'number') { q2Fact = pool[j]; break; }
      }
      if (!q2Fact) {
        for (var k = 0; k < pool.length; k++) {
          if (pool[k].si !== q1Fact.si) { q2Fact = pool[k]; break; }
        }
      }
    }
    var q1, q2;
    if (q1Fact && q2Fact) {
      q1 = makeCloze(q1Fact);
      q2 = makeJudge(q2Fact, facts, rng);
    } else {
      var usedSi = {};
      if (q1Fact) {
        q1 = makeCloze(q1Fact);
        usedSi[q1Fact.si] = true;
      } else {
        var order = shuffle(sentences.map(function (s, idx) { return idx; }), rng);
        for (var a = 0; a < order.length; a++) {
          var tc = makeTermCloze(sentences[order[a]]);
          if (tc) { q1 = tc; usedSi[order[a]] = true; break; }
        }
      }
      if (!q1) {
        return { error: '笔记中找不到可填空的关键词或事实，请补充含数字、定义或具体名词的句子。' };
      }
      if (q2Fact) {
        q2 = makeJudge(q2Fact, facts, rng);
      } else {
        for (var b = 0; b < sentences.length; b++) {
          if (!usedSi[b] && sentences[b].length >= 6) { q2 = makeVerbatimJudge(sentences[b]); break; }
        }
      }
      if (!q2) {
        return { error: '笔记句子太少，无法出第二道题，请再补充一句完整的话。' };
      }
    }
    var questions = [q1, q2];
    if (kb) {
      questions.forEach(function (q) { q.kb = matchKB(q.evidence.sentence, kb); });
    }
    return { questions: questions };
  }

  var TRUE_WORDS = ['对', '正确', '是', 'true', 't', 'yes', 'y', '√', 'v'];
  var FALSE_WORDS = ['错', '错误', '否', '不对', 'false', 'f', 'no', 'n', '×', 'x'];

  function gradeAnswer(question, userInput) {
    var u = normalizeAnswer(userInput);
    var correct;
    if (question.kind === 'cloze') {
      correct = u !== '' && u === normalizeAnswer(question.answer);
    } else {
      if (TRUE_WORDS.indexOf(u) >= 0) correct = question.answer === '对';
      else if (FALSE_WORDS.indexOf(u) >= 0) correct = question.answer === '错';
      else correct = false;
    }
    return { correct: correct, correctAnswer: question.answer };
  }

  function tokenize(text) {
    var tokens = { words: [], bigrams: [] };
    var lower = String(text || '').toLowerCase();
    var words = lower.match(/[a-z0-9]{2,}/g) || [];
    tokens.words = words;
    var runs = String(text || '').match(/[\u4e00-\u9fff]+/g) || [];
    var seen = {};
    runs.forEach(function (run) {
      if (run.length === 1) return;
      for (var i = 0; i < run.length - 1; i++) {
        var bg = run.slice(i, i + 2);
        if (STOP_CHARS.indexOf(bg[0]) >= 0 || STOP_CHARS.indexOf(bg[1]) >= 0) continue;
        if (!seen[bg]) { seen[bg] = true; tokens.bigrams.push(bg); }
      }
    });
    return tokens;
  }

  function askNotes(notes, question) {
    var sentences = splitSentences(notes);
    if (!sentences.length) {
      return { found: false, reason: 'empty', evidence: [], message: '笔记为空，请先粘贴笔记内容。' };
    }
    var tokens = tokenize(question);
    if (!tokens.words.length && !tokens.bigrams.length) {
      return { found: false, reason: 'nokeywords', evidence: [], message: '问题中没有可检索的关键词，请换一种问法。' };
    }
    var scored = sentences.map(function (s) {
      var lower = s.toLowerCase();
      var wordHits = tokens.words.filter(function (w) { return lower.indexOf(w) >= 0; }).length;
      var bgHits = tokens.bigrams.filter(function (b) { return s.indexOf(b) >= 0; }).length;
      return { sentence: s, wordHits: wordHits, bgHits: bgHits, score: wordHits * 3 + bgHits };
    });
    var relevant = scored.filter(function (x) { return x.wordHits >= 1 || x.bgHits >= 2; });
    if (!relevant.length) {
      return {
        found: false, reason: 'notcovered', evidence: [],
        message: '笔记中未找到与该问题相关的内容。本工具只依据笔记原文回答，不做猜测；请补充相关笔记后再提问。'
      };
    }
    relevant.sort(function (a, b) { return b.score - a.score; });
    return {
      found: true, reason: 'matched',
      evidence: relevant.slice(0, 3).map(function (x) { return x.sentence; }),
      message: '根据笔记，相关原文如下（仅摘录原文，不作推断）：'
    };
  }

  function matchKB(sentence, kb) {
    if (!kb || !sentence) return null;
    var lower = sentence.toLowerCase();
    var best = null, bestScore = 0;
    kb.ENTRIES.forEach(function (e) {
      var kwHits = e.keywords.filter(function (k) {
        return lower.indexOf(k.toLowerCase()) >= 0;
      }).length;
      e.facts.forEach(function (f) {
        var ft = tokenize(f.text);
        var bgHits = ft.bigrams.filter(function (b) { return sentence.indexOf(b) >= 0; }).length;
        var sim = ft.bigrams.length ? bgHits / ft.bigrams.length : 0;
        var wordHits = ft.words.filter(function (w) { return lower.indexOf(w) >= 0; }).length;
        var score = kwHits * 2 + sim * 4 + wordHits * 2;
        if (score > bestScore && (kwHits >= 1 || sim >= 0.5 || wordHits >= 1)) {
          bestScore = score;
          best = { entryId: e.id, level: e.level, subject: e.subject, factText: f.text, source: f.source };
        }
      });
    });
    return best;
  }

  function normText(s) {
    return String(s || '').replace(/[\s，。；、：！？,.:;!?“”"'（）()\u3000]/g, '');
  }

  function mapEvidenceToLines(sentence, lines) {
    var sn = normText(sentence);
    if (!sn || !lines || !lines.length) return [];
    var out = [];
    lines.forEach(function (ln) {
      var lt = normText(ln.text);
      if (lt.length < 2) return;
      if (sn.indexOf(lt) >= 0) { out.push(ln); return; }
      var total = 0, hit = 0;
      for (var i = 0; i < lt.length - 1; i++) {
        total++;
        if (sn.indexOf(lt.slice(i, i + 2)) >= 0) hit++;
      }
      if (total && hit / total >= 0.6) out.push(ln);
    });
    return out;
  }

  return {
    SAMPLE_NOTES: SAMPLE_NOTES,
    DEMO_QUESTION: DEMO_QUESTION,
    splitSentences: splitSentences,
    normalizeAnswer: normalizeAnswer,
    tokenize: tokenize,
    generateQuestions: generateQuestions,
    gradeAnswer: gradeAnswer,
    askNotes: askNotes,
    matchKB: matchKB,
    mapEvidenceToLines: mapEvidenceToLines
  };
});