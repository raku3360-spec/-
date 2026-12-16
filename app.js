(() => {
'use strict';
const KEY = 'kakeibo.v1';
const DAILY = '日常支出';
const CATS = ['ガジェット', '服・ファッション', '趣味・エンタメ', '生活用品', 'その他'];
const TYPES = [['income', '収入'], ['expense', '支出'], ['wish', '欲しいもの'], ['saving', '我慢貯金'], ['tip', 'Tips']];
const COLORS = ['#4D6B51', '#7C9A7E', '#A9BFA6', '#C9B79C', '#9AA7B0', '#D3C8B8', '#B5675B'];
const TITLES = { input: '入力', book: '家計簿', wish: 'ほしい物リスト', tips: 'Tips' };

/* ---------- データ ---------- */
let S = load();
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && Array.isArray(d.tx)) return norm(d); } catch (e) {}
  return norm({});
}
function norm(d) {
  return { tx: d.tx || [], wishes: d.wishes || [], tips: d.tips || [], opt: Object.assign({ incSave: false, wishMonth: '' }, d.opt) };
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
let tt;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 1800); }

/* ---------- 集計（所持金の計算基準はここだけ） ---------- */
// 所持金 = 収入合計 − 支出合計（＋ 設定で「我慢貯金を含める」がONの場合は我慢貯金も加算）
const total = type => sum(S.tx.filter(t => t.type === type), t => t.amount);
const balance = () => total('income') - total('expense') + (S.opt.incSave ? total('saving') : 0);

/* ---------- ナビゲーション ---------- */
let page = 'input';
function show(n) {
  page = n;
  document.querySelectorAll('.page').forEach(e => e.classList.toggle('on', e.id === 'p-' + n));
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.p === n));
  $('#title').textContent = TITLES[n];
  scrollTo(0, 0);
  render();
}
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => show(b.dataset.p));
function render() { ({ input: rInput, book: rBook, wish: rWish, tips: rTips })[page](); }

/* ---------- 1. 入力 ---------- */
let type = 'expense';
function rInput() {
  const todo = S.wishes.filter(w => w.status === 'todo');
  const wsel = () => `<label>ほしい物リストから選択</label><select id="f-wish"><option value="">${type === 'expense' ? '選択しない（日常支出）' : '選択しない'}</option>${todo.map(w => `<option value="${w.id}">${esc(w.title)}（${yen(w.amount)}）</option>`).join('')}</select>`;
  const title = `<label>タイトル</label><input id="f-title" maxlength="60" placeholder="例：${{ income: '給料', expense: 'ランチ', wish: 'ワイヤレスイヤホン', saving: 'コンビニをやめた' }[type]}">`;
  const amount = `<label>金額（円）</label><input id="f-amount" type="number" inputmode="numeric" min="1" placeholder="0">`;
  const date = `<label>日付</label><input id="f-date" type="date" value="${today()}">`;
  let f = '';
  if (type === 'income') f = title + amount + date;
  if (type === 'expense' || type === 'saving') f = wsel() + title + amount + date;
  if (type === 'wish') f = title + amount + `<label>購入したい月</label><input id="f-month" type="month" value="${addMonth(ym(today()), 1)}"><label>カテゴリ</label><select id="f-cat">${CATS.map(c => `<option>${c}</option>`).join('')}</select>`;
  if (type === 'tip') f = `<label>メモ</label><textarea id="f-text" maxlength="500" placeholder="お金の使い方や節約の工夫など"></textarea>`;
  $('#p-input').innerHTML = `<div class="chips" role="tablist">${TYPES.map(([k, l]) => `<button class="chip${k === type ? ' on' : ''}" data-t="${k}">${l}</button>`).join('')}</div>${f}<button class="btn" id="f-save">${type === 'tip' ? 'Tipsを保存' : '記録する'}</button>`;
  document.querySelectorAll('.chip').forEach(c => c.onclick = () => { type = c.dataset.t; rInput(); });
  $('#f-save').onclick = submit;
  const ws = $('#f-wish');
  if (ws) ws.onchange = () => { const w = S.wishes.find(x => x.id === ws.value); if (w) { $('#f-title').value = w.title; $('#f-amount').value = w.amount; } };
}
function submit() {
  const v = id => { const e = $(id); return e ? e.value.trim() : ''; };
  if (type === 'tip') {
    if (!v('#f-text')) return toast('メモを入力してください');
    S.tips.unshift({ id: uid(), text: v('#f-text'), date: today() });
    save(); toast('Tipsを保存しました'); return rInput();
  }
  const title = v('#f-title'), amount = Math.round(Number(v('#f-amount')));
  if (!title) return toast('タイトルを入力してください');
  if (!(amount > 0)) return toast('金額を入力してください');
  if (type === 'wish') {
    S.wishes.push({ id: uid(), title, amount, month: v('#f-month') || ym(today()), category: v('#f-cat'), status: 'todo' });
    save(); toast('ほしい物に追加しました'); return rInput();
  }
  const date = v('#f-date') || today();
  const w = S.wishes.find(x => x.id === v('#f-wish'));
  const tx = { id: uid(), type, title, amount, date };
  if (type === 'expense') tx.category = w ? w.category : DAILY;
  if (w) { tx.wishId = w.id; w.status = type === 'expense' ? 'bought' : 'resisted'; }
  S.tx.push(tx);
  save(); toast({ income: '収入を記録しました', expense: '支出を記録しました', saving: '我慢、えらい！' }[type]); rInput();
}

/* ---------- 2. 家計簿 ---------- */
let cm = ym(today()), mode = 'bar';
function rBook() {
  const sorted = [...S.tx].sort((a, b) => (b.date + b.id).localeCompare(a.date + a.id));
  $('#p-book').innerHTML = `
  <div class="card"><div class="label">現在の所持金</div><div class="big">${yen(balance())}</div>
    <div class="label">収入 ${yen(total('income'))} − 支出 ${yen(total('expense'))}${S.opt.incSave ? ' ＋ 我慢貯金' : ''}</div></div>
  <div class="card"><div class="label">我慢貯金の累計</div><div class="big inc">${yen(total('saving'))}</div></div>
  <div class="card">
    <div class="nav"><button id="pm" aria-label="前の月">‹</button><strong>${cm.slice(0, 4)}年${+cm.slice(5)}月</strong><button id="nm" aria-label="次の月">›</button></div>
    <div class="chart" id="chart" role="button" tabindex="0" aria-label="グラフを切り替え">${mode === 'bar' ? bars() : pie()}</div>
    <div class="hint">グラフをタップで${mode === 'bar' ? 'カテゴリ別' : '月の収支'}に切り替え</div></div>
  <h2>履歴</h2>
  <div class="card">${sorted.length ? sorted.map(t => `<div class="item"><div><div class="t">${esc(t.title)}</div><div class="s">${t.date}${t.category ? '・' + esc(t.category) : ''}${t.type === 'saving' ? '・我慢貯金' : ''}</div></div>
    <div style="text-align:right"><div class="amt ${t.type === 'income' ? 'inc' : t.type === 'saving' ? 'sav' : ''}">${t.type === 'expense' ? '−' : '＋'}${yen(t.amount)}</div><button class="sm del" data-d="${t.id}" style="margin-top:4px">削除</button></div></div>`).join('') : '<div class="empty">まだ記録がありません。<br>「入力」から追加できます。</div>'}</div>
  <h2>設定・バックアップ</h2>
  <div class="card">
    <div class="row"><span>我慢貯金を所持金に含める</span><input type="checkbox" id="o-inc" ${S.opt.incSave ? 'checked' : ''} style="width:auto;transform:scale(1.3)"></div>
    <button class="btn ghost" id="exp">JSONを書き出す</button>
    <button class="btn ghost" id="imp">JSONを読み込む</button>
    <input type="file" id="file" accept="application/json,.json" hidden>
    <button class="btn ghost" id="rst" style="color:var(--warn)">すべてのデータを削除</button></div>`;
  $('#pm').onclick = () => { cm = addMonth(cm, -1); rBook(); };
  $('#nm').onclick = () => { cm = addMonth(cm, 1); rBook(); };
  const flip = () => { mode = mode === 'bar' ? 'pie' : 'bar'; rBook(); };
  $('#chart').onclick = flip;
  $('#chart').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } };
  document.querySelectorAll('[data-d]').forEach(b => b.onclick = () => delTx(b.dataset.d));
  $('#o-inc').onchange = e => { S.opt.incSave = e.target.checked; save(); rBook(); };
  $('#exp').onclick = exportJSON;
  $('#imp').onclick = () => $('#file').click();
  $('#file').onchange = importJSON;
  $('#rst').onclick = () => { if (confirm('すべてのデータを削除します。元に戻せません。よろしいですか？')) { S = norm({}); save(); rBook(); toast('削除しました'); } };
}
function delTx(id) {
  const t = S.tx.find(x => x.id === id);
  if (!t || !confirm(`「${t.title}」を削除しますか？`)) return;
  S.tx = S.tx.filter(x => x.id !== id);
  const w = t.wishId && S.wishes.find(x => x.id === t.wishId);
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
      S = norm(d); save(); rBook(); toast('読み込みました');
    } catch (x) { toast('このファイルは読み込めません'); }
  };
  r.readAsText(f); e.target.value = '';
}

/* ---------- 3. ほしい物リスト ---------- */
function setWish(id, status) {
  const w = S.wishes.find(x => x.id === id); if (!w) return;
  S.tx = S.tx.filter(t => t.wishId !== id);
  w.status = status;
  if (status !== 'todo') S.tx.push({ id: uid(), type: status === 'bought' ? 'expense' : 'saving', title: w.title, amount: w.amount, date: today(), category: status === 'bought' ? w.category : undefined, wishId: id });
  save(); rWish();
}
function rWish() {
  const target = S.opt.wishMonth || ym(today());
  const todo = S.wishes.filter(w => w.status === 'todo').sort((a, b) => a.month.localeCompare(b.month));
  const inRange = todo.filter(w => w.month <= target), later = todo.filter(w => w.month > target);
  const done = S.wishes.filter(w => w.status !== 'todo');
  const item = w => `<div class="item"><div><div class="t">${esc(w.title)}</div><div class="s">${esc(w.category)}・${w.month.replace('-', '年')}月${w.status === 'bought' ? '・購入済み' : w.status === 'resisted' ? '・我慢達成' : ''}</div>
    <div class="acts">${w.status === 'todo' ? `<button class="sm" data-s="bought" data-i="${w.id}">購入した</button><button class="sm" data-s="resisted" data-i="${w.id}">我慢した</button>` : `<button class="sm" data-s="todo" data-i="${w.id}">未購入に戻す</button>`}<button class="sm del" data-x="${w.id}">削除</button></div></div>
    <div class="amt">${yen(w.amount)}</div></div>`;
  const list = (h, a, cls) => a.length ? `<h2>${h}</h2><div class="card ${cls || ''}">${a.map(item).join('')}</div>` : '';
  $('#p-wish').innerHTML = `
  <div class="card"><label style="margin-top:0">この月までに買いたい</label><input type="month" id="w-m" value="${target}">
    <div class="label" style="margin-top:14px">購入に必要な合計（${inRange.length}件）</div><div class="big">${yen(sum(inRange, w => w.amount))}</div></div>
  ${inRange.length ? '' : '<div class="empty">この月までの未購入アイテムはありません。<br>「入力」から追加できます。</div>'}
  ${list('対象のアイテム', inRange)}${list('これ以降の予定', later, 'dim')}${list('完了', done, 'dim')}`;
  $('#w-m').onchange = e => { S.opt.wishMonth = e.target.value; save(); rWish(); };
  document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => setWish(b.dataset.i, b.dataset.s));
  document.querySelectorAll('[data-x]').forEach(b => b.onclick = () => {
    const w = S.wishes.find(x => x.id === b.dataset.x);
    if (!confirm(`「${w.title}」を削除しますか？（家計簿の履歴は残ります）`)) return;
    S.tx.forEach(t => { if (t.wishId === w.id) delete t.wishId; });
    S.wishes = S.wishes.filter(x => x.id !== w.id); save(); rWish();
  });
}

/* ---------- 4. Tips ---------- */
function rTips() {
  $('#p-tips').innerHTML = S.tips.length ? S.tips.map(t => `<div class="card"><div class="tip">${esc(t.text)}</div><div class="row" style="margin-top:10px"><span class="label">${t.date}</span><button class="sm del" data-t="${t.id}">削除</button></div></div>`).join('') : '<div class="empty">Tipsはまだありません。<br>「入力」からメモを追加できます。</div>';
  document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { if (confirm('このTipsを削除しますか？')) { S.tips = S.tips.filter(x => x.id !== b.dataset.t); save(); rTips(); } });
}

/* ---------- 起動 ---------- */
show('input');
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('./service-worker.js').catch(() => {}));
})();
