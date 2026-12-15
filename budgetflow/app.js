'use strict';
const KEY = 'budgetflow.v1';
const CATS = {Living:['Groceries','Dining & Food','Utilities','Rent / Housing','Transportation'],'Health & Personal':['Health','Personal Care'],Lifestyle:['Entertainment','Shopping','Travel','Education','Subscriptions'],Other:['Savings / Transfer','Other']};
const INCOME = ['Salary','Freelance','Gift','Other income'];
const ICONS = ['','💵','🏦','💳','📱','🏛️','💰','🪙','🌐'];
const COLORS = ['#ef4444','#f97316','#f59e0b','#84cc16','#22c55e','#10b981','#14b8a6','#06b6d4','#0ea5e9','#6366f1','#8b5cf6','#a855f7','#ec4899','#64748b'];
const PAL = ['#f43f5e','#f59e0b','#6366f1','#10b981','#0ea5e9','#a855f7','#ec4899','#14b8a6','#84cc16','#64748b'];
const $ = s => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 9);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => (n < 0 ? '-' : '') + '₱' + Math.abs(n).toLocaleString('en-PH', {minimumFractionDigits:2, maximumFractionDigits:2});
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; };
const monthName = ym => new Date(+ym.slice(0,4), +ym.slice(5,7)-1, 1).toLocaleDateString('en-US', {month:'long', year:'numeric'});
const shiftMonth = (ym, n) => { const d = new Date(+ym.slice(0,4), +ym.slice(5,7)-1+n, 1); return `${d.getFullYear()}-${pad(d.getMonth()+1)}`; };

let S = {accounts:[], budgets:[], tx:[]};
try { S = JSON.parse(localStorage.getItem(KEY)) || S; } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

let ym = today().slice(0, 7), type = 'expense', filter = 'all', editId = null;
let aIcon = '💵', aColor = COLORS[0], bSel = new Set();

const inMonth = m => S.tx.filter(t => t.date.startsWith(m));
const sum = (arr, ty) => arr.filter(t => t.type === ty).reduce((a, t) => a + t.amount, 0);
const accBal = a => S.accounts.find(x => x.id === a.id) && S.accounts.length
  ? a.start + S.tx.reduce((s, t) => s + (t.type === 'income' && t.acc === a.id ? t.amount : t.type === 'expense' && t.acc === a.id ? -t.amount : t.type === 'transfer' ? (t.to === a.id ? t.amount : 0) - (t.acc === a.id ? t.amount : 0) : 0), 0) : 0;
const accById = id => S.accounts.find(a => a.id === id);

function render() {
  $('#today').textContent = new Date().toLocaleDateString('en-US', {weekday:'long', month:'long', day:'numeric', year:'numeric'});
  const m = inMonth(ym), inc = sum(m, 'income'), exp = sum(m, 'expense');
  const bal = S.accounts.reduce((s, a) => s + accBal(a), 0);
  $('#monthLabel').textContent = monthName(ym);
  $('#histMonth').textContent = $('#statMonth').textContent = monthName(ym);
  $('#stats').innerHTML = `<div class="stat"><small>CURRENT BALANCE</small><b>${fmt(bal)}</b><small>All accounts</small></div>
    <div class="stat inc"><small>INCOME THIS MONTH</small><b>${fmt(inc)}</b></div>
    <div class="stat exp"><small>EXPENSES THIS MONTH</small><b>${fmt(exp)}</b></div>`;
  $('#accCount').textContent = S.accounts.length + ' account' + (S.accounts.length === 1 ? '' : 's');
  $('#accounts').innerHTML = S.accounts.map(a => `<div class="acc" style="border-color:${a.color}"><button class="x" data-del-acc="${a.id}" title="Delete account" aria-label="Delete ${esc(a.name)}">×</button>${esc(a.icon)} ${esc(a.name)}<b>${fmt(accBal(a))}</b></div>`).join('')
    + `<button class="add-tile" id="addAcc">+<br>Add account</button>`;
  renderBudgets(); renderSelects(); renderList(); renderStats();
}

function renderBudgets() {
  const m = inMonth(ym).filter(t => t.type === 'expense');
  $('#budCount').textContent = S.budgets.length + ' budget' + (S.budgets.length === 1 ? '' : 's');
  if (!S.budgets.length) { $('#budgets').innerHTML = '<div class="empty">No budgets yet. Add one to track spending limits.</div>'; return; }
  const rows = S.budgets.map(b => {
    const spent = m.filter(t => b.cats.includes(t.cat)).reduce((s, t) => s + t.amount, 0), pct = b.limit ? Math.min(100, spent / b.limit * 100) : 0;
    return {b, spent, html: `<div class="bud"><div class="row between"><b>${esc(b.name)}</b><span><small>${fmt(spent)} / ${fmt(b.limit)}</small> <button class="x" data-del-bud="${b.id}" aria-label="Delete budget ${esc(b.name)}">×</button></span></div><div class="bar ${spent > b.limit ? 'over' : ''}"><i style="width:${pct}%"></i></div><small>${esc(b.cats.join(', '))} · ${spent > b.limit ? 'Over by ' + fmt(spent - b.limit) : fmt(b.limit - spent) + ' left'}</small></div>`};
  });
  const tb = S.budgets.reduce((s, b) => s + b.limit, 0), ts = rows.reduce((s, r) => s + r.spent, 0);
  $('#budgets').innerHTML = `<small>Total budgeted <b>${fmt(tb)}</b> · Spent <b>${fmt(ts)}</b> · Remaining <b>${fmt(tb - ts)}</b></small>` + rows.map(r => r.html).join('');
}

const opts = (arr, ph) => (ph ? `<option value="">${ph}</option>` : '') + arr.map(o => `<option value="${esc(o.v ?? o)}">${esc(o.l ?? o)}</option>`).join('');
function renderSelects() {
  const accs = S.accounts.map(a => ({v: a.id, l: `${a.icon} ${a.name}`.trim()}));
  const keep = (el, html) => { const v = el.value; el.innerHTML = html; if ([...el.options].some(o => o.value === v)) el.value = v; };
  keep($('#fAcc'), opts(accs, 'Choose an account')); keep($('#fTo'), opts(accs, 'Choose an account'));
  keep($('#fltAcc'), opts(accs, 'All accounts'));
  const all = Object.values(CATS).flat().concat(INCOME);
  keep($('#fltCat'), opts([...new Set(all)], 'All categories'));
  const cats = type === 'income' ? INCOME : Object.values(CATS).flat();
  keep($('#fCat'), opts(cats, 'Choose a category'));
}

function renderList() {
  const q = $('#q').value.trim().toLowerCase(), fa = $('#fltAcc').value, fc = $('#fltCat').value;
  const rows = inMonth(ym).filter(t => (filter === 'all' || t.type === filter) && (!fa || t.acc === fa || t.to === fa) && (!fc || t.cat === fc) && (!q || t.name.toLowerCase().includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date));
  $('#list').innerHTML = rows.length ? rows.map(t => {
    const a = accById(t.acc), to = accById(t.to), sign = t.type === 'income' ? '+' : t.type === 'expense' ? '-' : '';
    const sub = t.type === 'transfer' ? `${esc(a?.name)} → ${esc(to?.name)}` : `${esc(t.cat)} · ${esc(a?.name)}`;
    return `<div class="tx"><span class="ico">${esc(a?.icon || '•')}</span><div class="meta"><b>${esc(t.name || 'Transfer')}</b><small>${sub} · ${t.date}</small></div><span class="amt ${t.type[0]}">${sign}${fmt(t.amount)}</span><button class="x" data-edit="${t.id}" aria-label="Edit">✎</button><button class="x" data-del="${t.id}" aria-label="Delete">🗑</button></div>`;
  }).join('') : '<div class="empty">No transactions found for this month.</div>';
}

function renderStats() {
  const m = inMonth(ym), exp = m.filter(t => t.type === 'expense'), total = sum(m, 'expense');
  const by = {}; exp.forEach(t => by[t.cat] = (by[t.cat] || 0) + t.amount);
  const cats = Object.entries(by).sort((a, b) => b[1] - a[1]);
  $('#expTotal').textContent = fmt(total);
  if (!cats.length) { $('#donut').innerHTML = '<div class="empty">No expenses this month.</div>'; $('#top').innerHTML = '<div class="empty">Nothing to rank yet.</div>'; }
  else {
    const r = 40, C = 2 * Math.PI * r; let off = 0;
    const seg = cats.map(([, v], i) => { const len = v / total * C, s = `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${PAL[i % PAL.length]}" stroke-width="18" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 60 60)"/>`; off += len; return s; }).join('');
    $('#donut').innerHTML = `<svg viewBox="0 0 120 120" width="170" style="display:block;margin:auto" role="img" aria-label="Expenses by category">${seg}<text x="60" y="57" text-anchor="middle">Total</text><text x="60" y="70" text-anchor="middle" style="font-size:11px;font-weight:700;fill:var(--ink)">${fmt(total)}</text></svg>`
      + cats.map(([c, v], i) => `<div class="legend"><span><i style="background:${PAL[i % PAL.length]}"></i>${esc(c)}</span><b>${fmt(v)}</b></div>`).join('');
    $('#top').innerHTML = cats.slice(0, 5).map(([c, v], i) => `<div class="legend"><span>${i + 1}. ${esc(c)}</span><b>${fmt(v)} <small>${Math.round(v / total * 100)}%</small></b></div><div class="bar"><i style="width:${v / total * 100}%;background:var(--red)"></i></div>`).join('');
  }
  const ms = [...Array(6)].map((_, i) => shiftMonth(ym, i - 5)), data = ms.map(k => ({k, i: sum(inMonth(k), 'income'), e: sum(inMonth(k), 'expense')}));
  const mx = Math.max(1, ...data.flatMap(d => [d.i, d.e]));
  $('#bars').innerHTML = `<svg viewBox="0 0 300 130" width="100%" role="img" aria-label="Income vs expenses, last 6 months">` + data.map((d, n) => {
    const x = 15 + n * 47, hi = d.i / mx * 90, he = d.e / mx * 90;
    return `<rect x="${x}" y="${100 - hi}" width="16" height="${hi}" rx="3" fill="#10b981"><title>${d.k} income ${fmt(d.i)}</title></rect><rect x="${x + 18}" y="${100 - he}" width="16" height="${he}" rx="3" fill="#f43f5e"><title>${d.k} expenses ${fmt(d.e)}</title></rect><text x="${x + 17}" y="116" text-anchor="middle">${new Date(+d.k.slice(0, 4), +d.k.slice(5) - 1).toLocaleDateString('en-US', {month: 'short'})}</text>`;
  }).join('') + `</svg><div class="legend" style="justify-content:center;gap:16px"><span><i style="background:#10b981"></i>Income</span><span><i style="background:#f43f5e"></i>Expenses</span></div>`;
  const inc = sum(m, 'income'), net = inc - total;
  $('#net').innerHTML = `<b style="font-size:24px;color:${net < 0 ? 'var(--red)' : 'var(--green)'}">${fmt(net)}</b><small>Income minus expenses this month</small><small>${fmt(inc)} − ${fmt(total)} = ${fmt(net)}</small>`;
}

/* Transaction form */
function setType(t) {
  type = t;
  document.querySelectorAll('#types button').forEach(b => b.className = b.dataset.type === t ? 'on' + (t === 'expense' ? ' exp' : '') : '');
  const tr = t === 'transfer';
  $('#rowTo').hidden = !tr; $('#rowCat').hidden = tr;
  $('#lblAcc').textContent = tr ? 'From account' : 'Account';
  $('#lblName').textContent = tr ? 'Description (optional)' : 'Transaction name';
  renderSelects();
}
function resetForm() {
  editId = null; ['#fName', '#fAmount', '#fNotes'].forEach(s => $(s).value = '');
  $('#fDate').value = today(); $('#fAcc').value = $('#fTo').value = $('#fCat').value = '';
  $('#count').textContent = '0 / 250'; $('#err').textContent = '';
  $('#formTitle').textContent = 'Add transaction'; $('#save').textContent = 'Add transaction'; setType('expense');
}
function saveTx() {
  const t = {id: editId || uid(), date: $('#fDate').value, name: $('#fName').value.trim(), amount: parseFloat($('#fAmount').value), type, acc: $('#fAcc').value, to: type === 'transfer' ? $('#fTo').value : '', cat: type === 'transfer' ? '' : $('#fCat').value, notes: $('#fNotes').value.trim()};
  const e = !t.date ? 'Pick a date.' : (type !== 'transfer' && !t.name) ? 'Enter a transaction name.' : !(t.amount > 0) ? 'Enter an amount greater than 0.' : !t.acc ? 'Choose an account.' : (type === 'transfer' && (!t.to || t.to === t.acc)) ? 'Choose two different accounts.' : (type !== 'transfer' && !t.cat) ? 'Choose a category.' : '';
  if (e) { $('#err').textContent = e; return; }
  if (editId) S.tx = S.tx.map(x => x.id === editId ? t : x); else S.tx.push(t);
  ym = t.date.slice(0, 7); save(); resetForm(); render();
}
function editTx(id) {
  const t = S.tx.find(x => x.id === id); if (!t) return;
  editId = id; setType(t.type);
  $('#fDate').value = t.date; $('#fName').value = t.name; $('#fAmount').value = t.amount; $('#fAcc').value = t.acc; $('#fTo').value = t.to; $('#fCat').value = t.cat; $('#fNotes').value = t.notes || '';
  $('#count').textContent = `${$('#fNotes').value.length} / 250`;
  $('#formTitle').textContent = 'Edit transaction'; $('#save').textContent = 'Save changes';
  $('#formCard').scrollIntoView({behavior: 'smooth'});
}

/* Downloads */
function download(name, text, mime) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type: mime})); a.download = name; a.click(); URL.revokeObjectURL(a.href); }
const csv = v => `"${String(v ?? '').replace(/"/g, '""')}"`;

/* Dialogs */
function pickRow(el, items, cur, draw, on) {
  el.innerHTML = items.map(v => `<button type="button" data-v="${v}" class="${v === cur ? 'on' : ''}" style="${draw(v)}">${draw === null ? '' : ''}${items === ICONS ? (v || 'None') : ''}</button>`).join('');
  el.onclick = e => { const b = e.target.closest('button'); if (!b) return; on(b.dataset.v); pickRow(el, items, b.dataset.v, draw, on); };
}
function openAccount() {
  $('#aName').value = ''; $('#aBal').value = 0; aIcon = '💵'; aColor = COLORS[0]; $('#aCustom').value = aColor;
  pickRow($('#aIcons'), ICONS, aIcon, () => '', v => aIcon = v);
  pickRow($('#aColors'), COLORS, aColor, v => `background:${v}`, v => { aColor = v; $('#aCustom').value = v; });
  $('#accDlg').showModal();
}
function openBudget() {
  bSel = new Set(); $('#bName').value = ''; $('#bLimit').value = '';
  $('#bCats').innerHTML = Object.entries(CATS).map(([g, l]) => `<b>${g}</b>` + l.map(c => `<label><input type="checkbox" value="${esc(c)}"> ${esc(c)}</label>`).join('')).join('');
  $('#budDlg').showModal();
}

/* Events */
document.addEventListener('click', e => {
  const t = e.target, d = k => t.closest(`[${k}]`)?.getAttribute(k);
  if (t.closest('#addAcc')) openAccount();
  else if (d('data-del-acc')) { const id = d('data-del-acc'); if (confirm('Delete this account and all its transactions?')) { S.accounts = S.accounts.filter(a => a.id !== id); S.tx = S.tx.filter(x => x.acc !== id && x.to !== id); save(); render(); } }
  else if (d('data-del-bud')) { S.budgets = S.budgets.filter(b => b.id !== d('data-del-bud')); save(); render(); }
  else if (d('data-del')) { if (confirm('Delete this transaction?')) { S.tx = S.tx.filter(x => x.id !== d('data-del')); save(); render(); } }
  else if (d('data-edit')) editTx(d('data-edit'));
  else if (d('data-f')) { filter = d('data-f'); document.querySelectorAll('#tabs button').forEach(b => b.className = b.dataset.f === filter ? 'on dark' : ''); renderList(); }
});
$('#types').onclick = e => { const b = e.target.closest('button'); if (b) setType(b.dataset.type); };
$('#save').onclick = saveTx; $('#clear').onclick = resetForm;
$('#fNotes').oninput = e => $('#count').textContent = `${e.target.value.length} / 250`;
$('#prev').onclick = () => { ym = shiftMonth(ym, -1); render(); }; $('#next').onclick = () => { ym = shiftMonth(ym, 1); render(); };
['#q', '#fltAcc', '#fltCat'].forEach(s => $(s).addEventListener('input', renderList));
$('#addBudget').onclick = openBudget;
$('#aCustom').oninput = e => { aColor = e.target.value; document.querySelectorAll('#aColors button').forEach(b => b.classList.remove('on')); };
$('#accDlg').addEventListener('close', () => {
  if ($('#accDlg').returnValue !== 'ok') return;
  S.accounts.push({id: uid(), name: $('#aName').value.trim(), start: parseFloat($('#aBal').value) || 0, icon: aIcon, color: aColor}); save(); render();
});
$('#budDlg').addEventListener('close', () => {
  if ($('#budDlg').returnValue !== 'ok') return;
  const cats = [...document.querySelectorAll('#bCats input:checked')].map(i => i.value);
  if (!cats.length) { alert('Pick at least one category.'); return; }
  S.budgets.push({id: uid(), name: $('#bName').value.trim(), limit: parseFloat($('#bLimit').value) || 0, cats}); save(); render();
});
$('#statement').onclick = () => {
  const rows = inMonth(ym).sort((a, b) => a.date.localeCompare(b.date)).map(t => [t.date, t.type, t.name, t.cat, accById(t.acc)?.name, accById(t.to)?.name || '', t.amount, t.notes].map(csv).join(','));
  download(`statement-${ym}.csv`, ['Date,Type,Name,Category,Account,To account,Amount,Notes', ...rows].join('\n'), 'text/csv');
};
$('#backup').onclick = () => download(`budgetflow-backup-${today()}.json`, JSON.stringify(S, null, 2), 'application/json');

resetForm(); render();
