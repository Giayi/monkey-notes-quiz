'use strict';
const Quiz = require('./quiz.js');
const KB = require('./kb.js');
const Agent = require('./agent.js');
let passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log('PASS  ' + name); }
  else { failed++; console.log('FAIL  ' + name); }
}

const notes = Quiz.SAMPLE_NOTES;
const constRng = (v) => () => v;

// 1. 生成恰好 2 题：填空 + 判断
const r = Quiz.generateQuestions(notes, constRng(0.9));
check('生成恰好 2 题', !r.error && r.questions.length === 2);
check('第 1 题为填空', r.questions[0].kind === 'cloze');
check('第 2 题为判断', r.questions[1].kind === 'judge');
check('填空题含挖空', r.questions[0].prompt.includes('____'));
check('两题源句不同', r.questions[0].evidence.sentence !== r.questions[1].evidence.sentence);

// 2. 填空题答错 → 有原文依据且含正确答案
const cloze = r.questions[0];
const wrong = Quiz.gradeAnswer(cloze, '999');
check('填空答错判为错误', wrong.correct === false);
check('答错返回正确答案', wrong.correctAnswer === cloze.answer);
check('原文依据包含答案', cloze.evidence.sentence.slice(cloze.evidence.start, cloze.evidence.end) === cloze.answer);
check('原文依据是笔记原句', notes.includes(cloze.evidence.sentence));
const right = Quiz.gradeAnswer(cloze, ' ' + cloze.answer + ' ');
check('填空答对（含空格）判为正确', right.correct === true);
check('全角数字可判对', Quiz.gradeAnswer({ kind: 'cloze', answer: '20' }, '２０').correct === true);

// 3. 判断题篡改版：答“对”应判错并给出原文
const rt = Quiz.generateQuestions(notes, constRng(0.1)); // rng<0.5 → 篡改
const judge = rt.questions[1];
check('篡改版判断题答案为错', judge.tampered === true && judge.answer === '错');
check('篡改题干与原文不同', judge.prompt !== judge.evidence.sentence);
check('篡改题原文依据是笔记原句', notes.includes(judge.evidence.sentence));
check('篡改版答“对”判错', Quiz.gradeAnswer(judge, '对').correct === false);
check('篡改版答“错”判对', Quiz.gradeAnswer(judge, '错').correct === true);
const ro = Quiz.generateQuestions(notes, constRng(0.9)); // 原样版
check('原样版判断题答案为对', ro.questions[1].tampered === false && ro.questions[1].answer === '对');
check('原样版答“对”判对', Quiz.gradeAnswer(ro.questions[1], '对').correct === true);

// 4. 笔记外问题 → 拒答不猜测
const out = Quiz.askNotes(notes, Quiz.DEMO_QUESTION);
check('笔记外问题被拒答', out.found === false && out.reason === 'notcovered');
check('拒答文案声明不猜测', out.message.includes('不做猜测'));
check('拒答不返回任何答案句', out.evidence.length === 0);
const out2 = Quiz.askNotes(notes, '量子纠缠的原理是什么？');
check('另一个笔记外问题同样拒答', out2.found === false);

// 5. 笔记内问题 → 返回原句
const hit = Quiz.askNotes(notes, 'UDP 首部长度是多少？');
check('笔记内问题命中', hit.found === true);
check('命中返回 UDP 原句', hit.evidence.some(s => s.includes('UDP 首部长度为 8 字节')));
check('返回内容均为笔记原句', hit.evidence.every(s => notes.includes(s)));

// 6. 边界：空笔记 / 无事实句
check('空笔记出题报错提示', !!Quiz.generateQuestions('').error);
const proseOld = Quiz.generateQuestions('今天天气很好。我们一起出去玩。');
check('无事实句笔记走兜底出题（不再报错）', !proseOld.error && proseOld.questions.length === 2);
check('空笔记提问提示', Quiz.askNotes('', 'UDP 是什么').reason === 'empty');
const defs = '光合作用是指绿色植物合成有机物的过程。呼吸作用是指细胞分解有机物释放能量的过程。';
const rd = Quiz.generateQuestions(defs, constRng(0.1));
check('定义类笔记也能出 2 题', !rd.error && rd.questions.length === 2);

// 7. 知识库标注：题目带学段/学科/公开来源链接
const rk = Quiz.generateQuestions(notes, constRng(0.9), KB);
check('题目附知识库标注', rk.questions.every(q => q.kb && q.kb.level === '大学' && q.kb.subject === '计算机'));
check('知识库标注含公开链接', rk.questions.every(q => /^https:\/\/zh\.wikipedia\.org\//.test(q.kb.source.url)));
const bioNote = '光合作用的场所是叶绿体。光合作用吸收二氧化碳并释放氧气。细胞是生物体结构和功能的基本单位。';
const rb = Quiz.generateQuestions(bioNote, constRng(0.9), KB);
check('初中生物笔记匹配对应学科', !rb.error && rb.questions.every(q => q.kb && q.kb.subject === '生物'));
check('知识库覆盖四个学段', ['小学', '初中', '高中', '大学'].every(l => KB.ENTRIES.some(e => e.level === l)));
check('知识库每条事实都有来源链接', KB.allFacts().every(f => f.source && f.source.url && f.source.title));

// 8. 证据句 → OCR 行映射（图片高亮）
const fakeLines = [
  { text: 'TCP 首部固定部分长度为 20 字节。', bbox: { x0: 0, y0: 0, x1: 100, y1: 20 } },
  { text: 'UDP 首部长度为 8 字节。', bbox: { x0: 0, y0: 30, x1: 100, y1: 50 } },
  { text: '无关内容行。', bbox: { x0: 0, y0: 60, x1: 100, y1: 80 } }
];
const mapped = Quiz.mapEvidenceToLines('UDP 首部长度为 8 字节', fakeLines);
check('证据句命中对应 OCR 行', mapped.length === 1 && mapped[0].bbox.y0 === 30);
const mappedSpace = Quiz.mapEvidenceToLines('TCP 首部固定部分长度为 20 字节', [{ text: 'TCP 首 部 固 定 部 分 长 度 为 20 字 节', bbox: {} }]);
check('OCR 空格干扰仍可映射', mappedSpace.length === 1);
check('无关注入行不被误映射', Quiz.mapEvidenceToLines('UDP 首部长度为 8 字节', [fakeLines[2]]).length === 0);

// 9. 小猴智能体：离线知识问答 + 拒答
const a1 = Agent.answerOffline('光合作用的场所是什么？', notes);
check('小猴能答知识库问题', a1.found === true && a1.text.includes('叶绿体'));
check('小猴回答附来源', a1.sources.length >= 1 && a1.sources[0].url.includes('wikipedia'));
const a2 = Agent.answerOffline('量子纠缠的原理是什么？', notes);
check('知识库与笔记都没有 → 拒答', a2.found === false && a2.text.includes('不猜测'));
const a3 = Agent.answerOffline('UDP 首部长度是多少？', notes);
check('小猴能引用笔记回答', a3.found === true && a3.text.includes('8 字节'));
const a4 = Agent.answerOffline('秦始皇哪一年统一六国？', '');
check('小猴历史知识可答', a4.found === true && a4.text.includes('221'));

// 11. 回归：真实笔记写法不再误报“事实句不足”
const realCases = {
  '冒号定义式': '光合作用：绿色植物利用光能合成有机物。呼吸作用：细胞分解有机物释放能量。',
  '长定义句': '光合作用是指绿色植物通过叶绿体利用光能把二氧化碳和水转化成储存能量的有机物并且释放出氧气的过程。呼吸作用是指细胞在氧的参与下把有机物分解成二氧化碳和水并释放能量的过程。',
  '带逗号定义': '细胞是生物体结构和功能的基本单位，由细胞膜包围。基因是有遗传效应的DNA片段，控制生物性状。',
  '全角数字': 'TCP 首部长度为２０字节。UDP 首部长度为８字节。',
  '纯文字无数字': '春天来了，花儿开了。小鸟在树上唱歌。我们一起去公园玩。',
  '为字判断': '光速为每秒三十万千米。声音在空气中传播速度约为340米每秒。'
};
for (const [name, text] of Object.entries(realCases)) {
  const rr = Quiz.generateQuestions(text, constRng(0.9));
  check('回归·' + name + ' 能出 2 题', !rr.error && rr.questions.length === 2);
}
const longDef = Quiz.generateQuestions(realCases['长定义句'], constRng(0.9));
check('长定义挖空被定义项（短答案）', longDef.questions[0].answer.length <= 16);
const fw = Quiz.generateQuestions(realCases['全角数字'], constRng(0.9));
check('全角数字题输入半角可判对', Quiz.gradeAnswer(fw.questions[0], '20').correct === true || Quiz.gradeAnswer(fw.questions[0], '8').correct === true);
const prose = Quiz.generateQuestions(realCases['纯文字无数字'], constRng(0.9));
check('纯文字兜底：填空+原样判断', prose.questions[0].kind === 'cloze' && prose.questions[1].kind === 'judge' && prose.questions[1].answer === '对');
check('兜底题答案仍来自笔记原句', realCases['纯文字无数字'].includes(prose.questions[0].answer));
check('单句笔记仍给出明确提示', !!Quiz.generateQuestions('只有一句话。').error);
check('空笔记仍给出明确提示', !!Quiz.generateQuestions('').error);

// 10. 无 Key 时 answer() 走离线
Agent.answer('水的化学式是什么？', '', KB, null, []).then(res => {
  check('无 Key 默认离线回答', res.mode === 'offline' && res.text.includes('H2O'));
  console.log('\n结果: ' + passed + ' 通过, ' + failed + ' 失败');
  process.exit(failed ? 1 : 0);
});