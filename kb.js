(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.KB = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var W = 'https://zh.wikipedia.org/wiki/';

  var ENTRIES = [
    {
      id: 'primary-math', level: '小学', subject: '数学',
      keywords: ['三角形', '内角', '圆周率', '周长', '直径', '面积'],
      facts: [
        { text: '三角形内角和为 180 度。', source: { title: '维基百科 · 三角形', url: W + '三角形' } },
        { text: '圆的周长等于直径乘以圆周率。', source: { title: '维基百科 · 圆', url: W + '圆' } }
      ]
    },
    {
      id: 'primary-chinese', level: '小学', subject: '语文',
      keywords: ['静夜思', '李白', '床前明月光', '疑是地上霜', '唐诗'],
      facts: [
        { text: '《静夜思》的作者是唐代诗人李白。', source: { title: '维基百科 · 静夜思', url: W + '静夜思' } },
        { text: '“床前明月光”的下一句是“疑是地上霜”。', source: { title: '维基百科 · 静夜思', url: W + '静夜思' } }
      ]
    },
    {
      id: 'primary-science', level: '小学', subject: '科学',
      keywords: ['沸腾', '摄氏度', '水', '蒸发', '结冰'],
      facts: [
        { text: '水在标准大气压下于 100 摄氏度沸腾。', source: { title: '维基百科 · 水', url: W + '水' } },
        { text: '水在标准大气压下于 0 摄氏度结冰。', source: { title: '维基百科 · 水', url: W + '水' } }
      ]
    },
    {
      id: 'junior-math', level: '初中', subject: '数学',
      keywords: ['勾股定理', '直角三角形', '斜边', '平方', '圆周率'],
      facts: [
        { text: '勾股定理指出直角三角形两直角边的平方和等于斜边的平方。', source: { title: '维基百科 · 勾股定理', url: W + '勾股定理' } },
        { text: '圆周率约等于 3.14159。', source: { title: '维基百科 · 圆周率', url: W + '圆周率' } }
      ]
    },
    {
      id: 'junior-physics', level: '初中', subject: '物理',
      keywords: ['光速', '真空', '声速', '传播', '千米', '米每秒'],
      facts: [
        { text: '光在真空中的传播速度约为每秒 30 万千米。', source: { title: '维基百科 · 光速', url: W + '光速' } },
        { text: '声音在 15 摄氏度空气中的传播速度约为 340 米每秒。', source: { title: '维基百科 · 声速', url: W + '声速' } }
      ]
    },
    {
      id: 'junior-chemistry', level: '初中', subject: '化学',
      keywords: ['化学式', 'H2O', '氧气', '空气', '体积'],
      facts: [
        { text: '水的化学式是 H2O。', source: { title: '维基百科 · 水', url: W + '水' } },
        { text: '氧气约占空气体积的 21%。', source: { title: '维基百科 · 大气', url: W + '地球大气层' } }
      ]
    },
    {
      id: 'junior-biology', level: '初中', subject: '生物',
      keywords: ['细胞', '光合作用', '叶绿体', '二氧化碳', '有机物', '呼吸作用'],
      facts: [
        { text: '细胞是生物体结构和功能的基本单位。', source: { title: '维基百科 · 细胞', url: W + '细胞' } },
        { text: '光合作用的场所是叶绿体。', source: { title: '维基百科 · 光合作用', url: W + '光合作用' } },
        { text: '光合作用吸收二氧化碳并释放氧气。', source: { title: '维基百科 · 光合作用', url: W + '光合作用' } }
      ]
    },
    {
      id: 'junior-history', level: '初中', subject: '历史',
      keywords: ['秦始皇', '统一', '六国', '公元前', '秦朝'],
      facts: [
        { text: '秦始皇于公元前 221 年统一六国。', source: { title: '维基百科 · 秦朝', url: W + '秦朝' } }
      ]
    },
    {
      id: 'junior-geography', level: '初中', subject: '地理',
      keywords: ['地球', '公转', '珠穆朗玛峰', '海拔', '自转'],
      facts: [
        { text: '地球绕太阳公转一周约为 365 天。', source: { title: '维基百科 · 地球', url: W + '地球' } },
        { text: '珠穆朗玛峰海拔约为 8848 米。', source: { title: '维基百科 · 珠穆朗玛峰', url: W + '珠穆朗玛峰' } }
      ]
    },
    {
      id: 'senior-math', level: '高中', subject: '数学',
      keywords: ['自然对数', '对数', '导数', '函数', '变化率'],
      facts: [
        { text: '自然对数的底 e 约等于 2.71828。', source: { title: '维基百科 · e (数学常数)', url: W + 'E_(数学常数)' } },
        { text: '导数描述函数在某一点的瞬时变化率。', source: { title: '维基百科 · 导数', url: W + '导数' } }
      ]
    },
    {
      id: 'senior-physics', level: '高中', subject: '物理',
      keywords: ['牛顿', '加速度', '合外力', '质量', '万有引力', '定律'],
      facts: [
        { text: '牛顿第二定律指出物体加速度与所受合外力成正比，与质量成反比。', source: { title: '维基百科 · 牛顿运动定律', url: W + '牛顿运动定律' } }
      ]
    },
    {
      id: 'senior-chemistry', level: '高中', subject: '化学',
      keywords: ['阿伏伽德罗', '摩尔', '元素周期表', '原子序数', '质子'],
      facts: [
        { text: '阿伏伽德罗常数约为 6.02×10^23 每摩尔。', source: { title: '维基百科 · 阿伏伽德罗常数', url: W + '阿伏伽德罗常数' } },
        { text: '元素周期表中原子序数等于原子核内质子数。', source: { title: '维基百科 · 元素周期表', url: W + '元素周期表' } }
      ]
    },
    {
      id: 'senior-biology', level: '高中', subject: '生物',
      keywords: ['DNA', '双螺旋', '沃森', '克里克', '染色体', '基因'],
      facts: [
        { text: 'DNA 的双螺旋结构由沃森和克里克于 1953 年提出。', source: { title: '维基百科 · DNA', url: W + '脱氧核糖核酸' } },
        { text: '人体细胞含有 23 对染色体。', source: { title: '维基百科 · 染色体', url: W + '染色体' } }
      ]
    },
    {
      id: 'senior-english', level: '高中', subject: '英语',
      keywords: ['现在完成时', '过去分词', 'have', 'has', '时态'],
      facts: [
        { text: '英语中现在完成时由 have/has 加过去分词构成。', source: { title: '维基百科 · 现在完成时', url: W + '现在完成时' } }
      ]
    },
    {
      id: 'uni-cs', level: '大学', subject: '计算机',
      keywords: ['TCP', 'UDP', '握手', '首部', '字节', 'SYN', 'ACK', 'IPv4', 'HTTP', '404', '报文'],
      facts: [
        { text: 'TCP 通过三次握手建立连接。', source: { title: '维基百科 · 传输控制协议', url: W + '传输控制协议' } },
        { text: 'TCP 首部固定部分长度为 20 字节。', source: { title: '维基百科 · 传输控制协议', url: W + '传输控制协议' } },
        { text: 'UDP 首部长度为 8 字节。', source: { title: '维基百科 · 用户数据报协议', url: W + '用户数据报协议' } },
        { text: 'IPv4 地址长度为 32 位。', source: { title: '维基百科 · IPv4', url: W + 'IPv4' } },
        { text: 'HTTP 状态码 404 表示资源未找到。', source: { title: '维基百科 · HTTP状态码', url: W + 'HTTP状态码' } }
      ]
    },
    {
      id: 'uni-math', level: '大学', subject: '数学',
      keywords: ['定积分', '积分', '面积', '极限', '微积分'],
      facts: [
        { text: '定积分可以理解为曲线下方区域的面积。', source: { title: '维基百科 · 积分', url: W + '积分' } },
        { text: '极限是微积分的基础概念。', source: { title: '维基百科 · 极限 (数学)', url: W + '极限_(数学)' } }
      ]
    },
    {
      id: 'uni-physics', level: '大学', subject: '物理',
      keywords: ['普朗克', '质能', 'E=mc', '焦耳秒'],
      facts: [
        { text: '普朗克常数约为 6.626×10^-34 焦·秒。', source: { title: '维基百科 · 普朗克常数', url: W + '普朗克常数' } },
        { text: '爱因斯坦质能方程为 E=mc^2。', source: { title: '维基百科 · 质能等价', url: W + '质能等价' } }
      ]
    }
  ];

  function allFacts() {
    var out = [];
    ENTRIES.forEach(function (e) {
      e.facts.forEach(function (f) {
        out.push({ entry: e, text: f.text, source: f.source });
      });
    });
    return out;
  }

  return { ENTRIES: ENTRIES, allFacts: allFacts };
});