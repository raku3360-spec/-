(() => {
'use strict';
const KEY = 'kakeibo.v1';
const DAILY = '日常支出';
const CATS = ['ガジェット', '服・ファッション', '趣味・エンタメ', '生活用品', 'その他'];
const TYPES = [['income', '収入'], ['expense', '支出'], ['wish', '欲しいもの'], ['saving', '我慢貯金'], ['prepay', '先払い'], ['tip', 'Tips']];
const COLORS = ['#4D6B51', '#7C9A7E', '#A9BFA6', '#C9B79C', '#9AA7B0', '#D3C8B8', '#B5675B'];
const TITLES = { input: '入力', book: '家計簿', wish: 'ほしい物リスト', tips: 'Tips' };

/* ---------- データ ---------- */
let S = load();
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && Array.isArray(d.tx)) return norm(d); } catch (e) {}
  return norm({});
}
function norm(d) {
  return { tx: d.tx || [], wishes: d.wishes || [], tips: d.tips || [], cats: d.cats && d.cats.length ? d.cats : [...CATS], opt: Object.assign({ wishMonth: '' }, d.opt) };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('保存できませんでした'); } }

/* ---------- ユーティリティ ---------- */
const $ = s => document.querySelector(s);
const p2 = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const ym = s => s.slice(0, 7);
const yen = n => '¥' + Math.round(n).toLocaleString('ja-JP');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
const addMonth = (m, n) => { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + n, 1); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`; };
const mLabel = m => `${+m.slice(5)}月`;
const fld = (id, label, val, extra = '') => `<label>${label}</label><input id="${id}" value="${esc(val)}" ${extra}>`;
let tt;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 1800); }

/* ---------- 集計 ---------- */
// 所持金 = 収入合計 − 支出合計（先払いは支出として扱う／我慢貯金は所持金に加算しない）
const total = type => sum(S.tx.filter(t => t.type === type), t => t.amount);
const balance = () => total('income') - total('expense');
const paid = w => sum(S.tx.filter(t => t.wishId === w.id && t.prepay), t => t.amount);   // 先払い済みの額
const remain = w => Math.max(0, w.amount - paid(w));                                      // 残りの額

/* ---------- ナビゲーション ---------- */
let page = 'input';
function show(n) {
  page = n; closeSheet();
  document.querySelectorAll('.page').forEach(e => e.classList.toggle('on', e.id === 'p-' + n));
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.p === n));
  $('#title').textContent = TITLES[n];
  scrollTo(0, 0); render();
}
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => show(b.dataset.p));
function render() { ({ input: rInput, book: rBook, wish: rWish, tips: rTips })[page](); }

/* ---------- カテゴリ選択（Notion風：その場で追加） ---------- */
function catHTML(id, val) {
  return `<div class="chips cat" id="${id}" data-v="${esc(val)}">${S.cats.map(c => `<button type="button" class="chip${c === val ? ' on' : ''}" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div><div class="hint" style="text-align:left">カテゴリの追加・変更は右上の設定から</div>`;
}
function wireCat(root) {
  root.querySelectorAll('.cat').forEach(box => {
    box.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      box.dataset.v = b.dataset.c;
      box.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('on', x === b));
    };
  });
}

/* ---------- 編集シート ---------- */
function closeSheet() { const o = $('#ov'); if (o) o.remove(); }
function sheet(title, body, onSave) {
  closeSheet();
  const o = document.createElement('div'); o.className = 'ov'; o.id = 'ov';
  o.innerHTML = `<div class="sheet" role="dialog" aria-label="${esc(title)}"><div class="row"><strong>${esc(title)}</strong><button class="sm" id="s-x">閉じる</button></div>${body}<button class="btn" id="s-ok">保存</button></div>`;
  document.body.appendChild(o);
  o.onclick = e => { if (e.target === o) closeSheet(); };
  $('#s-x').onclick = closeSheet;
  wireCat(o);
  $('#s-ok').onclick = () => { if (onSave(o) !== false) closeSheet(); };
}
const val = (o, id) => o.querySelector(id).value.trim();
const num = (o, id) => Math.round(Number(val(o, id)));

function editTx(id) {
  const t = S.tx.find(x => x.id === id); if (!t) return;
  sheet('履歴を編集', fld('e-title', 'タイトル', t.title, 'maxlength="60"') + fld('e-amount', '金額（円）', t.amount, 'type="number" inputmode="numeric" min="1"') + fld('e-date', '日付', t.date, 'type="date"'), o => {
    if (!val(o, '#e-title')) { toast('タイトルを入力してください'); return false; }
    if (!(num(o, '#e-amount') > 0)) { toast('金額を入力してください'); return false; }
    t.title = val(o, '#e-title'); t.amount = num(o, '#e-amount'); t.date = val(o, '#e-date') || t.date;
    save(); render(); toast('更新しました');
  });
}
function editWish(id) {
  const w = S.wishes.find(x => x.id === id); if (!w) return;
  sheet('ほしい物を編集', fld('e-title', 'タイトル', w.title, 'maxlength="60"') + fld('e-amount', '金額（円）', w.amount, 'type="number" inputmode="numeric" min="1"') + fld('e-month', '購入したい月', w.month, 'type="month"') + `<label>カテゴリ</label>${catHTML('e-cat', w.category)}`, o => {
    if (!val(o, '#e-title')) { toast('タイトルを入力してください'); return false; }
    if (!(num(o, '#e-amount') > 0)) { toast('金額を入力してください'); return false; }
    w.title = val(o, '#e-title'); w.amount = num(o, '#e-amount'); w.month = val(o, '#e-month') || w.month; w.category = o.querySelector('#e-cat').dataset.v;
    save(); render(); toast('更新しました');
  });
}
function editTip(id) {
  const t = S.tips.find(x => x.id === id); if (!t) return;
  sheet('Tipsを編集', `<label>メモ</label><textarea id="e-text" maxlength="500">${esc(t.text)}</textarea>`, o => {
    if (!val(o, '#e-text')) { toast('メモを入力してください'); return false; }
    t.text = val(o, '#e-text'); save(); render(); toast('更新しました');
  });
}

/* ---------- 先払い ---------- */
function doPrepay(w, amount, date) {
  if (!(amount > 0)) { toast('金額を入力してください'); return false; }
  if (amount > remain(w)) { toast(`残りは${yen(remain(w))}です`); return false; }
  S.tx.push({ id: uid(), type: 'expense', prepay: true, title: w.title + '（先払い）', amount, date, category: w.category, wishId: w.id });
  save(); toast('先払いしました'); return true;
}
function prepaySheet(id) {
  const w = S.wishes.find(x => x.id === id); if (!w) return;
  sheet('先払い：' + w.title, `<div class="label">残り ${yen(remain(w))}</div>` + fld('e-amount', '先払いする金額（円）', remain(w), 'type="number" inputmode="numeric" min="1"') + fld('e-date', '日付', today(), 'type="date"'),
    o => { if (!doPrepay(w, num(o, '#e-amount'), val(o, '#e-date') || today())) return false; render(); });
}

/* ---------- 1. 入力 ---------- */
let type = 'expense';
function rInput() {
  const todo = S.wishes.filter(w => w.status === 'todo');
  const opts = todo.map(w => `<option value="${w.id}">${esc(w.title)}（${paid(w) ? '残り' + yen(remain(w)) : yen(w.amount)}）</option>`).join('');
  const wsel = req => `<label>ほしい物リストから選択</label><select id="f-wish"><option value="">${req ? '選んでください' : '選択しない'}</option>${opts}</select>`;
  const ph = { income: '給料', expense: 'ランチ', wish: 'ワイヤレスイヤホン', saving: 'コンビニをやめた' }[type];
  const title = fld('f-title', 'タイトル', '', `maxlength="60" placeholder="例：${ph}"`);
  const amount = fld('f-amount', '金額（円）', '', 'type="number" inputmode="numeric" min="1" placeholder="0"');
  const date = fld('f-date', '日付', today(), 'type="date"');
  let f = '';
  if (type === 'income') f = title + amount + date;
  if (type === 'expense') f = wsel(false) + title + amount + date;
  if (type === 'saving') f = wsel(false) + title + amount + date;
  if (type === 'wish') f = title + amount + fld('f-month', '購入したい月', addMonth(ym(today()), 1), 'type="month"') + `<label>カテゴリ</label>${catHTML('f-cat', S.cats[0])}`;
  if (type === 'prepay') f = todo.length ? `<div class="label">ほしい物のうち、先に払ったことにする分を記録します。支出として扱われ、購入時は残りだけが記録されます。</div>` + wsel(true) + amount + date : '<div class="empty">先払いできるほしい物がありません。<br>先に「欲しいもの」を追加してください。</div>';
  if (type === 'tip') f = `<label>メモ</label><textarea id="f-text" maxlength="500" placeholder="お金の使い方や節約の工夫など"></textarea>`;
  $('#p-input').innerHTML = `<div class="chips" role="tablist">${TYPES.map(([k, l]) => `<button class="chip${k === type ? ' on' : ''}" data-t="${k}">${l}</button>`).join('')}</div>${f}${type === 'prepay' && !todo.length ? '' : `<button class="btn" id="f-save">${type === 'tip' ? 'Tipsを保存' : '記録する'}</button>`}`;
  document.querySelectorAll('.chip[data-t]').forEach(c => c.onclick = () => { type = c.dataset.t; rInput(); });
  wireCat($('#p-input'));
  const sv = $('#f-save'); if (sv) sv.onclick = submit;
  const ws = $('#f-wish');
  if (ws) ws.onchange = () => {
    const w = S.wishes.find(x => x.id === ws.value);
    if (!w) return;
    const t = $('#f-title'); if (t) t.value = w.title;
    $('#f-amount').value = type === 'saving' ? w.amount : remain(w);
  };
}
function submit() {
  const v = id => { const e = $(id); return e ? e.value.trim() : ''; };
  if (type === 'tip') {
    if (!v('#f-text')) return toast('メモを入力してください');
    S.tips.unshift({ id: uid(), text: v('#f-text'), date: today() });
    save(); toast('Tipsを保存しました'); return rInput();
  }
  const amount = Math.round(Number(v('#f-amount'))), w = S.wishes.find(x => x.id === v('#f-wish'));
  if (type === 'prepay') {
    if (!w) return toast('ほしい物を選んでください');
    if (doPrepay(w, amount, v('#f-date') || today())) rInput(); return;
  }
  const title = v('#f-title');
  if (!title) return toast('タイトルを入力してください');
  if (!(amount > 0)) return toast('金額を入力してください');
  if (type === 'wish') {
    S.wishes.push({ id: uid(), title, amount, month: v('#f-month') || ym(today()), category: $('#f-cat').dataset.v, status: 'todo' });
    save(); toast('ほしい物に追加しました'); return rInput();
  }
  const tx = { id: uid(), type, title, amount, date: v('#f-date') || today() };
  if (type === 'expense') tx.category = w ? w.category : DAILY;
  if (w) {
    if (type === 'saving' && paid(w) > 0) {
      if (!confirm(`先払い済みの${yen(paid(w))}は取り消されます。よろしいですか？`)) return;
      S.tx = S.tx.filter(t => !(t.wishId === w.id && t.prepay));
    }
    tx.wishId = w.id; w.status = type === 'expense' ? 'bought' : 'resisted';
  }
  S.tx.push(tx);
  save(); toast({ income: '収入を記録しました', expense: '支出を記録しました', saving: '我慢、えらい！' }[type]); rInput();
}

/* ---------- 2. 家計簿 ---------- */
let cm = ym(today()), mode = 'bar';
function rBook() {
  const sorted = [...S.tx].sort((a, b) => (b.date + b.id).localeCompare(a.date + a.id));
  $('#p-book').innerHTML = `
  <div class="card"><div class="label">現在の所持金</div><div class="big">${yen(balance())}</div>
    <div class="label">収入 ${yen(total('income'))} − 支出 ${yen(total('expense'))}</div></div>
  <div class="card"><div class="label">我慢貯金の累計</div><div class="big inc">${yen(total('saving'))}</div></div>
  <div class="card">
    <div class="nav"><button id="pm" aria-label="前の月">‹</button><strong>${cm.slice(0, 4)}年${+cm.slice(5)}月</strong><button id="nm" aria-label="次の月">›</button></div>
    <div class="chart" id="chart" role="button" tabindex="0" aria-label="グラフを切り替え">${mode === 'bar' ? bars() : pie()}</div>
    <div class="hint">グラフをタップで${mode === 'bar' ? 'カテゴリ別' : '月の収支'}に切り替え</div></div>
  <h2>履歴</h2>
  <div class="card">${sorted.length ? sorted.map(t => `<div class="item"><div><div class="t">${esc(t.title)}</div><div class="s">${t.date}${t.category ? '・' + esc(t.category) : ''}${t.type === 'saving' ? '・我慢貯金' : ''}</div></div>
    <div style="text-align:right"><div class="amt ${t.type === 'income' ? 'inc' : t.type === 'saving' ? 'sav' : ''}">${t.type === 'expense' ? '−' : '＋'}${yen(t.amount)}</div><div class="acts" style="justify-content:flex-end;margin-top:4px"><button class="sm" data-e="${t.id}">編集</button><button class="sm del" data-d="${t.id}">削除</button></div></div></div>`).join('') : '<div class="empty">まだ記録がありません。<br>「入力」から追加できます。</div>'}</div>`;
  $('#pm').onclick = () => { cm = addMonth(cm, -1); rBook(); };
  $('#nm').onclick = () => { cm = addMonth(cm, 1); rBook(); };
  const flip = () => { mode = mode === 'bar' ? 'pie' : 'bar'; rBook(); };
  $('#chart').onclick = flip;
  $('#chart').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } };
  document.querySelectorAll('[data-d]').forEach(b => b.onclick = () => delTx(b.dataset.d));
  document.querySelectorAll('[data-e]').forEach(b => b.onclick = () => editTx(b.dataset.e));
}
function renameCat(old) {
  const n = (prompt('新しいカテゴリ名', old) || '').trim();
  if (!n || n === old) return false;
  if (n === DAILY || S.cats.includes(n)) { toast('同じ名前のカテゴリがあります'); return false; }
  S.cats[S.cats.indexOf(old)] = n;
  S.wishes.forEach(w => { if (w.category === old) w.category = n; });
  S.tx.forEach(t => { if (t.category === old) t.category = n; });
  save(); return true;
}
function delCat(c) {
  if (S.cats.length <= 1) { toast('カテゴリは最低1つ必要です'); return false; }
  if (!confirm(`「${c}」を削除しますか？（既存の記録のカテゴリ名はそのまま残ります）`)) return false;
  S.cats = S.cats.filter(x => x !== c); save(); return true;
}
function delTx(id) {
  const t = S.tx.find(x => x.id === id);
  if (!t || !confirm(`「${t.title}」を削除しますか？`)) return;
  S.tx = S.tx.filter(x => x.id !== id);
  const w = t.wishId && !t.prepay && S.wishes.find(x => x.id === t.wishId);
  if (w) w.status = 'todo';
  save(); rBook();
}
function bars() {
  const ms = [-5, -4, -3, -2, -1, 0].map(n => addMonth(cm, n));
  const data = ms.map(m => ({ m, i: sum(S.tx.filter(t => t.type === 'income' && ym(t.date) === m), t => t.amount), e: sum(S.tx.filter(t => t.type === 'expense' && ym(t.date) === m), t => t.amount) }));
  const max = Math.max(1, ...data.flatMap(d => [d.i, d.e]));
  const H = 130, W = 320, bw = 14, gap = W / 6;
  const g = data.map((d, k) => {
    const x = k * gap + gap / 2, hi = d.i / max * H, he = d.e / max * H, cur = d.m === cm;
    return `<rect x="${x - bw - 1}" y="${150 - hi}" width="${bw}" height="${Math.max(hi, 1)}" rx="3" fill="#7C9A7E"/><rect x="${x + 1}" y="${150 - he}" width="${bw}" height="${Math.max(he, 1)}" rx="3" fill="#D3C8B8"/><text x="${x}" y="170" text-anchor="middle" font-size="11" fill="${cur ? '#2A2F2A' : '#8B9188'}" font-weight="${cur ? 700 : 400}">${mLabel(d.m)}</text>`;
  }).join('');
  const c = data[5];
  return `<svg viewBox="0 0 ${W} 178"><line x1="0" y1="150.5" x2="${W}" y2="150.5" stroke="#E9EBE4"/>${g}</svg>
  <div class="legend"><div><span><span class="dot" style="background:#7C9A7E"></span>収入</span><b>${yen(c.i)}</b></div><div><span><span class="dot" style="background:#D3C8B8"></span>支出</span><b>${yen(c.e)}</b></div><div><span>差額</span><b>${c.i - c.e < 0 ? '−' : ''}${yen(Math.abs(c.i - c.e))}</b></div></div>`;
}
function pie() {
  const map = {};
  S.tx.filter(t => t.type === 'expense' && ym(t.date) === cm).forEach(t => { const k = t.category || DAILY; map[k] = (map[k] || 0) + t.amount; });
  const ents = Object.entries(map).sort((a, b) => b[1] - a[1]), tot = sum(ents, e => e[1]);
  if (!tot) return '<div class="empty">この月の支出はありません</div>';
  let a0 = -Math.PI / 2;
  const R = 70, cx = 90, cy = 80;
  const paths = ents.map(([k, v], i) => {
    const a1 = a0 + v / tot * Math.PI * 2, col = COLORS[i % COLORS.length];
    const pt = a => `${(cx + R * Math.cos(a)).toFixed(2)} ${(cy + R * Math.sin(a)).toFixed(2)}`;
    const d = ents.length === 1 ? `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${col}"/>` : `<path d="M${cx} ${cy} L${pt(a0)} A${R} ${R} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${pt(a1)}Z" fill="${col}" stroke="#fff" stroke-width="2"/>`;
    a0 = a1; return d;
  }).join('');
  return `<svg viewBox="0 0 180 160" style="max-width:240px;margin:0 auto">${paths}<circle cx="${cx}" cy="${cy}" r="34" fill="#fff"/></svg>
  <div class="legend">${ents.map(([k, v], i) => `<div><span><span class="dot" style="background:${COLORS[i % COLORS.length]}"></span>${esc(k)}</span><span>${yen(v)}（${Math.round(v / tot * 100)}%）</span></div>`).join('')}</div>`;
}
function exportJSON() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }));
  a.download = `kakeibo-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function importJSON(e) {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(r.result);
      if (!Array.isArray(d.tx) || !Array.isArray(d.wishes) || !Array.isArray(d.tips)) throw 0;
      if (!confirm('現在のデータを読み込んだデータで置き換えます。よろしいですか？')) return;
      S = norm(d); save(); closeSheet(); render(); toast('読み込みました');
    } catch (x) { toast('このファイルは読み込めません'); }
  };
  r.readAsText(f); e.target.value = '';
}

/* ---------- 3. ほしい物リスト ---------- */
function setWish(id, status) {
  const w = S.wishes.find(x => x.id === id); if (!w) return;
  if (status === 'resisted' && paid(w) > 0 && !confirm(`先払い済みの${yen(paid(w))}は取り消されます。よろしいですか？`)) return;
  // 先払い分は「購入した」「戻す」では残し、「我慢した」のときだけ取り消す
  S.tx = S.tx.filter(t => t.wishId !== id || (t.prepay && status !== 'resisted'));
  w.status = status;
  if (status === 'bought' && remain(w) > 0) S.tx.push({ id: uid(), type: 'expense', title: w.title, amount: remain(w), date: today(), category: w.category, wishId: id });
  if (status === 'resisted') S.tx.push({ id: uid(), type: 'saving', title: w.title, amount: w.amount, date: today(), wishId: id });
  save(); rWish();
}
function rWish() {
  const target = S.opt.wishMonth || ym(today());
  const todo = S.wishes.filter(w => w.status === 'todo').sort((a, b) => a.month.localeCompare(b.month));
  const inRange = todo.filter(w => w.month <= target), later = todo.filter(w => w.month > target);
  const done = S.wishes.filter(w => w.status !== 'todo');
  const item = w => { const pd = paid(w); return `<div class="item"><div style="flex:1;min-width:0"><div class="t">${esc(w.title)}</div><div class="s">${esc(w.category)}・${w.month.replace('-', '年')}月${w.status === 'bought' ? '・購入済み' : w.status === 'resisted' ? '・我慢達成' : ''}</div>
    ${w.status === 'todo' && pd ? `<div class="s inc">先払い ${yen(pd)} ／ 残り ${yen(remain(w))}</div><div class="bar"><i style="width:${Math.min(100, pd / w.amount * 100)}%"></i></div>` : ''}
    <div class="acts">${w.status === 'todo' ? `<button class="sm" data-s="bought" data-i="${w.id}">購入した</button><button class="sm" data-s="resisted" data-i="${w.id}">我慢した</button>${remain(w) > 0 ? `<button class="sm" data-pp="${w.id}">先払い</button>` : ''}` : `<button class="sm" data-s="todo" data-i="${w.id}">未購入に戻す</button>`}<button class="sm" data-we="${w.id}">編集</button><button class="sm del" data-x="${w.id}">削除</button></div></div>
    <div class="amt">${yen(w.amount)}</div></div>`; };
  const list = (h, a, cls) => a.length ? `<h2>${h}</h2><div class="card ${cls || ''}">${a.map(item).join('')}</div>` : '';
  const pdSum = sum(inRange, paid);
  $('#p-wish').innerHTML = `
  <div class="card"><label style="margin-top:0">この月までに買いたい</label><input type="month" id="w-m" value="${target}">
    <div class="label" style="margin-top:14px">購入に必要な残りの合計（${inRange.length}件）</div><div class="big">${yen(sum(inRange, remain))}</div>
    ${pdSum ? `<div class="label">先払い済み ${yen(pdSum)} を除く</div>` : ''}</div>
  ${inRange.length ? '' : '<div class="empty">この月までの未購入アイテムはありません。<br>「入力」から追加できます。</div>'}
  ${list('対象のアイテム', inRange)}${list('これ以降の予定', later, 'dim')}${list('完了', done, 'dim')}`;
  $('#w-m').onchange = e => { S.opt.wishMonth = e.target.value; save(); rWish(); };
  document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => setWish(b.dataset.i, b.dataset.s));
  document.querySelectorAll('[data-pp]').forEach(b => b.onclick = () => prepaySheet(b.dataset.pp));
  document.querySelectorAll('[data-we]').forEach(b => b.onclick = () => editWish(b.dataset.we));
  document.querySelectorAll('[data-x]').forEach(b => b.onclick = () => {
    const w = S.wishes.find(x => x.id === b.dataset.x);
    if (!confirm(`「${w.title}」を削除しますか？（家計簿の履歴は残ります）`)) return;
    S.tx.forEach(t => { if (t.wishId === w.id) delete t.wishId; });
    S.wishes = S.wishes.filter(x => x.id !== w.id); save(); rWish();
  });
}

/* ---------- 4. Tips ---------- */
function rTips() {
  $('#p-tips').innerHTML = S.tips.length ? S.tips.map(t => `<div class="card"><div class="tip">${esc(t.text)}</div><div class="row" style="margin-top:10px"><span class="label">${t.date}</span><span class="acts" style="margin:0"><button class="sm" data-te="${t.id}">編集</button><button class="sm del" data-t="${t.id}">削除</button></span></div></div>`).join('') : '<div class="empty">Tipsはまだありません。<br>「入力」からメモを追加できます。</div>';
  document.querySelectorAll('[data-te]').forEach(b => b.onclick = () => editTip(b.dataset.te));
  document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { if (confirm('このTipsを削除しますか？')) { S.tips = S.tips.filter(x => x.id !== b.dataset.t); save(); rTips(); } });
}

/* ---------- 設定（カテゴリ編集・バックアップ） ---------- */
function openSettings() {
  closeSheet();
  let changed = false;
  const o = document.createElement('div'); o.className = 'ov'; o.id = 'ov';
  document.body.appendChild(o);
  const close = () => { closeSheet(); if (changed) render(); };
  o.onclick = e => { if (e.target === o) close(); };
  const draw = () => {
    const y = o.firstElementChild ? o.firstElementChild.scrollTop : 0;
    o.innerHTML = `<div class="sheet" role="dialog" aria-label="設定"><div class="row"><strong style="font-size:18px">設定</strong><button class="sm" id="s-x">閉じる</button></div>
    <h2>カテゴリ</h2>
    <div class="card">${S.cats.map(c => `<div class="item" style="align-items:center"><span class="t">${esc(c)}</span><span class="acts" style="margin:0"><button class="sm" data-cr="${esc(c)}">名前変更</button><button class="sm del" data-cd="${esc(c)}">削除</button></span></div>`).join('')}
      <div class="row" style="margin-top:14px"><input id="nc" maxlength="20" placeholder="新しいカテゴリ名"><button class="sm" id="nc-add" style="flex:none;padding:10px 16px">追加</button></div></div>
    <div class="label">ほしい物を選ばない支出は、自動で「${DAILY}」になります。</div>
    <h2>バックアップ</h2>
    <div class="card"><button class="btn ghost" id="exp" style="margin-top:0">JSONを書き出す</button>
      <button class="btn ghost" id="imp">JSONを読み込む</button><input type="file" id="file" accept="application/json,.json" hidden>
      <button class="btn ghost" id="rst" style="color:var(--warn)">すべてのデータを削除</button></div></div>`;
    o.firstElementChild.scrollTop = y;
    $('#s-x').onclick = close;
    const add = () => {
      const n = $('#nc').value.trim();
      if (!n) return;
      if (n === DAILY || S.cats.includes(n)) return toast('同じ名前のカテゴリがあります');
      S.cats.push(n); save(); changed = true; draw();
    };
    $('#nc-add').onclick = add;
    $('#nc').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
    o.querySelectorAll('[data-cr]').forEach(b => b.onclick = () => { if (renameCat(b.dataset.cr)) { changed = true; draw(); } });
    o.querySelectorAll('[data-cd]').forEach(b => b.onclick = () => { if (delCat(b.dataset.cd)) { changed = true; draw(); } });
    $('#exp').onclick = exportJSON;
    $('#imp').onclick = () => $('#file').click();
    $('#file').onchange = importJSON;
    $('#rst').onclick = () => { if (confirm('すべてのデータを削除します。元に戻せません。よろしいですか？')) { S = norm({}); save(); closeSheet(); render(); toast('削除しました'); } };
  };
  draw();
}
$('#gear').onclick = openSettings;

/* ---------- 起動 ---------- */
show('input');
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('./service-worker.js').catch(() => {}));
})();
