import { DRUGS, INTENT } from './counsel-data.js';

// Sentence case for anything that stands as an item of its own
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Each tier is one sentence in the note
export const TIERS = [
  ['common', 'Common', 'Common side effects (not exhaustive): '],
  ['serious', 'Serious', 'Serious side effects: '],
  ['rare', 'Rare/significant', 'Rare/significant side effects: '],
];

// A regimen's side effects, tier by tier. An effect several drugs cause is listed once, with every drug behind it,
// in the gravest tier any of them gives it.
export function toxicities(keys) {
  const drugs = keys.map((k) => DRUGS[k]).filter(Boolean);
  const all = new Set(drugs.map((d) => d.name));
  const rows = new Map();
  for (const d of drugs) {
    for (const [tier] of TIERS) {
      for (const t of d[tier]) {
        const row = rows.get(t) || { t, by: [], tiers: new Set() };
        if (!row.by.includes(d.name)) row.by.push(d.name);
        row.tiers.add(tier);
        rows.set(t, row);
      }
    }
  }
  const out = { common: [], serious: [], rare: [] };
  for (const r of rows.values()) {
    const tier = ['serious', 'common', 'rare'].find((x) => r.tiers.has(x));
    // A drug is named only for an effect that is its own
    out[tier].push({ t: r.t, by: r.by, all: all.size < 2 || r.by.length > 1 });
  }
  // Effects the drugs share lead; each drug's own follow, drug by drug
  for (const tier of Object.keys(out)) out[tier].sort((a, b) => (b.all - a.all));
  return out;
}

// IV is the default and goes unsaid; other routes use concise clinical shorthand
const ROUTE = {
  'PO': 'PO', 'SC': 'SC', 'IM': 'IM', 'IM/IV': 'IM/IV', 'IV bolus': 'bolus',
  'IV over 12h': 'over 12h', 'IV CI 7 days': '7-day CI',
};
const route = (r) => (r === 'IV' ? '' : ROUTE[r] || (/^IV CI (\d+)h$/.test(r) ? `${r.match(/\d+/)[0]}h CI` : r));
export const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

// "1-5" -> "D1–5"; "1,8,15" -> "D1/8/15"; "continuous" -> "continuously"
function dayText(d) {
  if (d === 'continuous') return 'continuously';
  if (d === 'daily') return 'daily';
  const parts = String(d).split(',').map((p) => p.trim().replace('-', '–'));
  return `D${parts.join('/')}`;
}
const firstDay = (d) => parseInt(d, 10) || 0;

// The schedule in concise clinical shorthand, without doses (doses stay reference only).
// Drugs given on the same days are named together; a shared route is stated once after the group:
// "Cisplatin and etoposide D1–5, bleomycin IM/IV D1/8/15, q21d"
// "Pertuzumab and trastuzumab SC q21d"
export function scheduleText(reg) {
  if (!reg) return '';
  const byDrug = new Map();
  let gcsf = false;
  for (const [drug, , , r, days] of reg.doses) {
    const d = DRUGS[drug];
    if (!d) continue;
    if (d.cls === 'G-CSF') { gcsf = true; continue; }
    if (d.supportive && d.name !== 'leucovorin') continue;
    const e = byDrug.get(d.name) || { routes: [], days: [] };
    const rt = route(r);
    if (rt && !e.routes.includes(rt)) e.routes.push(rt);
    if (!e.days.includes(String(days))) e.days.push(String(days));
    byDrug.set(d.name, e);
  }
  const groups = new Map();
  for (const [name, e] of byDrug) {
    const key = e.days.join('|');
    const g = groups.get(key) || { first: Math.min(...e.days.map(firstDay)), when: list(e.days.map(dayText)), items: [] };
    g.items.push({ name, route: e.routes.join(' then ') });
    groups.set(key, g);
  }
  const gs = [...groups.values()].sort((a, b) => a.first - b.first);
  if (!gs.length) return '';
  const groupText = (g) => {
    const routes = new Set(g.items.map((x) => x.route));
    if (routes.size === 1) {
      const rt = g.items[0].route;
      return `${list(g.items.map((x) => x.name))}${rt ? ` ${rt}` : ''}`;
    }
    return list(g.items.map((x) => (x.route ? `${x.name} ${x.route}` : x.name)));
  };
  // One drug group on D1 needs no day: "Docetaxel q21d", "Cisplatin weekly"
  const day1 = gs.length === 1 && gs[0].when === 'D1' && reg.cycleDays;
  const weekly = day1 && reg.cycleDays === 7;
  const body = day1 ? groupText(gs[0]) : gs.map((g) => `${groupText(g)} ${g.when}`).join(', ');
  const multiRoute = [...byDrug.values()].some((e) => e.routes.length > 1);
  const every = weekly ? ' weekly' : reg.cycleDays ? `${day1 && !multiRoute ? ' ' : ', '}q${reg.cycleDays}d` : '';
  return cap(`${body}${every}${gcsf ? ', with G-CSF support' : ''}`);
}

// The regimen's name as written in a note: the list's tumour tag dropped
export function noteName(name) {
  const n = name.replace(/\s*\([^()]*\)\s*$/, '').trim();
  return lower(n);
}
// Brand names stay capitalised; generic regimen names ("Carboplatin + paclitaxel") lowercase cleanly
const KEEP_CAP = /^(Phesgo|Abraxane)\b/;
const lower = (n) => (!KEEP_CAP.test(n) && /^[A-Z][a-z]/.test(n) ? n.charAt(0).toLowerCase() + n.slice(1) : n);

const stop = (s) => (/[.!?]$/.test(s) ? s : `${s}.`);
const IO = /PD-1|PD-L1|CTLA-4|LAG-3/;

// Sentences with several possible readings: a click moves to the next; '' says nothing
export const CYCLES = {
  dpyd: [
    ['', 'DPYD genotyping not stated'],
    ['discussed', 'Pre-treatment DPYD genotyping discussed.'],
    ['planned', 'Pre-treatment DPYD genotyping ordered.'],
    ['normal', 'DPYD genotyping: no actionable variant.'],
    ['variant', 'DPYD variant detected; fluoropyrimidine dose adjusted accordingly.'],
  ],
  decision: [
    ['proceed', 'Patient agrees to proceed; informed consent obtained.'],
    ['consider', 'Patient to consider options before deciding.'],
    ['declined', 'Patient declined treatment after discussion.'],
    ['', 'Decision not stated'],
  ],
};
// Sentences the note offers; off is the set of those switched off, so 'alt' starts off
export const OFF_BY_DEFAULT = ['alt'];

// A tier as one concise sentence of the effects switched on. Shared effects lead, followed by
// drug-specific effects separated by semicolons:
// "Common side effects (not exhaustive): nausea and vomiting, fatigue and myelosuppression; diarrhoea and mucositis from 5-FU; cold-induced dysaesthesia from oxaliplatin."
export function tierPieces(t) {
  const on = t.items.filter((i) => i.on);
  if (!on.length) return [];
  const join = (xs) => xs.flatMap((x, n) => (n === 0 ? [x] : [n === xs.length - 1 ? ' and ' : ', ', x]));
  const shared = on.filter((i) => !i.by);
  const byDrug = new Map();
  for (const i of on.filter((x) => x.by)) byDrug.set(i.by, [...(byDrug.get(i.by) || []), i]);
  const groups = [...byDrug].map(([drug, xs]) => [...join(xs), ` from ${drug}`]);
  const out = [t.lead, ...join(shared)];
  groups.forEach((g, n) => {
    if (n > 0 || shared.length) out.push('; ');
    out.push(...g);
  });
  out.push('.');
  return out;
}
const tierText = (t) => tierPieces(t).map((x) => (typeof x === 'string' ? x : x.text)).join('');

// The note as parts the user can switch, cycle or edit, each in a paragraph (para).
// s: the facts from the rail, plus drugs (keys), off (Set of part ids and effect texts),
// extra ({ tier: [text] }), cycle ({ id: value }).
export function build(s) {
  const intent = INTENT[s.intent];
  const tox = toxicities(s.drugs);
  const on = (id) => !s.off.has(id);
  const parts = [];
  let para = 0;
  const line = (id, text) => text && parts.push({ id, text, on: on(id), para });

  // Opening: regimen, intent, schedule and expected benefit
  const named = s.drugs.filter((k) => DRUGS[k] && !DRUGS[k].supportive).map((k) => DRUGS[k].name);
  const what = s.name || 'systemic anticancer therapy';
  const spelt = s.name && named.length && !named.every((n) => s.name.toLowerCase().includes(n.toLowerCase())) ? ` (${list(named)})` : '';
  const rt = s.rt && !/\bRT\b|radiotherapy/i.test(s.name || '') ? ' with concurrent radiotherapy' : '';
  if (s.name || s.dx) line('head', `Counselled regarding ${intent ? `${intent.word} ` : ''}${what}${spelt}${rt}${s.dx ? ` for ${s.dx}` : ''}.`);
  if (intent) line('intent', intent.text);
  if (s.schedule) {
    const tail = `${s.duration ? `, for ${s.duration}` : ''}, subject to tolerance${s.intent === 'palliative' ? ' and response' : ''}`;
    parts.push({ id: 'schedule', edit: true, lead: 'Planned schedule: ', text: lower(s.schedule), tail, on: on('schedule'), para });
  }
  if (s.benefit) line('benefit', stop(`Expected benefit: ${s.benefit}`));

  // Side effects: a paragraph per tier
  for (const [tier, title, lead] of TIERS) {
    const items = [
      ...tox[tier].map((r) => ({ key: r.t, text: r.t, by: r.all ? null : r.by.join(' and '), on: on(r.t) })),
      ...(s.extra?.[tier] || []).map((t) => ({ key: t, text: t, by: null, on: on(t), own: true })),
    ];
    if (items.length) parts.push({ id: `tox-${tier}`, tier, title, lead, items, on: true, para: ++para });
  }
  para++;
  line('trd', s.trd ? `Risk of treatment-related death discussed (~${s.trd}%).` : 'Risk of treatment-related death discussed.');

  // Precautions, screening, logistics and consent
  para++;
  if (s.rt) line('rt', 'Concurrent radiotherapy toxicities to be consented separately by Radiation Oncology.');
  if (s.drugs.some((k) => DRUGS[k]?.fp)) parts.push({ id: 'dpyd', cycle: CYCLES.dpyd, value: s.cycle.dpyd || '', on: true, para });
  line('hbv', 'Pre-treatment hepatitis B screening discussed.');
  line('fertility', 'Fertility impact, contraception and avoidance of pregnancy/breastfeeding discussed.');
  line('fever', 'Neutropenic sepsis precautions, red-flag symptoms for urgent review and dietary advice given.');
  if (s.drugs.some((k) => IO.test(DRUGS[k]?.cls || ''))) line('io', 'Advised that immune-related toxicities may occur during or after treatment, and to inform any treating clinician of immunotherapy exposure.');
  if (intent) line('alt', `Alternatives discussed, including ${intent.alt}.`);
  if (s.interpreter) line('interpreter', `Counselled via ${s.interpreter} interpreter.`);
  line('written', 'Written information provided.');
  line('questions', 'Questions answered; patient verbalised understanding.');
  parts.push({ id: 'decision', cycle: CYCLES.decision, value: s.cycle.decision ?? 'proceed', on: true, para });
  for (const p of parts) if (p.cycle) { p.text = p.cycle.find(([v]) => v === p.value)[1]; p.on = p.value !== ''; }
  return parts;
}

// Plain text of what is switched on, paragraph for paragraph as the note shows it
export function toText(parts) {
  const paras = new Map();
  for (const p of parts) {
    if (!p.on) continue;
    const t = p.tier ? tierText(p) : p.edit ? stop(`${p.lead}${p.text}${p.tail}`) : p.text;
    if (t) paras.set(p.para, [...(paras.get(p.para) || []), t]);
  }
  return [...paras.values()].map((xs) => xs.join(' ')).join('\n\n');
}

// Convenience for tests and samples: the note straight from the facts
export const note = (s) => toText(build({ off: new Set(OFF_BY_DEFAULT), extra: {}, cycle: {}, ...s }));
