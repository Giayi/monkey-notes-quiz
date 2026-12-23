#!/usr/bin/env node
/* 运行示例：node demo.js —— 在终端完整演示 出题 → 判分溯源 → 拒答 → 小猴问答 */
'use strict';

var Quiz = require('./quiz.js');
var KB = require('./kb.js');
var Agent = require('./agent.js');

function line() { console.log('─'.repeat(62)); }
function head(title) { line(); console.log(title); line(); }
function mark(sentence, start, end) {
  return sentence.slice(0, start) + '【' + sentence.slice(start, end) + '】' + sentence.slice(end);
}

// 固定随机种子，保证每次运行输出一致，便于对照 README
var seed = 42;
function rng() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }

var notes = Quiz.SAMPLE_NOTES;

head('① 示例笔记（大学 · 计算机 · TCP/UDP）');
Quiz.splitSentences(notes).forEach(function (s) { console.log('  ' + s + '。'); });

head('② 生成两道自测题');
var result = Quiz.generateQuestions(notes, rng, KB);
if (result.error) { console.error(result.error); process.exit(1); }
var questions = result.questions;
questions.forEach(function (q, i) {
  console.log('  第 ' + (i + 1) + ' 题（' + (q.kind === 'cloze' ? '填空' : '判断') + '）：' + q.prompt);
  if (q.kb) console.log('    知识库标注：' + q.kb.level + ' · ' + q.kb.subject + '（来源：' + q.kb.source.title + ' ' + q.kb.source.url + '）');
});

head('③ 故意答错 → 显示正确答案与笔记原文依据');
questions.forEach(function (q, i) {
  var wrong = q.kind === 'cloze' ? '99' : (q.answer === '对' ? '错' : '对');
  var g = Quiz.gradeAnswer(q, wrong);
  console.log('  第 ' + (i + 1) + ' 题 我的作答：' + wrong + ' → ' + (g.correct ? '✔ 正确' : '✘ 答错'));
  console.log('    正确答案：' + g.correctAnswer);
  console.log('    原文依据：' + mark(q.evidence.sentence, q.evidence.start, q.evidence.end) + '。');
  if (q.kind === 'judge' && q.tampered) {
    console.log('    篡改对照：题目把原文中的「' + q.evidence.sentence.slice(q.evidence.start, q.evidence.end) +
      '」改成了「' + q.prompt.slice(q.shown.start, q.shown.end) + '」');
  }
});

head('④ 向笔记提问：命中的摘录原文，未提及的明确拒答');
var covered = 'UDP 首部长度是多少？';
var a1 = Quiz.askNotes(notes, covered);
console.log('  问：' + covered);
console.log('  答：' + a1.message);
a1.evidence.forEach(function (s) { console.log('    · ' + s + '。'); });
console.log();
var uncovered = Quiz.DEMO_QUESTION;
var a2 = Quiz.askNotes(notes, uncovered);
console.log('  问：' + uncovered + '（笔记完全没提到）');
console.log('  答：' + a2.message);

head('⑤ 小猴学伴：知识库能答的附来源，答不了的不猜测');
var k1 = Agent.answerOffline('光合作用的场所是什么？', notes, KB);
console.log('  问小猴：光合作用的场所是什么？');
console.log('  小猴：' + k1.text);
k1.sources.forEach(function (s) { console.log('    来源：' + s.title + ' ' + s.url); });
console.log();
var k2 = Agent.answerOffline('蓝牙 5.0 的最大传输距离是多少？', notes, KB);
console.log('  问小猴：蓝牙 5.0 的最大传输距离是多少？（知识库与笔记均未覆盖）');
console.log('  小猴：' + k2.text);

line();
console.log('演示结束。浏览器完整体验：node server.js 或访问');
console.log('https://giayi.github.io/monkey-notes-quiz/');