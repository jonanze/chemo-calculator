import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_REGIMENS } from '../js/presets.js';
import { DRUGS, SETTING_INTENT, CURATIVE_TUMOURS } from '../js/counsel-data.js';
import { build, toText, note, scheduleText, noteName, toxicities, OFF_BY_DEFAULT } from '../js/counsel.js';

const reg = (name) => ALL_REGIMENS.find((r) => r.name === name);

test('scheduleText produces concise clinical shorthand across regimen types', () => {
  assert.equal(scheduleText(reg('Phesgo')), 'Pertuzumab and trastuzumab SC q21d');
  assert.equal(scheduleText(reg('Monthly OFS')), 'Goserelin SC q28d');
  assert.equal(scheduleText(reg('Goserelin 10.8 mg (3-monthly)')), 'Goserelin SC q84d');
  assert.equal(scheduleText(reg('CAPOX (adjuvant)')), 'Oxaliplatin D1, capecitabine PO D1–14, q21d');
  assert.equal(scheduleText(reg('mFOLFOX6')), 'Oxaliplatin, leucovorin bolus and 5-FU bolus then 46h CI, q14d');
  assert.equal(scheduleText(reg('Cisplatin weekly + RT (cervix)')), 'Cisplatin weekly');
  assert.equal(scheduleText(reg('Imatinib (GIST adjuvant)')), 'Imatinib PO daily');
});

test('overlapping toxicities deduplicate across combination regimens', () => {
  // Phesgo: pertuzumab + trastuzumab share LVEF and HSR cleanly without duplicates
  const phesgo = toxicities(['pertuzumab', 'trastuzumab']);
  assert.deepEqual(phesgo.serious.map((x) => x.t), ['reduced LVEF / heart failure']);
  assert.equal(phesgo.common.filter((x) => x.t.includes('hypersensitivity')).length, 1);
  assert.equal(phesgo.rare.filter((x) => x.t.includes('hypersensitivity')).length, 0);

  // Ipi/nivo: single shared immune-related organ toxicity entry
  const ipiNivo = toxicities(['ipilimumab', 'nivolumab']);
  assert.equal(ipiNivo.serious.length, 1);

  // FOLFIRI: single shared diarrhoea entry
  const folfiri = toxicities(['fluorouracil', 'irinotecan']);
  assert.equal(folfiri.common.filter((x) => x.t === 'diarrhoea').length, 1);
});

test('note preserves brand capitalisation, concise prose and toggles', () => {
  const r = reg('Phesgo');
  const text = note({
    name: noteName(r.name),
    schedule: scheduleText(r),
    duration: '18 cycles',
    dx: 'early HER2-positive breast cancer',
    benefit: 'reduced recurrence risk',
    trd: '0.5',
    intent: 'adjuvant',
    drugs: r.drugs,
    interpreter: 'Mandarin',
  });
  assert.match(text, /^Counselled regarding adjuvant Phesgo \(pertuzumab and trastuzumab\) for early HER2-positive breast cancer\./);
  assert.match(text, /Planned schedule: pertuzumab and trastuzumab SC q21d, for 18 cycles, subject to tolerance\./);
  assert.match(text, /Expected benefit: reduced recurrence risk\./);
  assert.match(text, /Risk of treatment-related death discussed \(~0\.5%\)\./);
  assert.match(text, /Counselled via Mandarin interpreter\./);
  assert.match(text, /Patient agrees to proceed; informed consent obtained\./);

  // Switching parts off drops them cleanly from copied text
  const parts = build({
    name: 'Phesgo',
    schedule: 'Pertuzumab and trastuzumab SC q21d',
    intent: 'adjuvant',
    drugs: r.drugs,
    off: new Set([...OFF_BY_DEFAULT, 'trd', 'hbv', 'fever']),
    extra: {},
    cycle: { decision: 'consider' },
  });
  const trimmed = toText(parts);
  assert.doesNotMatch(trimmed, /treatment-related death|hepatitis B|Neutropenic sepsis/);
  assert.match(trimmed, /Patient to consider options before deciding\./);
});

test('every regimen generates clean prose with no punctuation or double-from glitches', () => {
  for (const r of ALL_REGIMENS) {
    const drugs = [...new Set(r.drugs)].filter((k) => DRUGS[k]);
    const intent = CURATIVE_TUMOURS.some((t) => r.tumour.includes(t)) ? 'curative' : SETTING_INTENT[r.setting] || 'palliative';
    const out = note({
      name: noteName(r.name),
      schedule: scheduleText(r),
      duration: '6 cycles',
      dx: 'malignancy',
      trd: '1',
      intent,
      drugs,
      rt: r.setting === 'chemoradiation',
    });
    assert.ok(out.length > 0, r.name);
    assert.doesNotMatch(out, /from [^;.]* from /, `${r.name}: double "from"`);
    assert.doesNotMatch(out, /  |\.\.|,,|;;| ,| ;/, `${r.name}: punctuation glitch`);
  }
});
