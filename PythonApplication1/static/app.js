/* 个人工作台前端逻辑 —— 无框架、无构建工具 */

window.addEventListener('unhandledrejection', e => {
  console.error('Unhandled rejection:', e.reason);
  try { toast('操作失败：' + ((e.reason && e.reason.message) || '未知错误'), true); } catch (_) {}
});
window.addEventListener('error', e => {
  console.error('Script error:', e.error || e.message);
});

const NOW = new Date();
const TODAY = localDate(NOW);

function localDate(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function esc(s) {
  if (s === undefined || s === null) s = '';
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function tagsHtml(tags, cls = '') {
  if (!tags) return '';
  return String(tags).split(/[,，]/).map(t => t.trim()).filter(Boolean)
    .map(t => '<span class="tag ' + cls + '">' + esc(t) + '</span>').join('');
}
function fmtDate(s) {
  if (!s) return '';
  return String(s).replace(/-/g, '/');
}

const CHECKIN_MODULES = [
  'clippings', 'review', 'reading', 'theory',
  'cert', 'modeling', 'news', 'english', 'experience', 'tools'
];

const MODULES = {
  dashboard: { name: '今日总览', icon: 'i-dash', group: '概览' },

  clippings: {
    name: '文章剪藏', icon: 'i-bookmark', group: '输入 · 积累', titleKey: 'title',
    desc: '微信 / 小红书 / 知乎等渠道的好文章，配合 Obsidian 小工具脱机保存，沉淀为可复用的信息源。',
    fields: [
      { k: 'title', l: '标题', t: 'text', req: true, ph: '文章标题', full: true },
      { k: 'source', l: '来源', t: 'select', o: ['微信', '小红书', '知乎', '公众号', '网页', '其他'], def: '微信' },
      { k: 'tags', l: '标签', t: 'text', ph: '逗号分隔，如 规范,节点' },
      { k: 'url', l: '原文链接', t: 'url', ph: 'https://...', full: true },
      { k: 'saved_path', l: '脱机保存路径', t: 'text', ph: 'Obsidian 中的文件路径，可留空' },
      { k: 'note', l: '摘要 / 我的想法', t: 'textarea', ph: '这篇文章讲了什么？对我有什么用？', full: true },
    ],
    render: it => {
      const meta = [it.source ? esc(it.source) : '', it._created ? fmtDate(it._created.slice(0, 10)) : ''].filter(Boolean).join(' · ');
      let body = '';
      if (it.note) body += '<div>' + esc(it.note) + '</div>';
      if (it.url) body += '<div style="margin-top:8px"><a class="item-link" href="' + esc(it.url) + '" target="_blank" rel="noopener">打开原文 ↗</a></div>';
      if (it.saved_path) body += '<div class="item-meta" style="margin-top:6px">脱机路径：' + esc(it.saved_path) + '</div>';
      body += tagsHtml(it.tags);
      return shell(it, 'clippings', esc(it.title), meta, body);
    },
  },

  review: {
    name: '每日总结', icon: 'i-calendar', group: '输入 · 积累', titleKey: 'date',
    desc: '晚间复盘一天的工作与生活，可同时记录在 Obsidian。坚持记录，就是给未来的自己留线索。',
    fields: [
      { k: 'date', l: '日期', t: 'date', def: TODAY, req: true },
      { k: 'mood', l: '今日状态', t: 'select', o: ['很好', '不错', '一般', '疲惫', '低落'], def: '不错' },
      { k: 'work', l: '工作复盘', t: 'textarea', ph: '今天完成了什么？遇到什么问题？', full: true },
      { k: 'life', l: '生活碎片', t: 'textarea', ph: '生活里值得记一笔的事', full: true },
      { k: 'highlight', l: '今日亮点 / 收获', t: 'text', ph: '一句话概括今天', full: true },
      { k: 'tomorrow', l: '明日计划', t: 'textarea', ph: '明天最重要的 1-3 件事', full: true },
    ],
    render: it => {
      const meta = [esc(it.date || it._date || ''), it.mood ? '状态：' + esc(it.mood) : ''].filter(Boolean).join(' · ');
      let body = '';
      if (it.work) body += '<div><b>工作：</b>' + esc(it.work) + '</div>';
      if (it.life) body += '<div style="margin-top:6px"><b>生活：</b>' + esc(it.life) + '</div>';
      if (it.highlight) body += '<div class="thought">亮点 · ' + esc(it.highlight) + '</div>';
      if (it.tomorrow) body += '<div style="margin-top:6px"><b>明日：</b>' + esc(it.tomorrow) + '</div>';
      return shell(it, 'review', '复盘 · ' + esc(it.date || it._date), meta, body || '<span class="item-meta">暂无内容</span>');
    },
  },

  reading: {
    name: '读书批注', icon: 'i-book', group: '输入 · 积累', titleKey: 'book',
    desc: '微信读书里遇到的好句子，写下当时的批注和想法。原句与感想分开存，方便日后回看。',
    fields: [
      { k: 'book', l: '书名', t: 'text', req: true, ph: '书名', full: true },
      { k: 'source', l: '来源', t: 'select', o: ['微信读书', '纸质书', '其他'], def: '微信读书' },
      { k: 'chapter', l: '章节 / 位置', t: 'text', ph: '可选' },
      { k: 'quote', l: '原文句子', t: 'textarea', ph: '摘抄打动你的那句话', full: true },
      { k: 'thought', l: '我的批注 / 想法', t: 'textarea', ph: '为什么打动你？联想到什么？', full: true },
      { k: 'tags', l: '标签', t: 'text', ph: '逗号分隔', full: true },
    ],
    render: it => {
      let body = '';
      if (it.quote) body += '<div class="quote">' + esc(it.quote) + '</div>';
      if (it.thought) body += '<div class="thought">' + esc(it.thought) + '</div>';
      body += tagsHtml(it.tags);
      const meta = [it.source || '', it.chapter ? esc(it.chapter) : ''].filter(Boolean).join(' · ');
      return shell(it, 'reading', '《' + esc(it.book) + '》', meta, body || '<span class="item-meta">暂无内容</span>');
    },
  },

  theory: {
    name: '理论学习', icon: 'i-atom', group: '成长 · 深耕', titleKey: 'subject',
    desc: '三大力学（理论力学 / 材料力学 / 结构力学）等职业基础，边学边记。纸质笔记、iPad 笔记都可以登记在这里。',
    fields: [
      { k: 'subject', l: '科目', t: 'select', o: ['理论力学', '材料力学', '结构力学', '弹性力学', '水力学', '土力学', '其他'], def: '材料力学' },
      { k: 'topic', l: '知识点 / 章节', t: 'text', req: true, ph: '如：应力状态分析', full: true },
      { k: 'format', l: '笔记形式', t: 'select', o: ['纸质笔记', 'iPad', 'Obsidian', '混合'], def: 'iPad' },
      { k: 'location', l: '笔记位置', t: 'text', ph: '如：笔记本第 32 页 / GoodNotes 文件名' },
      { k: 'progress', l: '掌握程度', t: 'select', o: ['0', '25', '50', '75', '100'], def: '25' },
      { k: 'note', l: '要点 / 疑问', t: 'textarea', ph: '核心公式、理解心得、待解决的问题', full: true },
    ],
    render: it => {
      const p = Number(it.progress || 0);
      let body = '<div>' + esc(it.topic || '') + '</div>';
      if (it.note) body += '<div class="item-body">' + esc(it.note) + '</div>';
      body += '<div class="progress"><div style="width:' + p + '%"></div></div>';
      const meta = [esc(it.subject || ''), it.format ? esc(it.format) : '', it.location ? esc(it.location) : '', '掌握 ' + p + '%'].filter(Boolean).join(' · ');
      return shell(it, 'theory', (it.subject || '理论') + ' · ' + (it.topic || ''), meta, body);
    },
  },

  cert: {
    name: '考证备考', icon: 'i-cert', group: '成长 · 深耕', titleKey: 'task',
    desc: '从二级注册结构工程师开始。把复习拆成可勾选的小任务，进度和倒计时都看得见。',
    fields: [
      { k: 'task', l: '任务 / 科目', t: 'text', req: true, ph: '如：混凝土结构习题精练', full: true },
      { k: 'exam', l: '考试名称', t: 'text', ph: '默认取设置中的名称' },
      { k: 'target_date', l: '目标完成日', t: 'date' },
      { k: 'done', l: '已完成', t: 'check' },
      { k: 'note', l: '备注', t: 'textarea', ph: '题量、错题、心得', full: true },
    ],
    render: it => {
      const done = !!it.done;
      const meta = [it.exam || state.settings.exam_name || '', it.target_date ? '目标 ' + fmtDate(it.target_date) : ''].filter(Boolean).join(' · ');
      let body = done ? '<span class="tag green">已完成</span>' : '<span class="tag amber">进行中</span>';
      if (it.note) body += '<div style="margin-top:8px">' + esc(it.note) + '</div>';
      return shell(it, 'cert', esc(it.task), meta, body);
    },
  },

  modeling: {
    name: '建模学习', icon: 'i-cube', group: '成长 · 深耕', titleKey: 'software',
    desc: 'E3D 等三维建模工具的练习记录：软件、模块、操作要点与踩坑。',
    fields: [
      { k: 'software', l: '软件', t: 'select', o: ['E3D', 'AVEVA', 'AutoCAD', 'SolidWorks', '其他'], def: 'E3D' },
      { k: 'topic', l: '学习主题', t: 'text', req: true, ph: '如：结构模块建模 / 出图', full: true },
      { k: 'progress', l: '熟练度', t: 'select', o: ['0', '25', '50', '75', '100'], def: '25' },
      { k: 'note', l: '操作要点 / 踩坑', t: 'textarea', ph: '快捷键、步骤、遇到的问题和解决办法', full: true },
    ],
    render: it => {
      const p = Number(it.progress || 0);
      let body = '<div>' + esc(it.topic || '') + '</div>';
      if (it.note) body += '<div class="item-body">' + esc(it.note) + '</div>';
      body += '<div class="progress"><div style="width:' + p + '%"></div></div>';
      return shell(it, 'modeling', esc(it.software || '建模'), '熟练度 ' + p + '%', body);
    },
  },

  news: {
    name: '关注资讯', icon: 'i-news', group: '世界 · 视野', titleKey: 'keyword',
    desc: '国内外大事、中超天津津门虎动态，以及想持续关注一阵的关键词。信息不必多，对口就好。',
    fields: [
      { k: 'keyword', l: '关键词 / 事件', t: 'text', req: true, ph: '如：天津津门虎 / 海工规范更新', full: true },
      { k: 'category', l: '分类', t: 'select', o: ['国内', '国际', '体育', '行业', '关键词', '其他'], def: '关键词' },
      { k: 'active', l: '持续关注中', t: 'check', def: true },
      { k: 'url', l: '相关链接', t: 'url', ph: '可选', full: true },
      { k: 'note', l: '关注原因 / 进展', t: 'textarea', ph: '为什么关注？最近有什么新进展？', full: true },
    ],
    render: it => {
      const on = it.active !== false;
      let body = '<span class="tag ' + (on ? 'green' : 'gray') + '">' + (on ? '持续关注' : '已归档') + '</span> ' +
        '<span class="tag purple">' + esc(it.category || '其他') + '</span>';
      if (it.note) body += '<div style="margin-top:8px">' + esc(it.note) + '</div>';
      if (it.url) body += '<div style="margin-top:6px"><a class="item-link" href="' + esc(it.url) + '" target="_blank" rel="noopener">相关链接 ↗</a></div>';
      return shell(it, 'news', esc(it.keyword), fmtDate((it._created || '').slice(0, 10)), body);
    },
  },

  subscribe: {
    name: '订阅源', icon: 'i-news', group: '世界 · 视野', titleKey: 'name',
    desc: 'B站、公众号、播客等长期订阅的频道与栏目，记下更新线索和值得回看的内容。',
    fields: [
      { k: 'name', l: '名称', t: 'text', req: true, ph: 'UP主 / 公众号 / 播客名称', full: true },
      { k: 'platform', l: '平台', t: 'select', o: ['B站', '公众号', '播客', '知乎', '其他'], def: 'B站' },
      { k: 'tags', l: '标签', t: 'text', ph: '逗号分隔' },
      { k: 'url', l: '链接', t: 'url', ph: '可选', full: true },
      { k: 'note', l: '备注 / 近期值得看', t: 'textarea', ph: '更新频率、感兴趣的方向', full: true },
    ],
    render: it => {
      let body = '<span class="tag purple">' + esc(it.platform || '其他') + '</span>';
      if (it.note) body += '<div style="margin-top:8px">' + esc(it.note) + '</div>';
      body += tagsHtml(it.tags);
      if (it.url) body += '<div style="margin-top:6px"><a class="item-link" href="' + esc(it.url) + '" target="_blank" rel="noopener">打开链接 ↗</a></div>';
      return shell(it, 'subscribe', esc(it.name), fmtDate((it._created || '').slice(0, 10)), body);
    },
  },

  english: {
    name: '英语积累', icon: 'i-abc', group: '世界 · 视野', titleKey: 'word',
    desc: '每日英语听力 + 工作中遇到的陌生单词。目标：看得懂、听得懂。攒起来的词，迟早会变成能力。',
    fields: [
      { k: 'word', l: '单词 / 短语', t: 'text', req: true, ph: '英文', full: true },
      { k: 'meaning', l: '释义', t: 'text', ph: '中文含义', full: true },
      { k: 'source', l: '来源', t: 'select', o: ['工作', '每日英语听力', '阅读', '其他'], def: '每日英语听力' },
      { k: 'mastered', l: '已掌握', t: 'check' },
      { k: 'example', l: '例句 / 语境', t: 'textarea', ph: '在哪个句子/场景里遇到的', full: true },
    ],
    render: it => {
      let body = '<div class="word-card"><span class="word-en">' + esc(it.word) + '</span><span class="word-cn">' + esc(it.meaning || '') + '</span>' +
        (it.mastered ? '<span class="tag green" style="margin-left:auto">已掌握</span>' : '') + '</div>';
      if (it.example) body += '<div class="thought">' + esc(it.example) + '</div>';
      const meta = [it.source || '', fmtDate((it._created || '').slice(0, 10))].filter(Boolean).join(' · ');
      return shell(it, 'english', '&nbsp;', meta, body, true);
    },
  },

  experience: {
    name: '经验知识', icon: 'i-bulb', group: '沉淀 · 复用', titleKey: 'title',
    desc: '工作中遇到的经验、小知识、踩坑记录。这里是给你单开的汇总区，也可一键同步到 Obsidian 的「工作台沉淀」目录。',
    fields: [
      { k: 'title', l: '标题', t: 'text', req: true, ph: '一句话概括这条经验', full: true },
      { k: 'category', l: '分类', t: 'select', o: ['工作经验', '小知识', '踩坑记录', '设计规范', '软件技巧'], def: '工作经验' },
      { k: 'tags', l: '标签', t: 'text', ph: '逗号分隔，便于日后检索' },
      { k: 'content', l: '内容', t: 'textarea', ph: '具体情况、原因、处理方式、可复用的结论', full: true },
    ],
    render: it => {
      let body = '<span class="tag purple">' + esc(it.category || '经验') + '</span>';
      if (it.content) body += '<div style="margin-top:8px">' + esc(it.content) + '</div>';
      body += tagsHtml(it.tags);
      return shell(it, 'experience', esc(it.title), fmtDate((it._created || '').slice(0, 10)), body);
    },
  },

  tools: {
    name: 'AI 工具箱', icon: 'i-tools', group: '沉淀 · 复用', titleKey: 'name',
    desc: '把你用 AI 做的小工具登记在这里，打上标签，一键启动。后续新工具随手添加。',
    fields: [
      { k: 'name', l: '工具名称', t: 'text', req: true, ph: '如：Obsidian 文章脱机保存', full: true },
      { k: 'command', l: '启动命令 / 路径', t: 'text', ph: '如：python D:\\tools\\save.py 或完整 exe 路径', full: true },
      { k: 'tags', l: '标签', t: 'text', ph: '逗号分隔，如 剪藏,Obsidian,Python' },
      { k: 'desc', l: '用途说明', t: 'textarea', ph: '这个工具解决什么问题？怎么用？', full: true },
    ],
    render: it => {
      return '<div class="card tool-card">' +
        '<div class="tool-head"><div class="tool-icon"><svg><use href="#i-tools"/></svg></div><div><div class="tool-name">' + esc(it.name) + '</div><div class="item-meta">' + esc(it.command || '') + '</div></div></div>' +
        '<div class="tool-desc">' + esc(it.desc || '') + '</div>' +
        '<div>' + tagsHtml(it.tags) + '</div>' +
        '<div class="tool-foot"><div style="display:flex;gap:4px">' +
        '<button class="btn primary sm" onclick="runTool(' + it.id + ')">启动</button>' +
        '<button class="icon-btn" onclick="openModal(\'tools\',' + it.id + ')" title="编辑"><svg><use href="#i-edit"/></svg></button>' +
        '<button class="icon-btn del" onclick="removeItem(\'tools\',' + it.id + ')" title="删除"><svg><use href="#i-trash"/></svg></button>' +
        '</div><span class="item-meta">' + fmtDate((it._created || '').slice(0, 10)) + '</span></div></div>';
    },
  },

  data: { name: '数据管理', icon: 'i-data', group: '沉淀 · 复用' },
};

function shell(it, moduleKey, title, meta, body, hideTitle = false) {
  return '<div class="card item-card">' +
    '<div class="item-top"><div>' + (hideTitle ? '' : '<div class="item-title">' + title + '</div>') +
    '<div class="item-meta">' + (meta || '') + '</div></div>' +
    '<div class="item-actions">' +
    '<button class="icon-btn" onclick="openModal(\'' + moduleKey + '\',' + it.id + ')" title="编辑"><svg><use href="#i-edit"/></svg></button>' +
    '<button class="icon-btn del" onclick="removeItem(\'' + moduleKey + '\',' + it.id + ')" title="删除"><svg><use href="#i-trash"/></svg></button>' +
    '</div></div><div class="item-body">' + body + '</div></div>';
}

const state = { current: 'dashboard', items: {}, settings: {}, checkins: [], history: {}, weather: null, editId: null, fields: [] };

/* ---------- API ---------- */
async function api(path, opts) {
  let res;
  try {
    res = await fetch(path, opts);
  } catch (e) {
    throw new Error('无法连接工作台服务，请确认程序窗口仍在运行');
  }
  if (!res.ok) throw new Error('服务返回错误 ' + res.status);
  return res.json();
}
function post(path, body) {
  return api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}
function put(path, body) {
  return api(path, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}
function del(path) { return api(path, { method: 'DELETE' }); }

async function loadAll() {
  const keys = Object.keys(MODULES).filter(k => MODULES[k].fields);
  await Promise.all(keys.map(async k => {
    const rows = await api('/api/items?category=' + k);
    state.items[k] = rows.map(x => Object.assign({}, x, { _category: k }));
  }));
  const [settings, ck, history, snaps] = await Promise.all([
    api('/api/settings'), api('/api/checkins?date=' + TODAY), api('/api/checkin-history'), api('/api/snapshots'),
  ]);
  state.settings = settings;
  state.checkins = ck.modules || [];
  state.history = history || {};
  state.snapshots = snaps || [];
  renderNav();
  render();
  loadWeather();
}

async function loadWeather() {
  const box = document.getElementById('weather');
  box.innerHTML = '<div class="weather-fail">天气加载中…</div>';
  try {
    const w = await api('/api/weather');
    if (!w.ok) { box.innerHTML = '<div class="weather-fail">' + esc(w.error || '天气暂不可用') + '</div>'; return; }
    box.innerHTML = w.days.map((d, i) =>
      '<div class="weather-card ' + (i === 0 ? 'today' : '') + '">' +
      '<svg class="weather-icon"><use href="#i-sun"/></svg><div>' +
      '<div class="weather-label">' + (i === 0 ? '今日 · ' : '明日 · ') + esc(w.city) + '</div>' +
      '<div class="weather-temp">' + Math.round(d.min) + '° ~ ' + Math.round(d.max) + '° <span class="weather-desc">' + esc(d.desc) + '</span></div>' +
      '</div></div>'
    ).join('');
  } catch (e) {
    box.innerHTML = '<div class="weather-fail">天气暂不可用</div>';
  }
}

/* ---------- 导航与渲染 ---------- */
function renderNav() {
  const nav = document.getElementById('nav');
  const groups = [];
  const grouped = {};
  Object.entries(MODULES).forEach(([k, m]) => {
    (grouped[m.group] = grouped[m.group] || []).push({ k, m });
  });
  Object.entries(grouped).forEach(([g, items]) => {
    let html = '<div class="nav-group">' + esc(g) + '</div>';
    items.forEach(({ k, m }) => {
      const count = state.items[k] ? state.items[k].length : 0;
      html += '<button class="nav-item ' + (state.current === k ? 'active' : '') + '" onclick="go(\'' + k + '\')">' +
        '<svg><use href="#' + m.icon + '"/></svg><span>' + esc(m.name) + '</span>' +
        (count ? '<span class="badge">' + count + '</span>' : '') + '</button>';
    });
    groups.push(html);
  });
  nav.innerHTML = groups.join('');
  const streak = calcStreak();
  document.getElementById('streak').innerHTML = '连续记录 <b>' + streak + '</b> 天 · 今日打卡 ' + state.checkins.length + '/' + CHECKIN_MODULES.length;
}

function calcStreak() {
  let n = 0;
  const d = new Date();
  while (true) {
    const key = localDate(d);
    if ((state.history[key] || []).length) { n++; d.setDate(d.getDate() - 1); }
    else break;
    if (n > 365) break;
  }
  return n;
}

function go(key) {
  state.current = key;
  renderNav();
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function render() {
  const key = state.current;
  const m = MODULES[key];
  const c = document.getElementById('content');
  const d = NOW;
  document.getElementById('dateMain').textContent =
    d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 · ' +
    ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
  document.getElementById('dateSub').textContent =
    '海上石油平台结构工程师 · 今日也要稳稳地积累一点点';

  if (key === 'dashboard') { c.innerHTML = renderDashboard(); return; }
  if (key === 'data') { c.innerHTML = renderData(); return; }

  const items = state.items[key] || [];
  let html = '<div class="page-head"><div><div class="page-title">' + esc(m.name) + '</div><div class="page-desc">' + esc(m.desc || '') + '</div></div>' +
    '<button class="btn primary" onclick="openModal(\'' + key + '\')"><svg><use href="#i-plus"/></svg>添加记录</button></div>';
  if (key === 'cert') html += countdownHtml() + '<div style="height:18px"></div>';

  if (!items.length) {
    html += '<div class="card empty"><svg><use href="#' + m.icon + '"/></svg><p>还没有记录</p><small>点击右上角「添加记录」开始吧</small></div>';
  } else {
    html += '<div class="list">' + items.map(m.render).join('') + '</div>';
  }
  c.innerHTML = html;
}

function countdownHtml() {
  const target = state.settings.exam_date;
  if (!target) return '';
  const days = Math.ceil((new Date(target + 'T00:00:00') - new Date(TODAY + 'T00:00:00')) / 86400000);
  const text = days >= 0 ? '距考试还有 ' + days + ' 天' : '考试日期已过 ' + (-days) + ' 天';
  return '<div class="card" style="padding:10px 18px;display:flex;align-items:center">' +
    '<b style="color:var(--primary);font-size:15px">' + esc(state.settings.exam_name || '考试') + '</b>' +
    '<span style="margin-left:12px;color:var(--text-light);font-size:12px">' + text + '</span></div>';
}

function renderDashboard() {
  const allItems = Object.values(state.items).flat();
  const todayCount = allItems.filter(x => String(x._created || '').startsWith(TODAY)).length;
  const totalCount = allItems.length;
  const wordCount = (state.items.english || []).length;
  const expCount = (state.items.experience || []).length;
  const doneTasks = (state.items.cert || []).filter(x => x.done).length;
  const quote = (state.items.reading || []).filter(x => x.quote)[0];

  const hour = NOW.getHours();
  const greeting = hour < 6 ? '夜深了' : hour < 11 ? '早上好' : hour < 14 ? '中午好' : hour < 18 ? '下午好' : '晚上好';
  let html = '<div class="hero"><h2>' + greeting + '，Zardsai</h2>' +
    '<p>把今天过好，就是把未来攒起来。以下是你的工作台快照。</p>' +
    '<div class="hero-stats"><div class="hero-stat"><b>' + todayCount + '</b><span>今日新增记录</span></div>' +
    '<div class="hero-stat"><b>' + state.checkins.length + '/' + CHECKIN_MODULES.length + '</b><span>今日打卡</span></div>' +
    '<div class="hero-stat"><b>' + totalCount + '</b><span>累计沉淀条目</span></div></div></div>';

  html += '<div class="grid grid-4" style="margin-bottom:18px">' +
    statCard('i-book', '', wordCount, '累计英语单词', '') +
    statCard('i-bulb', 'purple', expCount, '经验 / 小知识', '') +
    statCard('i-cert', 'green', doneTasks, '已完成考证任务', '') +
    statCard('i-calendar', 'amber', calcStreak(), '连续记录天数', '') +
    '</div>';

  html += '<div class="grid grid-2" style="margin-bottom:18px">';

  html += '<div class="card card-body"><div class="section-title"><svg><use href="#i-check"/></svg>今日打卡</div>' +
    '<div class="grid grid-2" style="gap:8px">' +
    CHECKIN_MODULES.map(k => {
      const m = MODULES[k];
      const on = state.checkins.includes(k);
      return '<div class="checkin-item ' + (on ? 'on' : '') + '" onclick="toggleCheckin(\'' + k + '\')">' +
        '<div class="checkin-name"><svg><use href="#' + m.icon + '"/></svg>' + esc(m.name) + '</div>' +
        '<div class="check-dot"><svg><use href="#i-check"/></svg></div></div>';
    }).join('') +
    '</div></div>';

  html += '<div style="display:flex;flex-direction:column;gap:18px">';
  html += '<div class="card card-body"><div class="section-title"><svg><use href="#i-plus"/></svg>快速记录</div>' +
    '<div class="quick-grid">' +
    [['clippings', '剪藏文章'], ['review', '写日总结'], ['reading', '记金句'], ['english', '记单词'], ['experience', '记经验']]
      .map(([k, label]) => '<div class="quick-btn" onclick="openModal(\'' + k + '\')"><svg><use href="#' + MODULES[k].icon + '"/></svg>' + label + '</div>').join('') +
    '</div></div>';

  const kws = String(state.settings.keywords || '').split(/[,，]/).map(s => s.trim()).filter(Boolean);
  html += '<div class="card card-body"><div class="section-title"><svg><use href="#i-news"/></svg>持续关注</div>' +
    (kws.length ? kws.map(k => '<span class="tag purple" style="font-size:12px;padding:5px 11px;margin:0 6px 6px 0">' + esc(k) + '</span>').join('') : '<span class="item-meta">在「数据管理」里设置关注关键词</span>') +
    '<div style="margin-top:10px">' + countdownHtml() + '</div></div>';
  html += '</div></div>';

  if (quote) {
    html += '<div class="card card-body"><div class="section-title"><svg><use href="#i-book"/></svg>今日一句</div>' +
      '<div class="quote">' + esc(quote.quote) + '</div><div class="thought">— 《' + esc(quote.book || '') + '》 · ' + esc(quote.thought || '') + '</div></div>';
  }

  const recent = allItems.slice().sort((a, b) => String(b._created || '').localeCompare(String(a._created || ''))).slice(0, 6);
  if (recent.length) {
    html += '<div class="card card-body" style="margin-top:18px"><div class="section-title"><svg><use href="#i-dash"/></svg>最近沉淀</div><div class="list">';
    recent.forEach(r => {
      const cat = MODULES[r._category];
      const raw = cat && cat.titleKey ? r[cat.titleKey] : '';
      const title = raw ? String(raw).slice(0, 60) : '一条记录';
      html += '<div class="checkin-item" style="cursor:default;justify-content:flex-start;gap:10px">' +
        '<svg><use href="#' + (cat ? cat.icon : 'i-dash') + '"/></svg>' +
        '<span style="font-size:13px">' + esc(title) + '</span>' +
        '<span class="tag gray" style="margin-left:6px">' + esc(cat ? cat.name : '记录') + '</span>' +
        '<span class="item-meta" style="margin-left:auto">' + fmtDate(String(r._created || '').slice(0, 10)) + '</span></div>';
    });
    html += '</div></div>';
  }
  return html;
}

function statCard(icon, cls, num, label, extra) {
  return '<div class="card stat-card"><div class="stat-icon ' + cls + '"><svg><use href="#' + icon + '"/></svg></div>' +
    '<div><div class="stat-num">' + num + '</div><div class="stat-label">' + label + '</div></div>' + extra + '</div>';
}

function renderData() {
  const s = state.settings;
  const snaps = state.snapshots || [];
  return '<div class="page-head"><div><div class="page-title">数据管理</div>' +
    '<div class="page-desc">所有数据保存在本地 SQLite 数据库，每天自动生成快照。可导出 JSON，供日后 AI 串联成综合知识库。</div></div></div>' +
    '<div class="grid grid-2">' +
    '<div class="card card-body"><div class="section-title"><svg><use href="#i-data"/></svg>基础设置</div>' +
    fieldInput('obsidian_vault', 'Obsidian 仓库路径', s.obsidian_vault, 'text', '经验汇总将同步到该目录') +
    fieldInput('weather_city', '天气城市', s.weather_city, 'text', '如：天津 / 塘沽') +
    fieldInput('keywords', '持续关注关键词', s.keywords, 'text', '逗号分隔') +
    fieldInput('exam_name', '考试名称', s.exam_name, 'text', '') +
    fieldInput('exam_date', '考试日期', s.exam_date, 'date', '') +
    '<button class="btn primary" onclick="saveSettings()">保存设置</button></div>' +
    '<div style="display:flex;flex-direction:column;gap:18px">' +
    '<div class="card card-body"><div class="section-title"><svg><use href="#i-bulb"/></svg>Obsidian 联动</div>' +
    '<p class="item-meta" style="margin-bottom:14px">把「经验知识」模块的全部条目整理成一篇 Markdown，写入仓库的「工作台沉淀 / 工作经验汇总.md」。</p>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
    '<button class="btn primary sm" onclick="syncObsidian()">同步经验到 Obsidian</button>' +
    '<button class="btn ghost sm" onclick="openVault()">打开 Obsidian 仓库</button></div></div>' +
    '<div class="card card-body"><div class="section-title"><svg><use href="#i-data"/></svg>导出与备份</div>' +
    '<p class="item-meta" style="margin-bottom:14px">导出全部条目、设置与快照为 JSON 文件，方便备份或交给 AI 分析。</p>' +
    '<button class="btn ghost" onclick="exportData()">导出全部数据 (JSON)</button>' +
    '<div style="margin-top:14px"><div class="item-meta">每日快照：' + (snaps.length ? snaps.slice(0, 5).map(x => esc(x.date)).join(' · ') : '暂无') + '</div></div></div>' +
    '</div></div>';
}

function fieldInput(key, label, value, type, hint) {
  return '<div class="setting-row"><label>' + esc(label) + '</label>' +
    '<input id="set_' + key + '" type="' + type + '" value="' + esc(value || '') + '">' +
    (hint ? '<div class="setting-hint">' + esc(hint) + '</div>' : '') + '</div>';
}

/* ---------- 交互 ---------- */
async function toggleCheckin(module) {
  const r = await post('/api/checkins', { date: TODAY, module });
  if (r.on) state.checkins.push(module);
  else state.checkins = state.checkins.filter(x => x !== module);
  state.history[TODAY] = state.checkins.slice();
  renderNav(); render();
}

function openModal(moduleKey, id = null) {
  const m = MODULES[moduleKey];
  if (!m || !m.fields) return;
  state.editId = id;
  state.modalModule = moduleKey;
  state.fields = m.fields;
  document.getElementById('modalTitle').textContent = (id ? '编辑' : '添加') + ' · ' + m.name;
  const existing = id ? (state.items[moduleKey] || []).find(x => x.id === id) : {};
  const form = document.getElementById('modalForm');
  form.innerHTML = m.fields.map(f => {
    let val = existing[f.k] !== undefined ? existing[f.k] : (f.def !== undefined ? f.def : '');
    let control = '';
    if (f.t === 'textarea') {
      control = '<textarea name="' + f.k + '" placeholder="' + esc(f.ph || '') + '">' + esc(val) + '</textarea>';
    } else if (f.t === 'select') {
      control = '<select name="' + f.k + '">' + f.o.map(o =>
        '<option value="' + esc(o) + '" ' + (String(val) === String(o) ? 'selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>';
    } else if (f.t === 'check') {
      control = '<input name="' + f.k + '" type="checkbox" style="width:18px;height:18px" ' + (val ? 'checked' : '') + '>';
    } else {
      control = '<input name="' + f.k + '" type="' + (f.t === 'number' ? 'number' : f.t) + '" value="' + esc(val) + '" placeholder="' + esc(f.ph || '') + '">';
    }
    return '<div class="field ' + (f.full || f.t === 'textarea' ? 'full' : '') + '"><label>' + esc(f.l) + (f.req ? ' <span class="req">*</span>' : '') + '</label>' + control + '</div>';
  }).join('');
  document.getElementById('modalOverlay').classList.add('show');
  setTimeout(() => { const first = form.querySelector('input,textarea,select'); if (first) first.focus(); }, 50);
}

function closeModal() { document.getElementById('modalOverlay').classList.remove('show'); }

async function submitModal() {
  const form = document.getElementById('modalForm');
  const data = {};
  for (const f of state.fields) {
    const el = form.querySelector('[name="' + f.k + '"]');
    if (!el) continue;
    if (f.t === 'check') data[f.k] = el.checked;
    else if (f.t === 'number') data[f.k] = Number(el.value || 0);
    else data[f.k] = el.value.trim();
    if (f.req && !data[f.k]) { toast('请填写「' + f.l + '」', true); el.focus(); return; }
  }
  const key = state.modalModule;
  if (state.editId) await put('/api/items/' + state.editId, { data });
  else await post('/api/items', { category: key, data });
  closeModal();
  await loadAll();
  toast(state.editId ? '已更新' : '已保存');
}

async function removeItem(moduleKey, id) {
  if (!confirm('确定删除这条记录吗？')) return;
  await del('/api/items/' + id);
  await loadAll();
  toast('已删除');
}

async function runTool(id) {
  const tool = (state.items.tools || []).find(x => x.id === id);
  if (!tool) return;
  toast('正在启动：' + tool.name);
  const r = await post('/api/tools/run', { command: tool.command || '' });
  if (!r.ok) toast(r.error || '启动失败', true);
  else toast('已启动：' + tool.name);
}

async function saveSettings() {
  const keys = ['obsidian_vault', 'weather_city', 'keywords', 'exam_name', 'exam_date'];
  const values = {};
  keys.forEach(k => { values[k] = document.getElementById('set_' + k).value.trim(); });
  await post('/api/settings', values);
  state.settings = await api('/api/settings');
  toast('设置已保存');
  loadWeather();
}

async function syncObsidian() {
  const r = await post('/api/sync-obsidian', {});
  if (r.ok) toast('已同步 ' + r.count + ' 条经验到 Obsidian');
  else toast(r.error || '同步失败', true);
}

async function openVault() {
  const r = await post('/api/open-path', { path: state.settings.obsidian_vault || '' });
  if (!r.ok) toast(r.error || '打开失败', true);
}

async function exportData() {
  const data = await api('/api/export');
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = '个人工作台备份_' + TODAY + '.json';
  a.click();
  URL.revokeObjectURL(a.href);
  toast('已导出');
}

let toastTimer;
function toast(msg, error = false) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast show' + (error ? ' error' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; }, 2600);
}

/* ---------- 启动 ---------- */
document.addEventListener('click', e => {
  if (e.target.id === 'modalOverlay') closeModal();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

loadAll().catch(err => {
  document.getElementById('content').innerHTML =
    '<div class="card card-body"><b>加载失败</b><div class="item-meta">' + esc(err.message) + '</div></div>';
});
