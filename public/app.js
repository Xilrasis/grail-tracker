let data, tab = null, filter = 'all', query = '', selected = null;
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

async function load() {
  data = await (await fetch('/api/grail')).json();
  $('title').textContent = `${data.league} — Grail`;
  const pct = data.total ? (data.owned / data.total) * 100 : 0;
  $('bar').style.width = pct + '%';
  $('count').textContent = `${data.owned} / ${data.total} uniques found (${pct.toFixed(1)}%)`;
  if (!tab || !data.classes.find((c) => c.name === tab)) tab = data.classes[0]?.name;
  renderTabs(); renderGrid(); renderFoot();
}
function renderTabs() {
  const nav = $('tabs'); nav.replaceChildren();
  for (const c of data.classes) {
    const own = c.items.filter((i) => i.copies.length).length;
    const b = el('button', c.name === tab ? 'on' : '', c.name);
    b.append(el('small', '', `${own}/${c.items.length}`));
    b.onclick = () => { tab = c.name; selected = null; renderTabs(); renderGrid(); };
    nav.append(b);
  }
}
function renderGrid() {
  const grid = $('grid'); grid.replaceChildren(); $('detail').hidden = !selected;
  const q = query.toLowerCase();
  const cls = q ? data.classes.flatMap((c) => c.items) : (data.classes.find((c) => c.name === tab)?.items ?? []);
  for (const it of cls) {
    const has = it.copies.length > 0;
    if (filter === 'owned' && !has) continue;
    if (filter === 'missing' && has) continue;
    if (q && !it.name.toLowerCase().includes(q)) continue;
    const t = el('div', 'tile' + (has ? '' : ' missing') + (selected === it.name ? ' sel' : ''));
    if (it.icon) { const i = el('img'); i.src = it.icon; i.alt = ''; i.loading = 'lazy'; t.append(i); } else t.append(el('div', 'ph', '?'));
    t.append(el('div', 'nm', it.name));
    if (it.copies.length > 1) t.append(el('div', 'n', '×' + it.copies.length));
    t.onclick = () => { selected = it.name; renderGrid(); showDetail(it); };
    grid.append(t);
  }
  if (selected) { const it = data.classes.flatMap((c) => c.items).find((i) => i.name === selected); if (it) showDetail(it); }
}
function showDetail(it) {
  const d = $('detail'); d.hidden = false; d.replaceChildren();
  d.append(el('h2', '', it.name), el('div', 'base', it.baseType ?? ''));
  if (!it.copies.length) { d.append(el('div', '', 'Not found yet.')); return; }
  const ul = el('ul');
  for (const c of it.copies) {
    const li = el('li'); li.append(el('div', 'who', c.account));
    li.append(el('div', 'where', c.type === 'character' ? `Character ${c.source}${c.slot ? ' · ' + c.slot : ''}` : `Stash tab “${c.source}”`));
    ul.append(li);
  }
  d.append(ul);
}
function renderFoot() {
  const f = $('foot'); f.replaceChildren();
  f.append(`Catalog: ${data.catalog.source}${data.catalog.generated ? ' (' + data.catalog.generated + ')' : ''}. Players: `);
  for (const a of data.accounts) {
    const s = el('span', a.last_error ? 'err' : '', `${a.name} (${a.last_sync ? new Date(a.last_sync).toLocaleTimeString() : 'never synced'}${a.last_error ? ' — ' + a.last_error : ''}) `);
    f.append(s);
  }
  if (data.unknown.length) f.append(el('div', '', `Found in game but not in catalog (add via include override if valid): ${data.unknown.join(', ')}`));
}
$('q').oninput = (e) => { query = e.target.value; renderGrid(); };
$('filter').onclick = (e) => { const f = e.target.dataset.f; if (!f) return; filter = f; for (const b of $('filter').children) b.classList.toggle('on', b.dataset.f === f); renderGrid(); };
load(); setInterval(load, 60000);
