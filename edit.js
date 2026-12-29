/* 鈞鈞抹茶帳：頁面編輯（文字直接點改＋表單）。修改存在 matcha-data 的 edits/<頁面>.json，所有裝置同步。
   只有設定過 GitHub 同步的裝置看得到 ✏️ 按鈕；自動偵測的「有貨／售完」「買過」等標籤不會被存進去。 */
(() => {
  let cfg = null; try { cfg = JSON.parse(localStorage.getItem('matcha-gh')) } catch (e) {}
  const PAGE = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '') || 'index';
  const PATH = `edits/${PAGE}.json`;
  const ROOT = document.querySelector('main') || document.body;
  const SEL = 'h2,h3,h4,p,li,td,th,dt,dd,figcaption,.rn,.rdsc';
  const SKIP = '[data-noedit],nav,header,footer,script,style,svg,button,.fp,#autoSec,.ed-bar,.ed-dlg' + (window.PL ? ',#list,#recs,#fb,#fu' : '');
  const LIVE = '.left,.stt,.stc,.dt,[data-yg],#tkLiveT';
  const ENC = s => btoa(unescape(encodeURIComponent(s))), DEC = s => decodeURIComponent(escape(atob(s.replace(/\s/g, ''))));
  const norm = s => String(s || '').replace(/\s+/g, ' ').trim();
  let OV = { v: 1, t: {}, hide: [], add: [], rc: {}, newrc: [], pl: {} }, sha = null, on = false, dirty = false;

  /* ---------- 自動標籤：存檔時拿掉、套用時保留 ---------- */
  const STATIC = new WeakSet();  // 頁面一開始就有的標籤（例如說明文字裡的「有貨」「售完」示意）
  const isAuto = n => n.nodeType === 1 && (n.classList.contains('bgt') || (!STATIC.has(n) && (/^(有貨|售完)$/).test(n.textContent.trim()) && n.hasAttribute('style') && n.tagName === 'SPAN'));
  function cleanHTML(el) {
    const c = el.cloneNode(true), A = [...el.querySelectorAll('*')], B = [...c.querySelectorAll('*')];
    A.forEach((n, i) => { if (isAuto(n) && B[i]) B[i].remove() });
    c.querySelectorAll('[contenteditable],[data-ek],[data-ak]').forEach(n => { n.removeAttribute('contenteditable'); n.removeAttribute('data-ek'); n.removeAttribute('data-ak') });
    c.querySelectorAll('script,style,iframe,object,embed').forEach(n => n.remove());
    c.querySelectorAll('*').forEach(n => { for (const a of [...n.attributes]) if (/^on/i.test(a.name) || (a.name === 'href' && /^\s*javascript:/i.test(a.value))) n.removeAttribute(a.name) });
    c.querySelectorAll('div').forEach(d => { if (!d.className) { d.before(document.createElement('br')); d.replaceWith(...d.childNodes) } });
    c.querySelectorAll('font').forEach(f => f.replaceWith(...f.childNodes));
    return c.innerHTML.replace(/(<br>\s*)+$/, '').trim();
  }
  function setHTML(el, h) {
    const keep = [...el.querySelectorAll('*')].filter(isAuto);
    el.innerHTML = h; el.querySelectorAll('span[style]').forEach(n => STATIC.add(n));
    for (const k of keep) (k.classList.contains('bgt') && el.querySelector('.nm') || el).appendChild(k);
  }

  /* ---------- 找出可編輯的區塊（以原始頁面順序編號） ---------- */
  const C = [];
  function collect() {
    ROOT.querySelectorAll('span[style]').forEach(n => STATIC.add(n));
    ROOT.querySelectorAll(SEL).forEach(el => {
      if (el.closest(SKIP) || el.closest('.ed-add')) return;
      if (el.querySelector(SEL)) return;                 // 只取最內層
      if (el.querySelector(LIVE) || el.matches(LIVE)) return; // 自動計算的欄位不給改
      if (!norm(el.textContent)) return;
      el.dataset.ek = 'e' + C.length; el._orig = cleanHTML(el); const tmp = document.createElement('div'); tmp.innerHTML = el._orig; el._fp = norm(tmp.textContent).slice(0, 24);
      C.push(el);
    });
  }
  const byKey = k => C[+k.slice(1)];
  function findEl(k, fp) {
    const el = byKey(k);
    if (el && el._fp === fp) return el;
    return C.find(e => e._fp === fp) || null;
  }

  /* ---------- 套用已存的修改 ---------- */
  function applyAll() {
    let miss = 0;
    for (const [k, r] of Object.entries(OV.t)) { const el = findEl(k, r.fp); if (el) setHTML(el, r.h); else miss++ }
    for (const a of OV.add) addEl(a);
    for (const h of OV.hide) { if (h.startsWith('r:')) { const d = document.getElementById(h.slice(2)); if (d) d.classList.add('ed-hid') } else { const [k, fp] = h.split('|'); const el = findEl(k, fp); if (el) (el.closest('li,tr,dd,dt') || el).classList.add('ed-hid') } }
    if (window.RC) { for (const n of OV.newrc) rcCreate(n); for (const [id, r] of Object.entries(OV.rc)) { const d = document.getElementById(id); if (d) rcApply(d, r) } RC.count && RC.count() }
    if (window.PL) { for (const [id, r] of Object.entries(OV.pl)) plApply(+id, r); PL.render() }
    if (miss) console.warn('edit.js：' + miss + ' 筆修改找不到原本的文字（頁面改版過），已略過');
  }
  function addEl(a) {
    const ref = a.after.startsWith('a') ? document.querySelector(`[data-ak="${a.after}"]`) : findEl(a.after, a.fp);
    if (!ref) return;
    const host = ref.closest(a.tag === 'tr' ? 'tr' : a.tag === 'li' ? 'li' : a.tag) || ref;
    const n = document.createElement(a.tag); n.className = 'ed-add ' + (a.cls || ''); n.dataset.ak = a.id; n.innerHTML = a.h;
    let at = host; while (at.nextElementSibling && at.nextElementSibling.classList.contains('ed-add') && at.nextElementSibling.dataset.after === a.after) at = at.nextElementSibling;
    n.dataset.after = a.after; at.after(n); return n;
  }

  /* ---------- 雲端讀寫 ---------- */
  async function api(method, body) {
    const r = await fetch(`https://api.github.com/repos/${cfg.repo}/contents/${PATH}`, { method, headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, cache: 'no-store', body: body && JSON.stringify(body) });
    if (method === 'GET' && r.status === 404) return null;
    if (!r.ok) throw new Error('GitHub ' + r.status);
    return r.json();
  }
  async function load() { const d = await api('GET'); if (d) { sha = d.sha; OV = Object.assign(OV, JSON.parse(DEC(d.content))) } }
  async function save() {
    OV.savedAt = new Date().toISOString();
    try { const d = await api('GET'); sha = d ? d.sha : null } catch (e) {}
    const r = await api('PUT', { message: `網頁編輯：${PAGE}`, content: ENC(JSON.stringify(OV, null, 1)), ...(sha ? { sha } : {}) });
    sha = r.content.sha; dirty = false;
  }

  /* ---------- 編輯模式 ---------- */
  const css = `.ed-fab{position:fixed;left:14px;bottom:max(16px,env(safe-area-inset-bottom));z-index:30;width:44px;height:44px;border-radius:50%;border:1px solid #bccfa3;background:#fff;font-size:19px;box-shadow:0 3px 10px #0002;cursor:pointer}
.ed-bar{position:fixed;top:0;left:0;right:0;z-index:40;display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:8px 12px calc(8px);padding-top:max(8px,env(safe-area-inset-top));background:#2d4a1e;color:#fff;font:600 13px/1.4 system-ui,sans-serif;box-shadow:0 2px 8px #0003}
.ed-bar b{flex:1;min-width:140px}.ed-bar button,.ed-dlg button{font:600 13px/1.4 inherit;padding:5px 12px;border-radius:999px;border:1px solid #fff8;background:#fff;color:#2d4a1e;cursor:pointer}.ed-bar .gh{background:transparent;color:#fff}
body.ed-on [data-ek],body.ed-on .ed-add [contenteditable]{outline:1.5px dashed #9cbf6a;outline-offset:2px;border-radius:4px;cursor:text}body.ed-on [data-ek]:focus,body.ed-on .ed-add [contenteditable]:focus{outline:2px solid #5a8a2a;background:#fffde8}
body.ed-on{padding-top:52px}.ed-hid{display:none!important}body.ed-on .ed-hid{display:revert!important;opacity:.35}body.ed-on details.rc.ed-hid{display:block!important}
.ed-add{background:#f3f9ea}.ed-tool{position:absolute;z-index:35;display:flex;gap:4px}.ed-tool button{font:600 12px/1.3 system-ui,sans-serif;padding:3px 9px;border-radius:999px;border:1px solid #bccfa3;background:#fff;color:#2d4a1e;box-shadow:0 2px 6px #0002;cursor:pointer}
.ed-rc{display:none;gap:6px;margin:6px 0 0}body.ed-on .ed-rc{display:flex}.ed-rc button{white-space:nowrap}.ed-rc button,.ed-new{font:600 12px/1.3 system-ui,sans-serif;padding:4px 10px;border-radius:999px;border:1px solid #bccfa3;background:#fff;color:#2d4a1e;cursor:pointer}.ed-new{display:none;margin:4px 0 14px}body.ed-on .ed-new{display:inline-block}
.ed-pl{position:absolute;right:8px;bottom:8px;display:none}body.ed-on .ed-pl{display:block}body.ed-on #list .card{position:relative;padding-bottom:38px}
.ed-mask{position:fixed;inset:0;z-index:50;background:#0006;display:flex;align-items:flex-end;justify-content:center}.ed-dlg{background:#fff;width:min(560px,100%);max-height:88vh;overflow:auto;border-radius:16px 16px 0 0;padding:16px;font:14px/1.5 system-ui,sans-serif;color:#2b2b2b}
.ed-dlg h3{margin:0 0 10px;font-size:17px}.ed-dlg label{display:block;margin:8px 0 2px;font-weight:700;font-size:13px;color:#4a5a3a}.ed-dlg input[type=text],.ed-dlg input[type=number],.ed-dlg textarea,.ed-dlg select{width:100%;box-sizing:border-box;font:15px/1.4 inherit;padding:7px 9px;border:1px solid #cfdcbc;border-radius:9px}.ed-dlg textarea{min-height:84px}
.ed-ch{display:flex;gap:6px;flex-wrap:wrap}.ed-ch button{background:#fff;color:#2d4a1e;border-color:#bccfa3}.ed-ch button.on{background:#2d4a1e;color:#fff}.ed-dlg .act{display:flex;gap:8px;justify-content:flex-end;margin-top:14px}.ed-dlg .act .pri{background:#2d4a1e;color:#fff}.ed-dlg small{color:#6b7560}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  let bar, tool, msg;
  function mkBar() {
    bar = document.createElement('div'); bar.className = 'ed-bar';
    bar.innerHTML = `<b>✏️ 點虛線框改字</b><span class="ed-msg"></span><button type="button" class="sv">💾 儲存</button><button type="button" class="gh cx">✕ 取消</button><button type="button" class="gh rs">↺ 還原這頁</button>`;
    msg = bar.querySelector('.ed-msg');
    bar.querySelector('.sv').onclick = async () => { flush(); msg.textContent = '儲存中…'; try { await save(); exit(); toast('已儲存，所有裝置重新整理就會看到') } catch (e) { msg.textContent = '儲存失敗：' + e.message } };
    bar.querySelector('.cx').onclick = () => { if (!dirty || confirm('放棄這次的修改？')) location.reload() };
    bar.querySelector('.rs').onclick = async () => { if (!confirm('把這一頁所有自己改過、新增、隱藏的內容全部還原成原本的樣子？')) return; OV = { v: 1, t: {}, hide: [], add: [], rc: {}, newrc: [], pl: {} }; msg.textContent = '還原中…'; try { await save(); location.reload() } catch (e) { msg.textContent = '還原失敗：' + e.message } };
    document.body.prepend(bar);
  }
  function toast(t) { const d = document.createElement('div'); d.textContent = t; d.style.cssText = 'position:fixed;left:50%;bottom:76px;transform:translateX(-50%);z-index:60;background:#2d4a1e;color:#fff;padding:8px 14px;border-radius:999px;font:600 13px system-ui;box-shadow:0 3px 10px #0003'; document.body.appendChild(d); setTimeout(() => d.remove(), 2600) }

  function editables() { return [...C, ...document.querySelectorAll('.ed-add td,.ed-add th,li.ed-add,p.ed-add,dd.ed-add,dt.ed-add,.ed-add .rn,.ed-add .rdsc,.ed-add .rb li,.ed-add .rb p')] }
  function enter() {
    on = true; document.body.classList.add('ed-on'); mkBar(); fab.hidden = true;
    for (const el of editables()) el.contentEditable = 'true';
    document.querySelectorAll('details.rc').forEach(rcButtons);
    document.querySelectorAll('h2.bh').forEach(h => { const g = h.nextElementSibling; if (window.RC && g && !g.nextElementSibling?.classList?.contains('ed-new')) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ed-new'; b.textContent = '＋ 新增一道' + h.textContent.replace(/^\S+\s*/, ''); b.onclick = () => rcForm(null, h.id); g.after(b) } });
    if (window.PL) plButtons();
  }
  function exit() { on = false; document.body.classList.remove('ed-on'); bar && bar.remove(); tool && tool.remove(); fab.hidden = false; document.querySelectorAll('[contenteditable]').forEach(e => e.removeAttribute('contenteditable')) }
  function flush() { if (document.activeElement && document.activeElement.isContentEditable) document.activeElement.blur() }

  // 記錄文字修改
  document.addEventListener('focusout', e => {
    if (!on) return; const el = e.target; if (!el.isContentEditable) return;
    const add = el.closest('.ed-add');
    if (add) { const a = OV.add.find(x => x.id === add.dataset.ak); if (a) { a.h = cleanHTML(add); dirty = true } else if (add.matches('details.rc')) rcSaveNew(add); return }
    const k = el.dataset.ek; if (!k) return;
    const h = cleanHTML(el);
    if (h === el._orig) delete OV.t[k]; else OV.t[k] = { fp: el._fp, h };
    dirty = true; msg && (msg.textContent = '有未儲存的修改');
  });
  // 貼上只要純文字；摘要列裡打空白不要收合卡片
  document.addEventListener('paste', e => { if (!on || !e.target.isContentEditable) return; e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain')) });
  document.addEventListener('click', e => { if (on && e.target.closest('summary') && (e.target.closest('[contenteditable]') || e.target.closest('.ed-rc'))) e.preventDefault() }, true);
  document.addEventListener('keydown', e => { if (on && e.target.isContentEditable && e.target.closest('summary') && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); document.execCommand(e.key === ' ' ? 'insertText' : 'insertLineBreak', false, ' ') } }, true);

  // 小工具列：＋ 新增一列／一項、🗑 隱藏
  document.addEventListener('focusin', e => {
    if (!on) return; const el = e.target; if (!el.isContentEditable) return;
    tool && tool.remove();
    const row = el.closest('li,tr,dd,dt') || (el.matches('p') ? el : null);
    if (!row || row.closest('summary')) return;
    tool = document.createElement('div'); tool.className = 'ed-tool';
    const tag = row.tagName.toLowerCase(), word = tag === 'tr' ? '一列' : '一項';
    tool.innerHTML = `<button type="button" class="a">＋ 下面加${word}</button><button type="button" class="h">${row.classList.contains('ed-add') ? '🗑 刪除' : row.classList.contains('ed-hid') ? '👁 取消隱藏' : '🗑 隱藏'}</button>`;
    const r = row.getBoundingClientRect(); tool.style.left = (scrollX + Math.max(8, r.left)) + 'px'; tool.style.top = (scrollY + r.top - 30) + 'px';
    tool.addEventListener('mousedown', ev => ev.preventDefault());
    tool.querySelector('.a').onclick = () => addAfter(row, el);
    tool.querySelector('.h').onclick = () => hideRow(row, el);
    document.body.appendChild(tool);
  });
  function anchorOf(row, el) {
    if (row.classList.contains('ed-add')) return { after: row.dataset.ak, fp: '' };
    const k = (row.matches('[data-ek]') ? row : el.closest('[data-ek]') || row.querySelector('[data-ek]'));
    return k ? { after: k.dataset.ek, fp: k._fp } : null;
  }
  function addAfter(row, el) {
    const an = anchorOf(row, el); if (!an) return;
    const tag = row.tagName.toLowerCase();
    let h;
    if (tag === 'tr') { const c = row.cloneNode(true); c.querySelectorAll('td,th').forEach(x => { x.innerHTML = x === c.firstElementChild ? '新的一列' : '' }); h = cleanHTML(c) }
    else h = '新的一項';
    const a = { id: 'a' + Date.now().toString(36), after: an.after, fp: an.fp, tag, cls: tag === 'tr' ? row.className.replace(/\bed-\S+/g, '').trim() : '', h };
    OV.add.push(a); dirty = true;
    const n = addEl(a); if (!n) return;
    const ed = tag === 'tr' ? [...n.querySelectorAll('td,th')] : [n];
    ed.forEach(x => x.contentEditable = 'true'); ed[0].focus(); document.execCommand('selectAll', false, null);
  }
  function hideRow(row, el) {
    tool && tool.remove();
    if (row.classList.contains('ed-add')) { OV.add = OV.add.filter(x => x.id !== row.dataset.ak && x.after !== row.dataset.ak); row.remove(); dirty = true; return }
    const an = anchorOf(row, el); if (!an) return; const key = an.after + '|' + an.fp;
    if (row.classList.toggle('ed-hid')) OV.hide.push(key); else OV.hide = OV.hide.filter(x => x !== key);
    dirty = true;
  }

  /* ---------- 抹茶料理：星星、難度、標籤表單＋新增料理 ---------- */
  const LV = { 1: '🟢 易', 2: '🟡 中', 3: '🔴 難' }, PW = { g: '💎 好茶', d: '🍵 日常', c: '🥣 料理用' }, TG = { fast: ['⚡', '5 分鐘內'], cold: ['❄️', '要冷藏／冷凍'], oven: ['🔥', '要烤箱'] };
  const timeOf = d => { const s = [...d.querySelectorAll('.rm span')].find(x => x.textContent.includes('⏱')); return s ? s.textContent.replace('⏱', '').trim() : '' };
  function rcPaint(d, time) {
    const s = +d.dataset.s || 3, lv = d.dataset.d || '1', p = d.dataset.p || 'd', t = (d.dataset.t || '').split(' ').filter(Boolean);
    const stEl = d.querySelector('.st'); if (stEl) { stEl.textContent = '★'.repeat(s) + '☆'.repeat(5 - s); stEl.title = `推薦度 ${s}/5` }
    const rm = d.querySelector('.rm'); if (rm) rm.innerHTML = `<span class="lv lv${lv}">${LV[lv]}</span><span>⏱ ${time ?? timeOf(d)}</span><span class="pw pw-${p}">${PW[p]}</span>` + t.map(x => `<span class="tg" title="${TG[x][1]}">${TG[x][0]}</span>`).join('');
  }
  function rcApply(d, r) { const time = r.time ?? timeOf(d); for (const k of ['s', 'd', 'p', 't']) if (r[k] != null) d.dataset[k] = r[k]; rcPaint(d, time); rcButtons(d) }
  function rcButtons(d) {
    if (!d.querySelector('.ed-rc')) { const b = document.createElement('div'); b.className = 'ed-rc'; b.innerHTML = '<button type="button" class="f">⚙️ 標籤</button><button type="button" class="h"></button>'; d.querySelector('.sx')?.appendChild(b); b.querySelector('.f').onclick = e => { e.preventDefault(); rcForm(d) }; b.querySelector('.h').onclick = e => { e.preventDefault(); rcHide(d) } }
    const h = d.querySelector('.ed-rc .h'); if (h) h.textContent = d.classList.contains('ed-add') ? '🗑 刪除' : d.classList.contains('ed-hid') ? '👁 取消隱藏' : '🗑 隱藏';
  }
  function rcHide(d) {
    if (d.classList.contains('ed-add')) { if (!confirm('刪除這道自己新增的料理？')) return; OV.newrc = OV.newrc.filter(x => x.id !== d.id); d.remove() }
    else { const k = 'r:' + d.id; if (d.classList.toggle('ed-hid')) OV.hide.push(k); else OV.hide = OV.hide.filter(x => x !== k); rcButtons(d) }
    dirty = true; RC.count && RC.count();
  }
  const chips = (name, opts, cur, multi) => `<div class="ed-ch" data-n="${name}">${opts.map(([v, t]) => `<button type="button" data-v="${v}" class="${(multi ? cur.includes(v) : String(cur) === String(v)) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  function dialog(html, onOk) {
    const m = document.createElement('div'); m.className = 'ed-mask'; m.innerHTML = `<div class="ed-dlg">${html}<div class="act"><button type="button" class="no">取消</button><button type="button" class="pri ok">確定</button></div></div>`;
    m.querySelectorAll('.ed-ch').forEach(g => g.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (g.dataset.multi) b.classList.toggle('on'); else g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)) });
    m.querySelector('.no').onclick = () => m.remove(); m.onclick = e => { if (e.target === m) m.remove() };
    m.querySelector('.ok').onclick = () => { if (onOk(m) !== false) m.remove() };
    document.body.appendChild(m); return m;
  }
  const pick = (m, n) => { const g = m.querySelector(`.ed-ch[data-n="${n}"]`); const v = [...g.querySelectorAll('button.on')].map(b => b.dataset.v); return g.dataset.multi ? v : v[0] };
  const SECS = () => [...document.querySelectorAll('h2.bh')].map(h => [h.id, h.textContent]);
  function rcForm(d, sec) {
    const isNew = !d, cur = d ? { s: d.dataset.s, d: d.dataset.d, p: d.dataset.p, t: (d.dataset.t || '').split(' ').filter(Boolean), time: timeOf(d) } : { s: '4', d: '1', p: 'd', t: [], time: '10 分' };
    const extra = isNew ? `<label>分類</label><select class="sec">${SECS().map(([id, t]) => `<option value="${id}" ${id === sec ? 'selected' : ''}>${t}</option>`).join('')}</select><label>名稱</label><input type="text" class="nm" placeholder="例：抹茶紅豆鬆餅"><label>一句話說明</label><input type="text" class="ds"><label>材料（一行一項）</label><textarea class="mt" placeholder="抹茶 2g\n牛奶 150ml"></textarea><label>步驟（一行一步）</label><textarea class="sp"></textarea><label>小提醒（可空白）</label><input type="text" class="tp">` : `<p><small>名稱、說明、材料、步驟直接點卡片上的文字修改。</small></p>`;
    dialog(`<h3>${isNew ? '＋ 新增料理' : '⚙️ ' + d.querySelector('.rn').textContent}</h3>${extra}<label>推薦度</label>${chips('s', [5, 4, 3, 2, 1].map(n => [n, '★' + n]), cur.s)}<label>難度</label>${chips('d', [[1, '🟢 易'], [2, '🟡 中'], [3, '🔴 難']], cur.d)}<label>用粉</label>${chips('p', [['g', '💎 好茶'], ['d', '🍵 日常'], ['c', '🥣 料理用']], cur.p)}<label>特性（可複選）</label>${chips('t', [['fast', '⚡ 5 分內'], ['cold', '❄️ 冷藏／冷凍'], ['oven', '🔥 烤箱']], cur.t, true).replace('class="ed-ch"', 'class="ed-ch" data-multi="1"')}<label>時間</label><input type="text" class="tm" value="${cur.time.replace(/"/g, '&quot;')}">`, m => {
      const r = { s: pick(m, 's'), d: pick(m, 'd'), p: pick(m, 'p'), t: pick(m, 't').join(' '), time: m.querySelector('.tm').value.trim() };
      if (isNew) {
        const nm = m.querySelector('.nm').value.trim(); if (!nm) { alert('請填名稱'); return false }
        const n = { id: 'r-u' + Date.now().toString(36), sec: m.querySelector('.sec').value, name: nm, desc: m.querySelector('.ds').value.trim(), mt: m.querySelector('.mt').value.split('\n').map(x => x.trim()).filter(Boolean), sp: m.querySelector('.sp').value.split('\n').map(x => x.trim()).filter(Boolean), tip: m.querySelector('.tp').value.trim(), ...r };
        OV.newrc.push(n); const el = rcCreate(n); rcButtons(el); el.querySelectorAll('.rn,.rdsc,.rb li,.rb p').forEach(x => x.contentEditable = 'true'); el.scrollIntoView({ block: 'center' });
      } else if (d.classList.contains('ed-add')) { const n = OV.newrc.find(x => x.id === d.id); Object.assign(n, r); rcApply(d, r) }
      else { OV.rc[d.id] = r; rcApply(d, r) }
      dirty = true; RC.count && RC.count();
    });
  }
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function rcCreate(n) {
    const h = document.getElementById(n.sec); if (!h) return null; const g = h.nextElementSibling;
    const d = document.createElement('details'); d.className = 'rc ed-add'; d.id = n.id; Object.assign(d.dataset, { s: n.s, d: n.d, p: n.p, t: n.t || '', c: n.sec });
    d.innerHTML = `<summary><div class="sw"><div class="art" style="display:grid;place-items:center;font-size:44px;background:#eef5e3;border-radius:12px;aspect-ratio:4/3">🍵</div><div class="sx"><div class="rh"><span class="rn">${esc(n.name)}</span><span class="st"></span></div><div class="rm"></div><div class="rdsc">${esc(n.desc)}</div></div></div></summary><div class="rb"><h4>材料</h4><ul>${n.mt.map(x => `<li>${esc(x)}</li>`).join('')}</ul><h4>步驟</h4><ol>${n.sp.map(x => `<li>${esc(x)}</li>`).join('')}</ol>${n.tip ? `<p class="tip">💡 ${esc(n.tip)}</p>` : ''}</div>`;
    if (n.html) d.innerHTML = n.html;
    g.appendChild(d); rcPaint(d, n.time); return d;
  }
  function rcSaveNew(d) { const n = OV.newrc.find(x => x.id === d.id); if (!n) return; const c = d.cloneNode(true); c.querySelector('.ed-rc')?.remove(); n.html = cleanHTML(c); dirty = true }

  /* ---------- 抹茶比較表：每款茶的資料表單 ---------- */
  function plApply(id, r) {
    const it = PL.D.items[id]; if (!it) return; Object.assign(it, r);
    if (r.s) { const k = it.twd ? 1 : .21; const m = it.s[it.m] || it.s[0]; if (!it.s[it.m]) it.m = 0; it.tw = Math.round(m[2] * k); it.pg = m[1] ? +(m[2] * k / m[1]).toFixed(1) : null; const g = it.s.filter(x => x[1]).map(x => x[2] * k / x[1]); it.pgmin = g.length ? +Math.min(...g).toFixed(1) : it.pg }
  }
  function plButtons() { document.querySelectorAll('#list .card').forEach(c => { if (c.querySelector('.ed-pl')) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'ed-pl ed-new'; b.style.display = 'block'; b.textContent = '⚙️ 編輯這款'; b.onclick = () => plForm(+c.dataset.id); c.appendChild(b) }) }
  function plForm(id) {
    const it = PL.D.items[id];
    dialog(`<h3>⚙️ ${esc(it.n)}</h3><label>茶名</label><input type="text" class="n" value="${esc(it.n)}"><label>讀音</label><input type="text" class="r" value="${esc(it.r)}"><label>等級</label><input type="text" class="lvl" value="${esc(it.lvl)}"><label>說明</label><textarea class="d">${esc(it.d)}</textarea><label>規格與價格（一行一種：名稱｜克數｜${it.twd ? '台幣' : '日圓'}）</label><textarea class="s">${it.s.map(x => x.join('｜')).join('\n')}</textarea><label>預設顯示第幾個規格</label><input type="number" class="m" min="1" value="${(it.m || 0) + 1}"><p><small>有貨／售完由系統自動偵測，這裡不用填。</small></p>`, m => {
      const s = m.querySelector('.s').value.split('\n').map(l => l.split(/[｜|]/).map(x => x.trim())).filter(x => x[0]).map(([a, g, p]) => [a, +g || 0, +String(p).replace(/[^\d.]/g, '') || 0]);
      const r = { n: m.querySelector('.n').value.trim(), r: m.querySelector('.r').value.trim(), lvl: m.querySelector('.lvl').value.trim(), d: m.querySelector('.d').value.trim(), s, m: Math.max(0, Math.min(s.length - 1, (+m.querySelector('.m').value || 1) - 1)) };
      OV.pl[id] = r; plApply(id, r); PL.render(); plButtons(); dirty = true; msg && (msg.textContent = '有未儲存的修改');
    });
  }
  if (window.PL) { const r0 = PL.render; PL.render = (...a) => { r0(...a); if (on) plButtons() } }

  /* ---------- 啟動 ---------- */
  let fab;
  async function start() {
    collect();
    if (!cfg || !cfg.token) return;   // 沒設定同步的裝置：只看原始頁面
    fab = document.createElement('button'); fab.type = 'button'; fab.className = 'ed-fab'; fab.title = '編輯這一頁'; fab.textContent = '✏️'; fab.onclick = enter; document.body.appendChild(fab);
    try { await load(); applyAll() } catch (e) { console.warn('edit.js 讀取失敗', e) }
  }
  addEventListener('beforeunload', e => { if (on && dirty) { e.preventDefault(); e.returnValue = '' } });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
