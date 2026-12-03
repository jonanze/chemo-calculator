import { ALL_REGIMENS } from './presets.js';
import { DRUGS, INTENT, SETTING_INTENT, CURATIVE_TUMOURS } from './counsel-data.js';
import { build, toText, tierPieces, scheduleText, noteName, cap, OFF_BY_DEFAULT } from './counsel.js';
import { copyText, flash } from './clip.js';
import { searchRegimens } from './picker.js';

// The note is the interface: the rail holds the facts, and every sentence and side effect in the
// note is clicked on or off, cycled or edited in place. Nothing is stored.
const $ = (sel) => document.querySelector(sel);
const form = $('#counsel-inputs');
const doc = $('#cn-doc');

for (const [k, v] of Object.entries(INTENT)) $('#cn-intent').add(new Option(v.label, k));
$('#cn-intent').value = 'palliative';

// Drugs anyone can add: one entry per drug, supportive drugs last
const PICK = [...new Map(Object.entries(DRUGS).map(([k, d]) => [d.name, k])).entries()]
  .sort(([a, ka], [b, kb]) => (DRUGS[ka].supportive - DRUGS[kb].supportive) || a.localeCompare(b));
function fillAdd() {
  const add = $('#cn-add');
  add.replaceChildren(new Option('Add drug', ''));
  for (const [name, k] of PICK) if (!drugs.includes(k)) add.add(new Option(`${cap(name)} · ${DRUGS[k].cls}`, k));
}

let drugs = [];
let schedule = '';
let off = new Set(OFF_BY_DEFAULT);
let extra = { common: [], serious: [], rare: [] };
let cycle = {};
let parts = [];
let picked = null;

// The regimen's name, or the drugs themselves once the set no longer matches a listed regimen
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const name = () => (picked && sameSet(drugs, [...new Set(picked.drugs)].filter((k) => DRUGS[k]))
  ? noteName(picked.name)
  : drugs.filter((k) => !DRUGS[k].supportive).map((k) => DRUGS[k].name).join(' + '));
const facts = () => ({
  name: name(), schedule, duration: $('#cn-duration').value.trim(), rt: $('#cn-rt').checked,
  intent: $('#cn-intent').value, dx: $('#cn-dx').value.trim(), benefit: $('#cn-benefit').value.trim(), trd: $('#cn-trd').value,
  interpreter: $('#cn-interpreter').value.trim(), drugs, off, extra, cycle,
});

function renderChips() {
  $('#cn-chips').replaceChildren(...drugs.map((k) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cn-chip';
    b.textContent = `${cap(DRUGS[k].name)} ×`;
    b.setAttribute('aria-label', `Remove ${DRUGS[k].name}`);
    b.addEventListener('click', () => { drugs = drugs.filter((x) => x !== k); render(); });
    return b;
  }));
  fillAdd();
}

const toggle = (id) => { off.has(id) ? off.delete(id) : off.add(id); render(); };

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

// The note reads as prose: each sentence sits inline in its paragraph and is a click away from off.
// A span with a button role, not a button, so sentences flow as one paragraph.
function clickable(cls, text, on, hit) {
  const b = el('span', `${cls}${on ? '' : ' off'}`, text);
  b.setAttribute('role', 'button');
  b.tabIndex = 0;
  b.setAttribute('aria-pressed', String(on));
  b.addEventListener('click', hit);
  b.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); hit(); } });
  return b;
}

// A sentence: click switches it off and back; off ones stay visible, struck through
const sentence = (p) => clickable('cn-part', p.text, p.on, () => toggle(p.id));

// A sentence with several readings: click moves to the next
const cycler = (p) => clickable('cn-part cn-cycle', p.text, p.on, () => {
  const i = p.cycle.findIndex(([v]) => v === p.value);
  cycle[p.id] = p.cycle[(i + 1) % p.cycle.length][0];
  render();
});

// The schedule: edited in place, switched off by its marker
function editable(p) {
  const row = el('span', `cn-edit${p.on ? '' : ' off'}`);
  const mark = el('button', 'cn-mark');
  mark.type = 'button';
  mark.setAttribute('aria-label', 'Include the schedule');
  mark.setAttribute('aria-pressed', String(p.on));
  mark.addEventListener('click', () => toggle(p.id));
  const text = el('span', 'cn-text', p.text);
  text.contentEditable = 'plaintext-only';
  text.spellcheck = false;
  text.addEventListener('input', () => { schedule = text.textContent; parts = build(facts()); words(); });
  text.addEventListener('blur', () => render());
  row.append(mark, p.lead, text, `${p.tail}.`);
  return row;
}

// A tier of side effects: one sentence of the effects that are on; those switched off follow it, struck
// through, and a field at the end takes one more
function tier(p) {
  const out = [];
  const item = (i) => clickable('cn-item', i.text, i.on, () => {
    if (i.own) { extra[p.tier] = extra[p.tier].filter((x) => x !== i.key); render(); return; }
    toggle(i.key);
  });
  for (const x of tierPieces(p)) out.push(typeof x === 'string' ? x : item(x));
  if (!out.length) out.push(el('span', 'cn-lead off', p.lead.replace(/[:,\s]+$/, '.')));
  for (const i of p.items.filter((x) => !x.on)) out.push(' ', item(i));
  const add = el('input', 'cn-add');
  add.type = 'text';
  add.setAttribute('aria-label', `Add to ${p.title.toLowerCase()} side effects`);
  add.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' || !add.value.trim()) return;
    ev.preventDefault();
    extra[p.tier].push(add.value.trim());
    render();
    doc.querySelector(`.cn-add[data-tier="${p.tier}"]`)?.focus();
  });
  add.dataset.tier = p.tier;
  out.push(add);
  return out;
}

const piece = (p) => (p.tier ? tier(p) : p.cycle ? [cycler(p)] : p.edit ? [editable(p)] : [sentence(p)]);

const words = () => {
  const t = toText(parts).trim();
  $('#cn-words').textContent = t ? `${t.split(/\s+/).length} words` : '';
};

function render() {
  renderChips();
  parts = drugs.length || $('#cn-dx').value.trim() ? build(facts()) : [];
  // Paragraphs as the copy has them; sentences in a paragraph are separated by a space
  const paras = new Map();
  for (const p of parts) {
    if (!paras.has(p.para)) paras.set(p.para, el('p', 'cn-para'));
    const box = paras.get(p.para);
    if (box.childNodes.length) box.append(' ');
    box.append(...piece(p));
  }
  doc.replaceChildren(...paras.values());
  words();
}

const NON_CYTOTOXIC = new Set(['GnRH agonist', 'GnRH antagonist', 'Aromatase inhibitor', 'SERM', 'Oestrogen receptor degrader', 'Anti-RANKL antibody', 'Bisphosphonate']);

function pick(r) {
  drugs = [...new Set(r.drugs)].filter((k) => DRUGS[k]);
  schedule = scheduleText(r);
  off = new Set(OFF_BY_DEFAULT);
  if (drugs.length && drugs.every((k) => NON_CYTOTOXIC.has(DRUGS[k].cls))) {
    for (const id of ['trd', 'hbv', 'fever']) off.add(id);
  }
  extra = { common: [], serious: [], rare: [] };
  cycle = {};
  $('#cn-rt').checked = r.setting === 'chemoradiation';
  $('#cn-intent').value = CURATIVE_TUMOURS.some((t) => r.tumour.includes(t)) ? 'curative' : SETTING_INTENT[r.setting] || $('#cn-intent').value;
  picked = r;
  render();
}

// Regimen search: the same list as Schedule, full names with tumour and setting
const box = $('#cn-regimen');
const pop = $('#cn-pop');
const list = $('#cn-list');
let matches = [];
let active = -1;
function openList() {
  matches = searchRegimens(box.value, ALL_REGIMENS);
  active = -1;
  if (!matches.length) return closeList();
  list.replaceChildren(...matches.map((r, i) => {
    const li = document.createElement('li');
    li.id = `cn-rg-${i}`;
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', 'false');
    const span = (cls, text) => Object.assign(document.createElement('span'), { className: cls, textContent: text });
    li.append(span('rn', r.name), span('rs', r.cycleDays ? `q${r.cycleDays}d · ${r.days}` : r.days), span('rm', `${r.tumour} · ${r.setting}`));
    li.addEventListener('mousedown', (ev) => ev.preventDefault());
    li.addEventListener('click', () => choose(r));
    li.addEventListener('mousemove', () => { if (active !== i) setActive(i, false); });
    return li;
  }));
  pop.hidden = false;
  box.setAttribute('aria-expanded', 'true');
}
function closeList() {
  pop.hidden = true;
  matches = [];
  active = -1;
  box.setAttribute('aria-expanded', 'false');
  box.removeAttribute('aria-activedescendant');
}
function setActive(i, scroll = true) {
  list.children[active]?.setAttribute('aria-selected', 'false');
  active = i;
  const li = list.children[i];
  if (!li) return box.removeAttribute('aria-activedescendant');
  li.setAttribute('aria-selected', 'true');
  box.setAttribute('aria-activedescendant', li.id);
  if (scroll) li.scrollIntoView({ block: 'nearest' });
}
function choose(r) {
  box.value = r.name;
  closeList();
  pick(r);
}
box.addEventListener('input', () => { if (box.value.trim().length >= 2) openList(); else closeList(); });
box.addEventListener('keydown', (ev) => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
    if (pop.hidden) openList();
    if (pop.hidden) return;
    ev.preventDefault();
    const n = matches.length;
    setActive(ev.key === 'ArrowDown' ? (active + 1) % n : (active <= 0 ? n - 1 : active - 1));
  } else if (ev.key === 'Enter' && !pop.hidden) {
    ev.preventDefault();
    if (active >= 0) choose(matches[active]); else closeList();
  } else if (ev.key === 'Escape' && !pop.hidden) {
    ev.stopPropagation();
    closeList();
  }
});
box.addEventListener('blur', closeList);
$('#cn-add').addEventListener('change', (ev) => { if (ev.target.value) { drugs.push(ev.target.value); render(); } });
form.addEventListener('input', (ev) => { if (!['cn-regimen', 'cn-add'].includes(ev.target.id)) render(); });
$('#cn-copy').addEventListener('click', async () => { await copyText(toText(parts)); flash($('#cn-copy')); });
$('#cn-clear').addEventListener('click', () => {
  form.reset();
  $('#cn-intent').value = 'palliative';
  drugs = []; schedule = ''; picked = null;
  off = new Set(OFF_BY_DEFAULT); extra = { common: [], serious: [], rare: [] }; cycle = {};
  render();
});

// Opening Counsel with a regimen already picked on Schedule carries it across
document.querySelector('[data-tab="counsel"]').addEventListener('click', () => {
  if (drugs.length) return;
  const r = ALL_REGIMENS.find((x) => x.name === $('#name')?.value);
  if (r) choose(r);
});

document.addEventListener('keydown', (ev) => {
  if ($('#counsel-view').hidden || !(ev.ctrlKey || ev.metaKey) || ev.key !== 'Enter') return;
  if (!parts.length) return;
  ev.preventDefault();
  $('#cn-copy').click();
});

render();
