/* =====================================================================
 * 宝宝成长记录 · 统一工作台 —— 前端逻辑（零依赖原生 JS）
 * 一切读写都走 Supabase 数据库函数，共享口令由服务端强制校验；
 * 本页代码不包含、也不需要任何密钥（anon key 在 config.js 单独配置）。
 * ===================================================================== */
'use strict';

const CFG = window.APP_CONFIG || {};

const CATS = {
  milestone: { label: '里程碑', emoji: '🌟' },
  health:    { label: '健康',   emoji: '🩺' },
  daily:     { label: '日常',   emoji: '📝' },
  other:     { label: '其他',   emoji: '🔖' },
};

const SESSION_CODE_KEY = '***';
const NAME_KEY = '***';

const state = {
  code: sessionStorage.getItem(SESSION_CODE_KEY) || '',
  events: [],
  category: 'all',
  search: '',
  editingId: null,
};

const $ = (sel) => document.querySelector(sel);

/* ---------------- 后端调用 ---------------- */

function backendConfigured() {
  return !!CFG.SUPABASE_URL
    && /^https:\/\/[^/\s]+\.supabase\.co\/?$/.test(CFG.SUPABASE_URL)
    && !!CFG.SUPABASE_ANON_KEY
    && CFG.SUPABASE_ANON_KEY.length > 20
    && CFG.SUPABASE_ANON_KEY.indexOf('PASTE_') === -1;
}

async function rpc(fnName, args) {
  if (!backendConfigured()) {
    throw new Error('还没配置后端：请按《部署操作指引》第 3 步编辑 config.js，填入项目地址和 anon key');
  }
  const url = CFG.SUPABASE_URL.replace(/\/+$/, '') + '/rest/v1/rpc/' + fnName;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: CFG.SUPABASE_ANON_KEY },
    body: JSON.stringify(args || {}),
  }).catch(() => { throw new Error('网络不通，请检查网络连接后重试'); });

  const text = await res.text();
  let data = null;
  if (text) { try { data = JSON.parse(text); } catch (_) { /* 非 JSON 响应 */ } }
  if (!res.ok) throw new Error(rpcErrMsg(data, res.status));
  return data;
}

function rpcErrMsg(data, status) {
  if (data) {
    if (typeof data.message === 'string' && data.message) return data.message;
    if (data.error && typeof data.error === 'object' && data.error.message) return data.error.message;
    if (typeof data.error === 'string' && data.error) return data.error;
  }
  return '后端返回异常（HTTP ' + status + '），请稍后再试';
}

/* ---------------- 进入与加载 ---------------- */

async function bootstrap() {
  bindUI();
  if (!state.code) { openGate('请输入共享口令'); return; }
  await tryEnter(state.code, true);
}

async function tryEnter(code, autoAttempt) {
  showLoading(true);
  try {
    const rows = await rpc('verify_and_list', { p_code: code });
    state.code = code;
    state.events = Array.isArray(rows) ? rows : [];
    sessionStorage.setItem(SESSION_CODE_KEY, code);
    closeGate();
    renderAll();
  } catch (err) {
    const msg = String((err && err.message) || err);
    if (msg.indexOf('口令') !== -1) {
      sessionStorage.removeItem(SESSION_CODE_KEY);
      state.code = '';
      openGate(autoAttempt ? '口令不对或已被重置，请重新输入' : msg);
    } else {
      openGate(msg + '（修复后可点「进入」重试）');
    }
  } finally {
    showLoading(false);
  }
}

async function refreshList() {
  try {
    const rows = await rpc('verify_and_list', { p_code: state.code });
    state.events = Array.isArray(rows) ? rows : [];
    renderAll();
  } catch (err) {
    toast('刷新失败：' + ((err && err.message) || err));
  }
}

/* ---------------- 渲染 ---------------- */

function renderAll() {
  renderChips();
  renderTimeline();
}

function visibleEvents() {
  const q = state.search.trim().toLowerCase();
  return state.events.filter((e) => {
    if (state.category !== 'all' && e.category !== state.category) return false;
    if (q) {
      const hay = ((e.title || '') + '\n' + (e.body || '')).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  });
}

function renderTimeline() {
  const root = $('#timeline');
  root.textContent = '';
  const rows = visibleEvents();
  $('#empty-tip').classList.toggle('hidden', rows.length > 0);

  const monthCounts = new Map();
  for (const e of rows) {
    const m = String(e.event_date || '').slice(0, 7);
    monthCounts.set(m, (monthCounts.get(m) || 0) + 1);
  }

  let box = null;
  let month = null;
  for (const e of rows) {
    const m = String(e.event_date || '').slice(0, 7);
    if (m !== month) {
      month = m;
      box = document.createElement('details');
      box.className = 'month';
      box.open = true;
      const summary = document.createElement('summary');
      summary.textContent = monthLabel(m) + ' · ' + (monthCounts.get(m) || 0) + ' 条';
      box.appendChild(summary);
      root.appendChild(box);
    }
    box.appendChild(eventCard(e));
  }
}

function monthLabel(m) {
  const parts = String(m || '').split('-');
  if (parts.length < 2 || !parts[0] || !parts[1]) return m || '未知时间';
  return parts[0] + ' 年 ' + Number(parts[1]) + ' 月';
}

function shortDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  return m ? Number(m[2]) + '月' + Number(m[3]) + '日' : String(iso || '');
}

function eventCard(e) {
  const card = document.createElement('article');
  card.className = 'card' + (e.category === 'milestone' ? ' card-milestone' : '');

  const head = document.createElement('div');
  head.className = 'card-head';

  const date = document.createElement('span');
  date.className = 'card-date';
  date.textContent = shortDate(e.event_date);

  const cat = CATS[e.category] || CATS.other;
  const badge = document.createElement('span');
  badge.className = 'badge badge-' + (CATS[e.category] ? e.category : 'other');
  badge.textContent = cat.emoji + ' ' + cat.label;

  head.appendChild(date);
  head.appendChild(badge);
  card.appendChild(head);

  const title = document.createElement('h3');
  title.className = 'card-title';
  title.textContent = e.title || '（无标题）';
  card.appendChild(title);

  if (e.body) {
    const body = document.createElement('p');
    body.className = 'card-body';
    body.textContent = e.body;
    card.appendChild(body);
  }

  const foot = document.createElement('div');
  foot.className = 'card-foot';

  const who = document.createElement('span');
  who.className = 'card-by';
  who.textContent = e.recorded_by ? '✍️ ' + e.recorded_by : '';

  const ops = document.createElement('span');
  ops.className = 'card-ops';
  const btnEdit = document.createElement('button');
  btnEdit.type = 'button';
  btnEdit.className = 'link-btn';
  btnEdit.textContent = '编辑';
  btnEdit.addEventListener('click', () => openForm(e));
  const btnDel = document.createElement('button');
  btnDel.type = 'button';
  btnDel.className = 'link-btn danger';
  btnDel.textContent = '删除';
  btnDel.addEventListener('click', () => removeEvent(e));
  ops.appendChild(btnEdit);
  ops.appendChild(btnDel);

  foot.appendChild(who);
  foot.appendChild(ops);
  card.appendChild(foot);
  return card;
}

function renderChips() {
  document.querySelectorAll('#chips .chip').forEach((b) => {
    b.classList.toggle('active', b.dataset.cat === state.category);
  });
}

/* ---------------- 表单（新增 / 编辑） ---------------- */

function openForm(evt) {
  state.editingId = evt ? evt.id : null;
  $('#modal-title').textContent = evt ? '编辑记录' : '快速记录';
  $('#f-date').value = evt ? (evt.event_date || todayISO()) : todayISO();
  $('#f-category').value = evt && CATS[evt.category] ? evt.category : 'daily';
  $('#f-title').value = evt ? (evt.title || '') : '';
  $('#f-body').value = evt ? (evt.body || '') : '';
  $('#f-recorder').value = evt && evt.recorded_by ? evt.recorded_by : (localStorage.getItem(NAME_KEY) || '');
  $('#modal').classList.remove('hidden');
  $('#f-title').focus();
}

function closeForm() {
  $('#modal').classList.add('hidden');
  state.editingId = null;
}

async function submitForm(ev) {
  ev.preventDefault();
  const date = $('#f-date').value;
  const category = $('#f-category').value;
  const title = $('#f-title').value.trim();
  const body = $('#f-body').value;
  const recorder = $('#f-recorder').value.trim();

  if (!date) { toast('请选择日期'); return; }
  if (!title) { toast('请填写标题'); return; }

  localStorage.setItem(NAME_KEY, recorder);
  showLoading(true);
  try {
    if (state.editingId) {
      await rpc('update_event', {
        p_id: state.editingId,
        p_code: state.code,
        p_event_date: date,
        p_category: category,
        p_title: title,
        p_body: body,
        p_recorded_by: recorder,
      });
      toast('已更新 ✓');
    } else {
      await rpc('add_event', {
        p_code: state.code,
        p_event_date: date,
        p_category: category,
        p_title: title,
        p_body: body,
        p_recorded_by: recorder,
      });
      toast('已记录 ✓');
    }
    closeForm();
    await refreshList();
  } catch (err) {
    toast('保存失败：' + ((err && err.message) || err));
  } finally {
    showLoading(false);
  }
}

async function removeEvent(e) {
  const ok = window.confirm('确定删除「' + (e.title || '') + '」（' + shortDate(e.event_date) + '）吗？删除后无法恢复。');
  if (!ok) return;
  showLoading(true);
  try {
    await rpc('delete_event', { p_code: state.code, p_id: e.id });
    toast('已删除');
    await refreshList();
  } catch (err) {
    toast('删除失败：' + ((err && err.message) || err));
  } finally {
    showLoading(false);
  }
}

/* ---------------- 导出 JSON ---------------- */

function exportJson() {
  if (!state.events.length) { toast('还没有任何记录可导出'); return; }
  const payload = {
    app: '宝宝成长记录 · 统一工作台',
    exported_at: new Date().toISOString(),
    count: state.events.length,
    events: state.events,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  a.href = URL.createObjectURL(blob);
  a.download = '宝宝成长记录_备份_' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('已导出 ' + state.events.length + ' 条记录，请存好下载的文件');
}

/* ---------------- 杂项 ---------------- */

function bindUI() {
  $('#gate-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const code = $('#gate-code').value.trim();
    if (!code) { $('#gate-msg').textContent = '请输入口令'; return; }
    tryEnter(code, false);
  });

  $('#fab').addEventListener('click', () => openForm(null));
  $('#btn-cancel').addEventListener('click', closeForm);
  $('#event-form').addEventListener('submit', submitForm);
  $('#btn-export').addEventListener('click', exportJson);
  $('#btn-logout').addEventListener('click', () => {
    sessionStorage.removeItem(SESSION_CODE_KEY);
    location.reload();
  });

  $('#chips').addEventListener('click', (ev) => {
    const btn = ev.target.closest('.chip');
    if (!btn) return;
    state.category = btn.dataset.cat;
    renderChips();
    renderTimeline();
  });

  const searchEl = $('#search');
  let timer = null;
  searchEl.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.search = searchEl.value;
      renderTimeline();
    }, 200);
  });

  $('#modal').addEventListener('click', (ev) => {
    if (ev.target === $('#modal')) closeForm();
  });
}

function todayISO() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

function showLoading(on) {
  $('#loading').classList.toggle('hidden', !on);
}

function openGate(msg) {
  $('#gate-msg').textContent = msg;
  $('#gate').classList.remove('hidden');
  $('#app').classList.add('hidden');
}

function closeGate() {
  $('#gate').classList.add('hidden');
  $('#app').classList.remove('hidden');
}

let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
}

bootstrap();