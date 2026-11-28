import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plan, toText, formatDay, toDay, fromDay, weekday, groupConsecutive, parseDays } from '../js/engine.js';
import { SG_HOLIDAYS } from '../js/holidays.js';
import { DEFAULT_SETTINGS } from '../js/defaults.js';

const S = (o = {}) => ({ ...DEFAULT_SETTINGS, ...o });
const R = {
  folfox: { name: 'FOLFOX', cycleDays: 14, days: [1] },
  gemcis: { name: 'Gem-cis', cycleDays: 21, days: [1, 8] },
  carboEto: { name: 'Carbo-etoposide', cycleDays: 21, days: [1, 2, 3] },
};
const rows = (res) => res.events.map((e) => [e.kind, fromDay(e.date), e.cycle ?? null, e.day ?? null]);
const find = (res, kind, cycle, day = 1) =>
  res.events.find((e) => e.kind === kind && e.cycle === cycle && (e.day ?? 1) === day);

test('date helpers', () => {
  assert.equal(weekday(toDay('2026-10-07')), 3); // Wed
  assert.equal(formatDay(toDay('2026-10-14')), 'Wed 14/10/26');
  assert.equal(formatDay(toDay('2027-01-01'), 'EEE dd/MM/yyyy'), 'Fri 01/01/2027');
  assert.equal(formatDay(toDay('2026-11-09'), 'd MMM yyyy'), '9 Nov 2026');
  assert.deepEqual(groupConsecutive([8, 1, 2, 3, 15]), [[1, 2, 3], [8], [15]]);
});

test('every holiday date matches its MOM weekday', () => {
  // Spot-check: in-lieu days are Mondays
  for (const d of ['2026-06-01', '2026-08-10', '2026-11-09', '2027-02-08']) assert.equal(weekday(toDay(d)), 1);
});

const folfoxInput = {
  regimen: R.folfox, review: '2026-10-09', chemo: '2026-10-12', every: 3, labs: true, cycle: 3,
};

test('FOLFOX q14, review every 3, Monday chemo with Friday labs', () => {
  const res = plan(folfoxInput, S(), SG_HOLIDAYS);
  assert.equal(res.error, null);
  const r0 = find(res, 'review', 3);
  assert.equal(fromDay(r0.date), '2026-10-09');
  assert.equal(r0.labs, true);
  assert.equal(fromDay(find(res, 'labs', 4).date), '2026-10-23'); // Fri before Mon
  assert.equal(fromDay(find(res, 'chemo', 4).date), '2026-10-26');
});

test('chemo on PH moves forward; labs that would hit chemo day move back', () => {
  const res = plan(folfoxInput, S(), SG_HOLIDAYS);
  const c5 = find(res, 'chemo', 5);
  assert.equal(fromDay(c5.date), '2026-11-10'); // 9/11 Deepavali in lieu -> Tue
  assert.deepEqual(c5.flags.map((f) => f.t), ['ph', 'moved']);
  const l5 = find(res, 'labs', 5);
  assert.equal(fromDay(l5.date), '2026-11-06'); // Mon PH, Tue is chemo -> back to Fri
});

test('original schedule keeps grid and flags the short interval', () => {
  const res = plan(folfoxInput, S(), SG_HOLIDAYS);
  const c6 = find(res, 'chemo', 6);
  assert.equal(fromDay(c6.date), '2026-11-23');
  assert.deepEqual(c6.flags, [{ t: 'short', days: 13 }]);
  const r6 = find(res, 'review', 6);
  assert.equal(fromDay(r6.date), '2026-11-20');
  assert.equal(r6.labs, true);
});

test('reanchor setting counts on from the moved date', () => {
  const res = plan(folfoxInput, S({ knockOn: 'reanchor' }), SG_HOLIDAYS);
  assert.equal(fromDay(find(res, 'chemo', 6).date), '2026-11-24');
  assert.deepEqual(find(res, 'chemo', 6).flags, []);
});

test('clinic visit on PH prompts with previous and next clinic day', () => {
  const res = plan(folfoxInput, S(), SG_HOLIDAYS);
  const r9 = find(res, 'review', 9);
  assert.equal(r9.pending, true);
  assert.equal(fromDay(r9.date), '2027-01-01');
  assert.deepEqual(r9.options.map(fromDay), ['2026-12-31', '2027-01-04']);
  assert.equal(r9.labs, true);
  assert.equal(fromDay(find(res, 'chemo', 9).date), '2027-01-04');
  // Output window ends with the chemo after visit 2
  assert.equal(res.events.at(-1).cycle, 9);
});

test('choosing a reschedule date resolves the prompt', () => {
  const res = plan(folfoxInput, S(), SG_HOLIDAYS, { 6: '2026-12-31' });
  const r9 = find(res, 'review', 9);
  assert.equal(r9.pending, undefined);
  assert.equal(fromDay(r9.date), '2026-12-31');
  assert.deepEqual(r9.flags.map((f) => f.t), ['ph', 'moved']);
});

test('gem-cis D1/D8: review pre-cycle only, labs before each treatment day', () => {
  const res = plan(
    { regimen: R.gemcis, review: '2026-10-13', chemo: '2026-10-14', every: 1, labs: true, cycle: 1 },
    S(), SG_HOLIDAYS,
  );
  assert.deepEqual(rows(res), [
    ['review', '2026-10-13', 1, null],
    ['chemo', '2026-10-14', 1, 1],
    ['labs', '2026-10-20', 1, 8],
    ['chemo', '2026-10-21', 1, 8],
    ['review', '2026-11-03', 2, null],
    ['chemo', '2026-11-04', 2, 1],
    ['labs', '2026-11-10', 2, 8],
    ['chemo', '2026-11-11', 2, 8],
    ['review', '2026-11-24', 3, null],
    ['chemo', '2026-11-25', 3, 1],
    ['labs', '2026-12-01', 3, 8],
    ['chemo', '2026-12-02', 3, 8],
  ]);
});

test('consecutive-day block: labs before first day only, or each day by setting', () => {
  const input = { regimen: R.carboEto, review: '2026-10-13', chemo: '2026-10-14', every: 2, labs: true, cycle: 1 };
  const first = plan(input, S({ visits: 1 }), SG_HOLIDAYS);
  const c2labs = first.events.filter((e) => e.kind === 'labs' && e.cycle === 2);
  assert.deepEqual(c2labs.map((e) => [fromDay(e.date), e.day]), [['2026-11-03', 1]]);
  const each = plan(input, S({ visits: 1, blockLabs: 'each' }), SG_HOLIDAYS);
  assert.equal(each.events.filter((e) => e.kind === 'labs' && e.cycle === 2).length, 3);
});

test('labs on a PH move forward when that still precedes chemo', () => {
  const res = plan(
    { regimen: R.folfox, review: '2026-02-04', chemo: '2026-02-06', every: 2, labs: true, cycle: 1 },
    S({ labsBefore: 2, visits: 1 }), SG_HOLIDAYS,
  );
  // C2 Fri 20/2/26: labs due Wed 18/2 (CNY) -> Thu 19/2
  const l2 = find(res, 'labs', 2);
  assert.equal(fromDay(l2.date), '2026-02-19');
});

test('saturday chemo gets Friday labs', () => {
  const res = plan(
    { regimen: R.folfox, review: '2026-10-09', chemo: '2026-10-10', every: 2, labs: true, cycle: 1 },
    S({ visits: 1 }), SG_HOLIDAYS,
  );
  assert.equal(fromDay(find(res, 'chemo', 2).date), '2026-10-24');
  assert.equal(fromDay(find(res, 'labs', 2).date), '2026-10-23');
});

test('labs off produces no labs', () => {
  const off = { labs: false };
  const res = plan({ ...folfoxInput, tcuOpts: { 0: off, 3: off, 6: off } }, S(), SG_HOLIDAYS);
  assert.equal(res.events.some((e) => e.kind === 'labs' || e.labs), false);
});

test('errors', () => {
  assert.equal(plan({ ...folfoxInput, chemo: '2026-10-08' }, S(), SG_HOLIDAYS).error, 'Treatment date is before clinic date');
});

test('dates beyond PH coverage are flagged', () => {
  const res = plan({ ...folfoxInput, review: '2027-12-17', chemo: '2027-12-20' }, S(), SG_HOLIDAYS);
  assert.ok(res.events.some((e) => e.flags.some((f) => f.t === 'nodata')));
});

test('EMR text', () => {
  const res = plan(folfoxInput, S(), SG_HOLIDAYS);
  const text = toText(res, folfoxInput, S());
  const lines = text.split('\n');
  assert.equal(lines[0], 'FOLFOX q14d');
  assert.equal(lines[1], '');
  assert.equal(lines[2], '□ Fri 9/10/26 TCU with labs on arrival');
  assert.ok(lines.includes('■ Tue 10/11/26 C5 《moved due to PH on Mon 9/11/26》'));
  assert.ok(lines.includes('■ Mon 23/11/26 C6 《13d interval》'));
  assert.ok(lines.includes('□ Fri 1/1/27 TCU with labs on arrival 《PH, reschedule》'));
});

test('review stays on its usual day when the chemo it precedes moves off a PH', () => {
  const res = plan({ ...folfoxInput, every: 1, cycle: 1 }, S(), SG_HOLIDAYS);
  // C3 planned Mon 9/11 (PH) -> Tue 10/11; review stays Fri 6/11, not Sat 7/11
  assert.equal(fromDay(find(res, 'chemo', 3).date), '2026-11-10');
  const r3 = find(res, 'review', 3);
  assert.equal(fromDay(r3.date), '2026-11-06');
  assert.deepEqual(r3.flags, []);
  assert.equal(r3.pending, undefined);
});

test('non-clinic day flag names the reason', () => {
  const res = plan({ ...folfoxInput, every: 1, cycle: 1 }, S({ clinicDays: [1, 2, 3, 4] }), SG_HOLIDAYS);
  const r2 = find(res, 'review', 2);
  assert.equal(r2.pending, true);
  assert.deepEqual(r2.flags, [{ t: 'off', ctx: 'clinic' }]);
});

test('treatment days parsing', () => {
  assert.deepEqual(parseDays(''), [1]);
  assert.deepEqual(parseDays('D1'), [1]);
  assert.deepEqual(parseDays('D1/D8'), [1, 8]);
  assert.deepEqual(parseDays('1,8,15'), [1, 8, 15]);
  assert.deepEqual(parseDays('D1-3'), [1, 2, 3]);
  assert.deepEqual(parseDays('d1-3, d8'), [1, 2, 3, 8]);
  assert.equal(parseDays('day one'), null);
  assert.equal(parseDays('D3-1'), null);
  // A day past the cycle would land on the next cycle's D1
  assert.equal(parseDays('D1, D8, D22', 21), null);
  assert.deepEqual(parseDays('D1, D8, D21', 21), [1, 8, 21]);
});

test('EMR header without a regimen name', () => {
  const input = { ...folfoxInput, regimen: { name: '', cycleDays: 21, days: [1] } };
  const text = toText(plan(input, S(), SG_HOLIDAYS), input, S());
  assert.equal(text.split('\n')[0], 'q21d');
});

test('editing a chemo D1 re-anchors that cycle and everything after', () => {
  const res = plan(folfoxInput, S(), SG_HOLIDAYS, {}, { 'chemo:1:1': '2026-11-02' });
  const c4 = find(res, 'chemo', 4);
  assert.equal(fromDay(c4.date), '2026-11-02');
  assert.deepEqual(c4.flags, [{ t: 'edited' }]);
  assert.equal(fromDay(find(res, 'labs', 4).date), '2026-10-30');
  assert.equal(fromDay(find(res, 'chemo', 5).date), '2026-11-16');
  assert.equal(fromDay(find(res, 'review', 6).date), '2026-11-27');
  assert.equal(fromDay(find(res, 'chemo', 6).date), '2026-11-30');
  assert.deepEqual(find(res, 'chemo', 6).flags, []);
});

test('editing a TCU moves its chemo by the same gap and re-anchors the rest', () => {
  const res = plan(folfoxInput, S(), SG_HOLIDAYS, {}, { 'tcu:3': '2026-11-27' });
  const r6 = find(res, 'review', 6);
  assert.equal(fromDay(r6.date), '2026-11-27');
  assert.ok(r6.flags.some((f) => f.t === 'edited'));
  assert.equal(fromDay(find(res, 'chemo', 6).date), '2026-11-30');
  assert.equal(fromDay(find(res, 'chemo', 8).date), '2026-12-28');
  assert.equal(fromDay(find(res, 'review', 9).date), '2027-01-08');
  assert.equal(fromDay(find(res, 'chemo', 9).date), '2027-01-11');
  // Earlier cycles are untouched
  assert.equal(fromDay(find(res, 'chemo', 5).date), '2026-11-10');
});

test('editing a TCU earlier leaves its chemo where it was', () => {
  const res = plan(folfoxInput, S(), SG_HOLIDAYS, {}, { 'tcu:3': '2026-11-18' });
  assert.equal(fromDay(find(res, 'review', 6).date), '2026-11-18');
  assert.equal(fromDay(find(res, 'chemo', 6).date), '2026-11-23');
  assert.ok(!find(res, 'chemo', 6).flags.some((f) => f.t === 'edited' || f.t === 'moved'));
  assert.equal(fromDay(find(res, 'chemo', 7).date), '2026-12-07');
});

test('editing a D8 moves only that treatment day', () => {
  const input = { regimen: R.gemcis, review: '2026-10-13', chemo: '2026-10-14', every: 1, labs: true, cycle: 1 };
  const res = plan(input, S(), SG_HOLIDAYS, {}, { 'chemo:1:8': '2026-11-12' });
  assert.equal(fromDay(find(res, 'chemo', 2, 8).date), '2026-11-12');
  assert.equal(fromDay(find(res, 'labs', 2, 8).date), '2026-11-11');
  assert.equal(fromDay(find(res, 'chemo', 3).date), '2026-11-25');
});

test('editable rows carry an edit key; keyed C1 and pending TCUs do not', () => {
  const res = plan(folfoxInput, S(), SG_HOLIDAYS);
  assert.equal(find(res, 'chemo', 3).editKey, undefined);
  assert.equal(find(res, 'review', 3).editKey, undefined);
  assert.equal(find(res, 'chemo', 4).editKey, 'chemo:1:1');
  assert.equal(find(res, 'review', 6).editKey, 'tcu:3');
  assert.equal(find(res, 'review', 9).editKey, undefined); // pending PH choice
});

test('edited dates are not annotated in EMR text', () => {
  const edits = { 'chemo:1:1': '2026-11-02' };
  const text = toText(plan(folfoxInput, S(), SG_HOLIDAYS, {}, edits), folfoxInput, S());
  assert.ok(text.split('\n').includes('■ Mon 2/11/26 C4'));
});

test('lab tests are named on every labs entry and in EMR text', () => {
  const input = { ...folfoxInput, labTests: 'FBC, RP, LFT, CEA' };
  const lines = toText(plan(input, S(), SG_HOLIDAYS), input, S()).split('\n');
  assert.equal(lines[2], '□ Fri 9/10/26 TCU with FBC, RP, LFT, CEA on arrival');
  assert.ok(lines.includes('・ Fri 23/10/26 Technical visit for FBC, RP, LFT, CEA'));
  assert.ok(lines.includes('■ Mon 26/10/26 C4'));
});

test('labs off at one TCU drops its labs and the labs it covers, and only those', () => {
  const res = plan({ ...folfoxInput, tcuOpts: { 3: { labs: false } } }, S(), SG_HOLIDAYS);
  assert.equal(find(res, 'review', 3).labs, true);
  assert.ok(find(res, 'labs', 4));
  assert.equal(find(res, 'review', 6).labs, false);
  assert.equal(find(res, 'labs', 7), undefined);
  assert.equal(find(res, 'labs', 8), undefined);
  assert.equal(find(res, 'review', 9).labs, true);
});

test('technical visit is the investigations themselves, with no separate scan date', () => {
  const input = { ...folfoxInput, labTests: 'FBC', tcuOpts: { 3: { tech: true, scan: true } } };
  const res = plan(input, S({ preCycleLabs: 'offset' }), SG_HOLIDAYS);
  const r6 = find(res, 'review', 6);
  assert.equal(r6.tech, true);
  assert.equal(r6.labs, true);
  assert.equal(r6.scan, true);
  assert.equal(res.events.some((e) => e.kind === 'scan'), false);
  assert.equal(find(res, 'labs', 6), undefined);
  assert.ok(toText(res, input, S()).split('\n').includes('・ Fri 20/11/26 Technical visit for FBC and scan'));
});

test('technical visit with labs off is scan only, and drops labs until the next visit', () => {
  const input = { ...folfoxInput, tcuOpts: { 3: { tech: true, labs: false, scan: true } } };
  const res = plan(input, S(), SG_HOLIDAYS);
  assert.ok(toText(res, input, S()).split('\n').includes('・ Fri 20/11/26 Technical visit for scan'));
  assert.equal(find(res, 'labs', 7), undefined);
});

test('scan before a TCU is undated, stated as prior, on one TCU line', () => {
  const input = { ...folfoxInput, labTests: 'FBC', tcuOpts: { 3: { scan: true } } };
  const res = plan(input, S(), SG_HOLIDAYS);
  const r6 = find(res, 'review', 6);
  assert.equal(r6.scanPrior, true);
  assert.equal(res.events.some((e) => e.kind === 'scan'), false);
  const lines = toText(res, input, S()).split('\n');
  assert.ok(lines.includes('□ Fri 20/11/26 TCU with FBC on arrival and scan prior'));
});

test('scan-only TCU reads as scan prior', () => {
  const input = { regimen: R.gemcis, review: '2026-10-13', chemo: '2026-10-14', every: 1, cycle: 1, tcuOpts: { 1: { scan: true, labs: false } } };
  const res = plan(input, S(), SG_HOLIDAYS);
  assert.ok(toText(res, input, S()).split('\n').includes('□ Tue 3/11/26 TCU with scan prior'));
});

test('labs can go with the scan instead of the TCU', () => {
  const input = { ...folfoxInput, labTests: 'FBC', tcuOpts: { 3: { scan: true } } };
  const res = plan(input, S({ scanLabs: 'scan' }), SG_HOLIDAYS);
  const r6 = find(res, 'review', 6);
  assert.equal(r6.labs, false);
  assert.equal(r6.labsAtScan, true);
  const lines = toText(res, input, S({ scanLabs: 'scan' })).split('\n');
  assert.ok(lines.includes('□ Fri 20/11/26 TCU with FBC and scan prior'));
  assert.ok(find(res, 'labs', 7));
});


test('teleconsult TCU reads TCU (teleconsult)', () => {
  const input = { ...folfoxInput, labTests: 'FBC', tcuOpts: { 3: { tele: true, scan: true } } };
  const res = plan(input, S(), SG_HOLIDAYS);
  const lines = toText(res, input, S()).split('\n');
  assert.ok(lines.includes('□ Fri 20/11/26 TCU (teleconsult) with FBC and scan prior'));
  const off = { ...folfoxInput, tcuOpts: { 3: { tele: true, labs: false } } };
  assert.ok(toText(plan(off, S(), SG_HOLIDAYS), off, S()).split('\n').includes('□ Fri 20/11/26 TCU (teleconsult)'));
});

test('labs before a later treatment day name the day', () => {
  const input = { regimen: R.gemcis, review: '2026-10-13', chemo: '2026-10-14', every: 1, cycle: 1 };
  const lines = toText(plan(input, S(), SG_HOLIDAYS), input, S()).split('\n');
  assert.ok(lines.some((l) => / Technical visit for labs pre-D8$/.test(l)), lines.join('\n'));
  assert.ok(lines.every((l) => !/pre-C/.test(l)));
});

test('a labs row can be switched off or given its own tests', () => {
  const input = { regimen: R.gemcis, review: '2026-10-13', chemo: '2026-10-14', every: 1, cycle: 1, labTests: 'FBC, RP, LFT' };
  const base = plan(input, S(), SG_HOLIDAYS);
  const d8 = base.events.filter((e) => e.kind === 'labs' && e.day === 8);
  assert.ok(d8.length >= 2);
  const withOpts = { ...input, labOpts: { [d8[0].labKey]: { tests: 'FBC' }, [d8[1].labKey]: { off: true } } };
  const res = plan(withOpts, S(), SG_HOLIDAYS);
  const lines = toText(res, withOpts, S()).split('\n');
  const labLines = lines.filter((l) => / Technical visit for /.test(l));
  assert.equal(labLines.length, base.events.filter((e) => e.kind === 'labs').length - 1);
  assert.ok(labLines.some((l) => l.endsWith('Technical visit for FBC pre-D8')));
  assert.ok(lines.some((l) => l.includes('TCU with FBC, RP, LFT')));
});

test('a consecutive block moves as a whole, by at most 3 days, when any of its days is closed', () => {
  const run = (r, review, chemo) => plan({ regimen: r, review, chemo, every: 1, labs: true, cycle: 1 }, S({ visits: 2 }), SG_HOLIDAYS);
  const block = (res, k) => res.events.filter((e) => e.kind === 'chemo' && e.cycle === k).map((e) => fromDay(e.date));
  // A Friday D1-3 would run into Sunday: C2 moves 3 days to Mon 30 Nov, flagged with its planned start
  const fri = run(R.carboEto, '2026-11-05', '2026-11-06');
  assert.deepEqual(block(fri, 2), ['2026-11-30', '2026-12-01', '2026-12-02']);
  assert.deepEqual(find(fri, 'chemo', 2).flags.map((f) => f.t), ['off', 'moved']);
  assert.equal(fromDay(find(fri, 'chemo', 2).flags[1].from), '2026-11-27');
  // The next cycle keeps its grid (Fri 18 Dec, itself moved to Mon 21 Dec)
  assert.equal(fromDay(find(fri, 'chemo', 3).flags[1].from), '2026-12-18');
  // No open start within 3 days: the block stays on its planned days, the closed day flagged for
  // a hand edit (Jonan, 16 Oct 2026). Vesak Thu 20 May 2027 falls on D3 of the Tue 18 May block.
  const vesak = run(R.carboEto, '2027-04-26', '2027-04-27');
  assert.deepEqual(block(vesak, 2), ['2027-05-18', '2027-05-19', '2027-05-20']);
  assert.deepEqual(vesak.events.filter((e) => e.kind === 'chemo' && e.cycle === 2).map((e) => e.flags.map((f) => f.t)), [[], [], ['ph']]);
  assert.equal(fromDay(find(vesak, 'chemo', 3).date), '2027-06-08');
  // Hari Raya Puasa Wed 10 Mar 2027 inside a Mon 8 Mar D1-5 block
  const d15 = { name: 'D1-5', cycleDays: 21, days: [1, 2, 3, 4, 5] };
  assert.deepEqual(block(run(d15, '2027-02-12', '2027-02-15'), 2), ['2027-03-08', '2027-03-09', '2027-03-10', '2027-03-11', '2027-03-12']);
});

test('shortest interval: a PH move never brings the next treatment closer than the floor', () => {
  const wk = { name: 'wPac', cycleDays: 7, days: [1] };
  const res = plan({ regimen: wk, review: '2026-02-02', chemo: '2026-02-03', every: 4, labs: false, cycle: 1 }, S({ visits: 1 }), SG_HOLIDAYS);
  // CNY 2026 moves C3 Tue 17 to Thu 19 Feb; C4 Tue 24 would be 5 days later, so it goes to Wed 25
  assert.equal(fromDay(find(res, 'chemo', 3).date), '2026-02-19');
  const c4 = find(res, 'chemo', 4);
  assert.equal(fromDay(c4.date), '2026-02-25');
  assert.equal(fromDay(c4.flags.find((f) => f.t === 'moved').from), '2026-02-24');
  // The week after is back on the usual Tuesday
  assert.equal(fromDay(find(res, 'chemo', 5).date), '2026-03-03');
  // Within a cycle too: D1/D8/D15 with D8 on CNY
  const w3 = { name: 'wPac', cycleDays: 28, days: [1, 8, 15] };
  const r3 = plan({ regimen: w3, review: '2026-02-09', chemo: '2026-02-10', every: 1, labs: false, cycle: 1 }, S({ visits: 1 }), SG_HOLIDAYS);
  assert.deepEqual(r3.events.filter((e) => e.kind === 'chemo' && e.cycle === 1).map((e) => fromDay(e.date)), ['2026-02-10', '2026-02-19', '2026-02-25']);
  // A larger floor than the q14 grid needs changes nothing for FOLFOX
  const ff = plan({ regimen: R.folfox, review: '2026-02-02', chemo: '2026-02-03', every: 1, labs: false, cycle: 1 }, S({ visits: 2 }), SG_HOLIDAYS);
  assert.deepEqual(ff.events.filter((e) => e.kind === 'chemo').map((e) => fromDay(e.date)), ['2026-02-03', '2026-02-19', '2026-03-03']);
});

test('previous working day option for PH chemo', () => {
  const wk = { name: 'wPac', cycleDays: 7, days: [1] };
  const res = plan({ regimen: wk, review: '2026-02-02', chemo: '2026-02-03', every: 4, labs: true, cycle: 1 }, S({ visits: 1, chemoPH: 'back' }), SG_HOLIDAYS);
  const c3 = find(res, 'chemo', 3);
  assert.equal(fromDay(c3.date), '2026-02-16');
  assert.deepEqual(c3.flags.map((f) => f.t), ['ph', 'moved', 'short']);
  assert.equal(fromDay(find(res, 'labs', 3).date), '2026-02-13');
  assert.equal(fromDay(find(res, 'chemo', 4).date), '2026-02-24');
  // Never onto or before its own TCU: falls back to the next working day
  const ff = plan({ regimen: R.folfox, review: '2026-02-02', chemo: '2026-02-03', every: 1, labs: false, cycle: 1 }, S({ visits: 1, chemoPH: 'back' }), SG_HOLIDAYS);
  assert.equal(fromDay(find(ff, 'chemo', 2).date), '2026-02-19');
  // Never closer than the shortest interval: C2 Tue 10 Feb, so C3 can't go back past Mon 16
  const tight = plan({ regimen: wk, review: '2026-02-02', chemo: '2026-02-03', every: 4, labs: false, cycle: 1 }, S({ visits: 1, chemoPH: 'back', minGap: 7 }), SG_HOLIDAYS);
  assert.equal(fromDay(find(tight, 'chemo', 3).date), '2026-02-19');
});

test('edit pickers carry the earliest date that keeps the order', () => {
  const res = plan({ regimen: R.gemcis, review: '2026-10-12', chemo: '2026-10-13', every: 1, labs: false, cycle: 1 }, S({ visits: 1 }), SG_HOLIDAYS);
  const d8 = find(res, 'chemo', 1, 8);
  assert.equal(fromDay(d8.minDate), '2026-10-14');
  // C2 D1 can't go before its own TCU (Mon 2 Nov), which is later than the day after C1 D8
  const c2 = find(res, 'chemo', 2);
  assert.equal(fromDay(c2.minDate), '2026-11-02');
  // TCU 1 day before chemo: the TCU can't go below the previous D8, so its D1 lands after it
  const tcu = res.events.find((e) => e.kind === 'review' && e.k === 1);
  assert.equal(fromDay(tcu.minDate), '2026-10-20');
});

test('a PH TCU moved to another clinic day takes its chemo with it', () => {
  // q14 Mon TCU, Tue chemo; C2's TCU falls on Deepavali in lieu (Mon 9 Nov 2026)
  const input = { regimen: R.folfox, review: '2026-10-26', chemo: '2026-10-27', cycle: 1, every: 1 };
  const pending = plan(input, S(), SG_HOLIDAYS);
  const tcu = find(pending, 'review', 2);
  assert.ok(tcu.pending);
  assert.deepEqual(tcu.options.map(fromDay), ['2026-11-06', '2026-11-10']);
  assert.equal(fromDay(find(pending, 'chemo', 2).date), '2026-11-10');

  // Brought forward to Fri 6 Nov: the chemo stays on Tue 10 Nov (Jonan, 5 Nov 2026)
  const fwd = plan(input, S(), SG_HOLIDAYS, { 1: '2026-11-06' });
  assert.equal(fromDay(find(fwd, 'review', 2).date), '2026-11-06');
  assert.equal(fromDay(find(fwd, 'chemo', 2).date), '2026-11-10');
  assert.equal(find(fwd, 'chemo', 2).flags.find((f) => f.t === 'short'), undefined);
  assert.equal(fromDay(find(fwd, 'review', 3).date), '2026-11-23');
  assert.equal(fromDay(find(fwd, 'chemo', 3).date), '2026-11-24');

  // Pushed back to Tue 10 Nov: chemo moves to Wed 11 Nov
  const back = plan(input, S(), SG_HOLIDAYS, { 1: '2026-11-10' });
  assert.equal(fromDay(find(back, 'chemo', 2).date), '2026-11-11');
  assert.equal(fromDay(find(back, 'review', 3).date), '2026-11-23');

  // Counting from the moved date instead
  const re = plan(input, S({ knockOn: 'reanchor' }), SG_HOLIDAYS, { 1: '2026-11-10' });
  assert.equal(fromDay(find(re, 'chemo', 3).date), '2026-11-25');
  assert.equal(fromDay(find(re, 'review', 3).date), '2026-11-24');

  // Only days whose chemo still lands after C1 are offered
  assert.equal(find(pending, 'review', 2).minDate, toDay('2026-10-27'));
});

test('pre-dose labs before D8 use their own tests; TCU labs keep the TCU set', () => {
  const input = { regimen: R.gemcis, review: '2026-10-13', chemo: '2026-10-14', cycle: 1, every: 1, labTests: 'FBC, RP, LFT', midLabTests: 'FBC' };
  const res = plan(input, S(), SG_HOLIDAYS);
  const text = toText(res, input, S());
  assert.match(text, /TCU with FBC, RP, LFT/);
  assert.match(text, /Technical visit for FBC pre-D8/);
  // With no pre-dose set, D8 labs fall back to the TCU set
  assert.match(toText(res, { ...input, midLabTests: '' }, S()), /visit for FBC, RP, LFT pre-D8/);
  // A row's own tests still win
  const own = plan({ ...input, labOpts: { '0:8': { tests: 'FBC, Mg' } } }, S(), SG_HOLIDAYS);
  assert.match(toText(own, input, S()), /visit for FBC, Mg pre-D8/);
});

test('after a PH TCU move, D8 and D15 keep their planned days', () => {
  // Gem + nab-paclitaxel q28 D1/8/15, Mon TCU, Tue chemo; C2's TCU falls on Mon 9 Nov 2026
  const input = { regimen: { name: 'Gem-nabP', cycleDays: 28, days: [1, 8, 15] }, review: '2026-10-12', chemo: '2026-10-13', cycle: 1, every: 1 };
  const res = plan(input, S(), SG_HOLIDAYS, { 1: '2026-11-10' });
  assert.equal(fromDay(find(res, 'review', 2).date), '2026-11-10');
  assert.equal(fromDay(find(res, 'chemo', 2, 1).date), '2026-11-11');
  assert.equal(fromDay(find(res, 'chemo', 2, 8).date), '2026-11-17');
  assert.equal(fromDay(find(res, 'chemo', 2, 15).date), '2026-11-24');
  assert.equal(fromDay(find(res, 'labs', 2, 8).date), '2026-11-16');
  assert.equal(fromDay(find(res, 'review', 3).date), '2026-12-07');
  // A tighter floor still pushes D8 out rather than break the shortest interval
  const tight = plan(input, S({ minGap: 7 }), SG_HOLIDAYS, { 1: '2026-11-10' });
  assert.equal(fromDay(find(tight, 'chemo', 2, 8).date), '2026-11-18');
});

test('editing a D1 moves only what comes after it, not its own TCU', () => {
  const before = plan(folfoxInput, S(), SG_HOLIDAYS);
  assert.equal(fromDay(find(before, 'review', 6).date), '2026-11-20');
  assert.equal(fromDay(find(before, 'chemo', 6).date), '2026-11-23');
  const res = plan(folfoxInput, S(), SG_HOLIDAYS, {}, { 'chemo:3:1': '2026-11-25' });
  assert.equal(fromDay(find(res, 'review', 6).date), '2026-11-20');
  assert.equal(fromDay(find(res, 'chemo', 6).date), '2026-11-25');
  assert.equal(fromDay(find(res, 'chemo', 7).date), '2026-12-09');
  assert.equal(fromDay(find(res, 'chemo', 6).minDate), '2026-11-20');
});

test('a mid-cycle labs check can be turned into a clinic visit', () => {
  const input = { regimen: R.gemcis, review: '2026-10-13', chemo: '2026-10-14', cycle: 1, every: 1, labTests: 'FBC, RP', midLabTests: 'FBC' };
  const res = plan({ ...input, labOpts: { '0:8': { tcu: true } } }, S(), SG_HOLIDAYS);
  const row = find(res, 'labs', 1, 8);
  assert.ok(row.tcu);
  const text = toText(res, input, S()).split('\n');
  assert.ok(text.includes('□ Tue 20/10/26 TCU pre-D8 with FBC on arrival'));
  assert.equal(text[text.indexOf('□ Tue 20/10/26 TCU pre-D8 with FBC on arrival') - 1], '');
  // With its labs off it stays a visit without labs
  const noLabs = plan({ ...input, labOpts: { '0:8': { tcu: true, off: true } } }, S(), SG_HOLIDAYS);
  assert.ok(toText(noLabs, input, S()).includes('□ Tue 20/10/26 TCU pre-D8'));
  // Only mid-cycle rows convert
  const d1 = plan({ ...input, every: 2, labOpts: { '1:1': { tcu: true } } }, S(), SG_HOLIDAYS);
  assert.ok(!find(d1, 'labs', 2, 1).tcu);
});

test('an edited D8 pushes D15, and day labels count from the actual D1', () => {
  const input = { regimen: { name: 'Gem-nabP', cycleDays: 28, days: [1, 8, 15] }, review: '2026-10-12', chemo: '2026-10-13', cycle: 1, every: 1 };
  // PH TCU Mon 9 Nov -> Tue 10 Nov: D1 Wed 11 Nov, D8 stays Tue 17 Nov (day 7 of the cycle)
  const ph = plan(input, S(), SG_HOLIDAYS, { 1: '2026-11-10' });
  let text = toText(ph, input, S());
  assert.ok(text.includes('■ Tue 17/11/26 C2 D7'));
  assert.ok(text.includes('・ Mon 16/11/26 Technical visit for labs pre-D7'));
  assert.ok(text.includes('■ Tue 24/11/26 C2 D14'));
  // Editing that D8 to Wed 18 Nov pushes D15 to Wed 25 Nov; the next cycle stays on schedule
  const ed = plan(input, S(), SG_HOLIDAYS, { 1: '2026-11-10' }, { 'chemo:1:8': '2026-11-18' });
  text = toText(ed, input, S());
  assert.ok(text.includes('■ Wed 18/11/26 C2 D8'));
  assert.ok(text.includes('■ Wed 25/11/26 C2 D15'));
  assert.equal(fromDay(find(ed, 'chemo', 3).date), '2026-12-08');
  // Edit keys keep the nominal day
  assert.equal(find(ed, 'chemo', 2, 8).editKey, 'chemo:1:8');
});

test('the copy header gives name, days and cycle length only', () => {
  const head = (days) => {
    const input = { ...folfoxInput, regimen: { ...folfoxInput.regimen, name: 'Paclitaxel', cycleDays: 28, days } };
    return toText(plan(input, S(), SG_HOLIDAYS), input, S()).split('\n')[0];
  };
  assert.equal(head([1]), 'Paclitaxel q28d');
  assert.equal(head([1, 8, 15]), 'Paclitaxel D1/8/15 q28d');
  assert.equal(head([1, 2, 3, 4, 5, 8, 15]), 'Paclitaxel D1-5/8/15 q28d');
});

test('inpatient: chemo and its labs stay put on PHs and weekends, PH still labelled', () => {
  const res = plan({ ...folfoxInput, inpDays: [1] }, S(), SG_HOLIDAYS);
  const c5 = find(res, 'chemo', 5);
  assert.equal(fromDay(c5.date), '2026-11-09'); // Deepavali in lieu, not moved
  assert.deepEqual(c5.flags.map((f) => f.t), ['ph']);
  assert.equal(c5.inpatient, true);
  const l5 = find(res, 'labs', 5);
  assert.equal(fromDay(l5.date), '2026-11-08'); // ward bloods on Deepavali Sunday, labelled only
  assert.deepEqual(l5.flags.map((f) => f.t), ['ph']);
  // No short-interval knock-on, since nothing moved
  assert.deepEqual(find(res, 'chemo', 6).flags, []);
  const text = toText(res, { ...folfoxInput, inpDays: [1] }, S());
  assert.equal(text.split('\n')[0], 'FOLFOX q14d (inpatient)');
  assert.match(text, /■ Mon 9\/11\/26 C5 《PH》\n/); // said once, in the header
  assert.doesNotMatch(text, /C\d+ \(inpatient\)/);
});

test('inpatient: a block over a PH or closed date neither slips nor flags the closure', () => {
  const input = { regimen: R.carboEto, review: '2026-10-13', chemo: '2026-10-14', every: 2, cycle: 1, inpDays: [1] };
  const res = plan(input, S({ visits: 1, closedDates: ['2026-11-05'], chemoDays: [1, 2, 3, 4, 5] }), SG_HOLIDAYS);
  const c2 = res.events.filter((e) => e.kind === 'chemo' && e.cycle === 2);
  assert.deepEqual(c2.map((e) => [fromDay(e.date), e.flags.map((f) => f.t)]),
    [['2026-11-04', []], ['2026-11-05', []], ['2026-11-06', []]]);
});

test('inpatient: TCUs keep outpatient clinic rules', () => {
  const input = { regimen: R.folfox, review: '2026-11-06', chemo: '2026-11-09', every: 1, cycle: 1, inpDays: [1] };
  const res = plan({ ...input, review: '2026-10-26', chemo: '2026-10-26' }, S({ visits: 2 }), SG_HOLIDAYS);
  const r2 = find(res, 'review', 2);
  assert.equal(fromDay(r2.date), '2026-11-09');
  assert.equal(r2.pending, true); // the PH TCU still asks for a reschedule
});

test('inpatient per cycle: overrides the default and tags only the first day of each admission', () => {
  const input = { regimen: R.carboEto, review: '2026-10-13', chemo: '2026-10-14', every: 2, cycle: 1, inpOpts: { '1:1': true } };
  const res = plan(input, S({ visits: 1 }), SG_HOLIDAYS);
  assert.equal(res.inpatient.perLine, true);
  assert.deepEqual(res.events.filter((e) => e.kind === 'chemo').map((e) => [e.cycle, e.day, e.inpatient]),
    [[1, 1, false], [1, 2, false], [1, 3, false], [2, 1, true], [2, 2, true], [2, 3, true],
      [3, 1, false], [3, 2, false], [3, 3, false]]);
  assert.ok(res.events.filter((e) => e.inpKey).every((e) => e.day === 1));
  const text = toText(res, input, S({ visits: 1 }));
  assert.equal(text.split('\n')[0], 'Carbo-etoposide D1-3 q21d');
  assert.deepEqual(text.split('\n').filter((l) => l.includes('inpatient')).map((l) => l.replace(/^\S+ \S+ \S+ /, '')), ['C2 D1 (inpatient)']);
  // Switching one cycle off an inpatient default drops the header tag
  const mixed = plan({ ...input, inpDays: [1], inpOpts: { '2:1': false } }, S({ visits: 1 }), SG_HOLIDAYS);
  assert.equal(mixed.inpatient.note, null);
  assert.equal(find(mixed, 'chemo', 3).inpatient, false);
});

test('the entered treatment date moves off a closed day like any other, unless inpatient', () => {
  // Treatment entered on Mon 9/11/26 (Deepavali in lieu)
  const input = { regimen: R.folfox, review: '2026-11-06', chemo: '2026-11-09', every: 2, cycle: 1 };
  const out = find(plan(input, S({ visits: 1 }), SG_HOLIDAYS), 'chemo', 1);
  assert.equal(fromDay(out.date), '2026-11-10');
  assert.deepEqual(out.flags.map((f) => f.t), ['ph', 'moved']);
  assert.equal(out.editKey, undefined); // changed in the Visit card, not on its row
  const inp = find(plan({ ...input, inpDays: [1] }, S({ visits: 1 }), SG_HOLIDAYS), 'chemo', 1);
  assert.equal(fromDay(inp.date), '2026-11-09');
  assert.deepEqual(inp.flags.map((f) => f.t), ['ph']);
});

test('the entered TCU on a PH asks for a day on or before the entered treatment', () => {
  const input = { regimen: R.folfox, review: '2026-11-09', chemo: '2026-11-11', every: 2, cycle: 1 };
  const r1 = find(plan(input, S({ visits: 1 }), SG_HOLIDAYS), 'review', 1);
  assert.equal(r1.pending, true);
  assert.deepEqual(r1.options.map(fromDay), ['2026-11-06', '2026-11-10']);
  assert.equal(fromDay(r1.maxDate), '2026-11-11');
  const picked = plan(input, S({ visits: 1 }), SG_HOLIDAYS, { 0: '2026-11-10' });
  assert.equal(fromDay(find(picked, 'review', 1).date), '2026-11-10');
  assert.equal(fromDay(find(picked, 'chemo', 1).date), '2026-11-11'); // the entered chemo stays
});

test('BEP: D1-5 inpatient, D8 and D15 outpatient', () => {
  const bep = { name: 'BEP', cycleDays: 21, days: [1, 2, 3, 4, 5, 8, 15] };
  // C1 D1 Wed 4/11/26: D5 is Sun 8/11 (Deepavali), D8 Wed 11/11, D15 Wed 18/11
  const input = { regimen: bep, review: '2026-11-03', chemo: '2026-11-04', every: 1, cycle: 1, inpDays: [1] };
  const res = plan(input, S({ visits: 1 }), SG_HOLIDAYS);
  const c1 = res.events.filter((e) => e.kind === 'chemo' && e.cycle === 1);
  assert.deepEqual(c1.map((e) => [fromDay(e.date).slice(5), e.inpatient]),
    [['11-04', true], ['11-05', true], ['11-06', true], ['11-07', true], ['11-08', true], ['11-11', false], ['11-18', false]]);
  assert.deepEqual(res.inpatient, { note: 'D1-5 inpatient', perLine: false });
  assert.equal(toText(res, input, S({ visits: 1 })).split('\n')[0], 'BEP D1-5/8/15 q21d (D1-5 inpatient)');
  // The same block as an outpatient has no open start within 3 days, so it stays, D5 flagged
  const out = plan({ ...input, inpDays: [] }, S({ visits: 1 }), SG_HOLIDAYS);
  assert.equal(fromDay(find(out, 'chemo', 1).date), '2026-11-04');
  assert.deepEqual(out.events.find((e) => e.kind === 'chemo' && e.cycle === 1 && e.day === 5).flags.map((f) => f.t), ['ph']);
  // One cycle's D8 admitted too: the pattern differs, so each admission is tagged instead
  const mixed = plan({ ...input, inpOpts: { '0:8': true } }, S({ visits: 1 }), SG_HOLIDAYS);
  assert.deepEqual(mixed.inpatient, { note: null, perLine: true });
  const tagged = toText(mixed, input, S({ visits: 1 })).split('\n').filter((l) => l.includes('(inpatient)'));
  assert.deepEqual(tagged.map((l) => l.replace(/^\S+ \S+ \S+ /, '')), ['C1 D1 (inpatient)', 'C1 D8 (inpatient)', 'C2 D1 (inpatient)']);
});

test('labs at TCU only: none before the doses between TCUs (Phesgo, TCU every 4 cycles)', () => {
  const phesgo = { name: 'Phesgo', cycleDays: 21, days: [1] };
  const input = { regimen: phesgo, review: '2026-11-02', chemo: '2026-11-03', every: 4, cycle: 1 };
  const each = plan(input, S({ visits: 2 }), SG_HOLIDAYS);
  const tcu = plan({ ...input, labsAt: 'tcu' }, S({ visits: 2 }), SG_HOLIDAYS);
  assert.ok(each.events.some((e) => e.kind === 'labs'));
  assert.equal(tcu.events.filter((e) => e.kind === 'labs').length, 0);
  assert.ok(tcu.events.filter((e) => e.kind === 'review').every((e) => e.labs));
  // D8 and D15 lose their labs too; only the TCU carries them
  const gn = plan({ ...input, regimen: { name: 'Gem-nab', cycleDays: 28, days: [1, 8, 15] }, every: 2, labsAt: 'tcu' }, S({ visits: 2 }), SG_HOLIDAYS);
  assert.equal(gn.events.filter((e) => e.kind === 'labs').length, 0);
  assert.match(toText(gn, input, S({ visits: 2 })), /TCU with labs/);
});

test('TCU labs and pre-dose labs: each row kind takes its own set, and any row can have its own tests', () => {
  const input = { regimen: R.gemcis, review: '2026-11-02', chemo: '2026-11-03', cycle: 1, every: 2, labTests: 'FBC RP LFT', midLabTests: 'FBC RP' };
  const res = plan(input, S(), SG_HOLIDAYS);
  const text = toText(res, input, S());
  assert.match(text, /TCU with FBC RP LFT/);
  // The D1 between TCUs and every D8 get the pre-dose set
  assert.match(text, /visit for FBC RP pre-D1/);
  assert.match(text, /visit for FBC RP pre-D8/);
  assert.doesNotMatch(text, /visit for FBC RP LFT/);
  // A TCU's own tests change that visit only
  const own = plan({ ...input, tcuOpts: { 2: { tests: 'FBC RP LFT CEA' } } }, S(), SG_HOLIDAYS);
  const lines = toText(own, input, S()).split('\n').filter((l) => l.includes(' TCU with '));
  assert.deepEqual(lines.map((l) => l.replace(/^\S+ \S+ \S+ /, '')), ['TCU with FBC RP LFT on arrival', 'TCU with FBC RP LFT CEA on arrival', 'TCU with FBC RP LFT on arrival']);
});

test('a visit for labs alone is a technical visit, except on the ward', () => {
  const out = toText(plan(folfoxInput, S(), SG_HOLIDAYS), folfoxInput, S());
  assert.match(out, /Technical visit for labs\n/);
  const inp = { ...folfoxInput, inpDays: [1] };
  const ward = toText(plan(inp, S(), SG_HOLIDAYS), inp, S());
  assert.doesNotMatch(ward, /Technical visit/);
  assert.match(ward, / Labs\n/);
  const named = { ...inp, labTests: 'FBC RP' };
  const wardTests = toText(plan(named, S(), SG_HOLIDAYS), named, S());
  assert.doesNotMatch(wardTests, /[Ll]abs/);
  assert.match(wardTests, / FBC RP\n/);
});

test('cycle and day labels: C or #, and D8 or the day\'s place in the cycle', () => {
  const input = { regimen: R.gemcis, review: '2026-10-13', chemo: '2026-10-14', every: 1, cycle: 3 };
  const res = plan(input, S(), SG_HOLIDAYS);
  const lines = (s) => toText(res, input, S(s)).split('\n').map((l) => l.replace(/^\S+ \S+ \S+ /, ''));
  assert.ok(lines({}).includes('C3 D8'));
  assert.ok(lines({}).some((l) => l.endsWith(' pre-D8')));
  assert.ok(lines({ cycleLabel: '#' }).includes('#3 D8'));
  const dot = lines({ cycleLabel: '#', dayLabel: 'dot' });
  assert.ok(dot.includes('#3.1') && dot.includes('#3.2'));
  assert.ok(dot.some((l) => l.endsWith(' pre-#3.2')), dot.join('\n'));
  assert.ok(lines({ dayLabel: 'dot' }).includes('C3.2'));
  // The header keeps D notation
  assert.equal(toText(res, input, S({ dayLabel: 'dot' })).split('\n')[0], 'Gem-cis D1/8 q21d');
  // Consecutive-day blocks keep the day
  const bep = { regimen: { name: 'BEP', cycleDays: 21, days: [1, 2, 3, 4, 5, 8, 15] }, review: '2026-10-13', chemo: '2026-10-14', every: 1, cycle: 2 };
  const b = toText(plan(bep, S({ visits: 1 }), SG_HOLIDAYS), bep, S({ cycleLabel: '#', dayLabel: 'dot' }));
  assert.match(b, / #2 D8\n/);
  assert.doesNotMatch(b, /#2\./);
});

// From the next treatment date (Jonan, 4 Nov 2026): no clinic date, the first TCU not shown
test('starting from the treatment date: first TCU hidden, later TCUs on the last clinic day before', () => {
  const input = { regimen: R.gemcis, chemo: '2026-10-12', every: 2, cycle: 3 }; // Mon
  const res = plan(input, S(), SG_HOLIDAYS);
  assert.equal(res.error, null);
  const first = res.events[0];
  assert.equal(first.kind, 'chemo'); // C3 D1, with no TCU or labs row before it
  assert.equal(fromDay(first.date), '2026-10-12');
  assert.ok(!res.events.some((e) => e.kind === 'review' && e.cycle === 3));
  assert.ok(!res.events.some((e) => e.kind === 'labs' && e.cycle === 3 && e.day === 1));
  assert.equal(fromDay(find(res, 'labs', 3, 8).date), '2026-10-16'); // D8 labs still there (Fri before Mon)
  // C5 D1 Mon 23/11: TCU on the last clinic day at least a day before, Fri 20/11
  assert.equal(fromDay(find(res, 'review', 5).date), '2026-11-20');
  // C7 D1 Mon 4/1/27: Fri 1/1/27 is a PH, so that TCU waits for a reschedule pick
  const r7 = find(res, 'review', 7);
  assert.equal(fromDay(r7.date), '2027-01-01');
  assert.equal(r7.pending, true);
  const text = toText(res, input, S());
  assert.equal(text.split('\n')[1], '■ Mon 12/10/26 C3 D1');
});

test('TCU before treatment is a setting', () => {
  const input = { regimen: R.folfox, chemo: '2026-10-14', every: 1, cycle: 1 }; // Wed
  const res = plan(input, S({ tcuGap: 2 }), SG_HOLIDAYS);
  assert.equal(fromDay(find(res, 'review', 2).date), '2026-10-26'); // Mon before Wed 28/10
  const res1 = plan(input, S(), SG_HOLIDAYS);
  assert.equal(fromDay(find(res1, 'review', 2).date), '2026-10-27'); // Tue
});

test('N sequential doses then 1 final TCU without labs (3-weekly Phesgo)', () => {
  const phesgo = { name: 'Phesgo', cycleDays: 21, days: [1] };
  const input = { regimen: phesgo, chemo: '2026-12-01', every: 4, visits: 1, tcuLabs: false, labsAt: 'tcu' };
  const res = plan(input, S({ visits: 2 }), SG_HOLIDAYS);
  assert.equal(res.error, null);
  assert.equal(res.events.filter((e) => e.kind === 'chemo').length, 5);
  assert.equal(res.events.filter((e) => e.kind === 'review').length, 1);
  assert.equal(res.events.filter((e) => e.kind === 'labs').length, 0);
  const text = toText(res, input, S());
  assert.deepEqual(text.split('\n'), [
    'Phesgo q21d',
    '■ Tue 1/12/26',
    '■ Tue 22/12/26',
    '■ Tue 12/1/27',
    '■ Tue 2/2/27',
    '',
    '□ Mon 22/2/27 TCU',
    '■ Tue 23/2/27',
  ]);
  // Toggling labs back on for that TCU adds labs only to the TCU, not between doses
  const withLab = plan({ ...input, labTests: 'FBC', tcuOpts: { 4: { labs: true } } }, S(), SG_HOLIDAYS);
  assert.equal(withLab.events.filter((e) => e.kind === 'labs').length, 0);
  assert.ok(toText(withLab, { ...input, labTests: 'FBC' }, S()).includes('□ Mon 22/2/27 TCU with FBC on arrival'));
});

test('dose-only sequential scheduling with no TCUs (monthly OFS and 3-monthly ADT)', () => {
  const ofs = { name: 'Monthly OFS', cycleDays: 28, days: [1] };
  const input = { regimen: ofs, chemo: '2026-12-01', every: 0, doses: 4, tcuLabs: false, labsAt: 'tcu' };
  const res = plan(input, S(), SG_HOLIDAYS);
  assert.equal(res.error, null);
  assert.equal(res.events.filter((e) => e.kind === 'review').length, 0);
  assert.equal(res.events.filter((e) => e.kind === 'labs').length, 0);
  assert.deepEqual(toText(res, input, S()).split('\n'), [
    'Monthly OFS q28d',
    '■ Tue 1/12/26',
    '■ Tue 29/12/26',
    '■ Tue 26/1/27',
    '■ Tue 23/2/27',
  ]);
  // Editing a dose date re-anchors later doses
  const edited = plan(input, S(), SG_HOLIDAYS, {}, { 'chemo:1:1': '2026-12-30' });
  assert.deepEqual(edited.events.map((e) => fromDay(e.date)), ['2026-12-01', '2026-12-30', '2027-01-27', '2027-02-24']);

  // 3-monthly ADT (q84d) with optional pre-dose labs on doses 2+
  const adt = { name: '3-monthly ADT', cycleDays: 84, days: [1] };
  const adtIn = { regimen: adt, chemo: '2026-11-30', every: 0, doses: 3, tcuLabs: false, labsAt: 'dose', midLabTests: 'PSA' };
  const adtRes = plan(adtIn, S(), SG_HOLIDAYS);
  assert.equal(adtRes.events.filter((e) => e.kind === 'review').length, 0);
  assert.equal(adtRes.events.filter((e) => e.kind === 'labs').length, 2); // doses 2 and 3 only
  const adtText = toText(adtRes, adtIn, S());
  assert.match(adtText, /■ Mon 30\/11\/26\n/);
  assert.match(adtText, /・ Fri 19\/2\/27 Technical visit for PSA\n/);
  // Dose 3 falls on Mon 17/5/27 (Hari Raya Haji) -> moves to Tue 18/5/27
  assert.match(adtText, /■ Tue 18\/5\/27 《moved due to PH on Mon 17\/5\/27》/);
});

test('multi-day regimen with no cycle number shows just the day (D1, D8) without Chemo', () => {
  const input = { regimen: R.gemcis, chemo: '2026-10-14', every: 1, visits: 1 };
  const text = toText(plan(input, S(), SG_HOLIDAYS), input, S());
  assert.doesNotMatch(text, /\bChemo\b/);
  assert.ok(text.split('\n').includes('■ Wed 14/10/26 D1'));
  assert.ok(text.split('\n').includes('■ Wed 21/10/26 D8'));
});
