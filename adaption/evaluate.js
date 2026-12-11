/*
 * Evaluate the UdhaarSaathi parser against the Adaption-generated dataset.
 * Usage: node adaption/evaluate.js adaption/kirana_hinglish_ledger.json
 * Dataset rows (Adaption instruction export): { enhanced_prompt, enhanced_completion }
 * Completion ground truth JSON: { customer, amount, type, items, day_offset }
 */
const fs = require('fs');
const path = require('path');
const { parseEntry } = require('../parser.js');

const file = process.argv[2] || path.join(__dirname, 'kirana_hinglish_ledger.json');
let rows = JSON.parse(fs.readFileSync(file, 'utf8'));
if (!Array.isArray(rows)) rows = rows.data || rows.rows || [];

function normName(s) { return String(s || '').trim().toLowerCase(); }
function itemsOverlap(a, b) {
  const ta = new Set(String(a || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
  const tb = new Set(String(b || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
  if (ta.size === 0 && tb.size === 0) return true;
  if (ta.size === 0 || tb.size === 0) return false;
  let hit = 0;
  ta.forEach(t => { if (tb.has(t)) hit++; });
  return hit / Math.max(ta.size, tb.size) >= 0.5;
}

let n = 0, cOk = 0, aOk = 0, tOk = 0, iOk = 0, dOk = 0, allOk = 0, skipped = 0;
const failures = [];

for (const row of rows) {
  const prompt = row.enhanced_prompt || row.prompt || row.instruction;
  let truth;
  try { truth = JSON.parse(row.enhanced_completion || row.completion || row.response); }
  catch (e) { skipped++; continue; }
  if (!prompt || !truth) { skipped++; continue; }
  n++;
  const got = parseEntry(prompt, []);
  const c = normName(got.customer) === normName(truth.customer);
  const a = Number(got.amount) === Number(truth.amount);
  const t = got.type === truth.type;
  const i = itemsOverlap(got.items, truth.items);
  const d = (truth.day_offset === null || truth.day_offset === undefined)
    ? true : got.dayOffset === truth.day_offset;
  if (c) cOk++; if (a) aOk++; if (t) tOk++; if (i) iOk++; if (d) dOk++;
  if (c && a && t) allOk++;
  else if (failures.length < 25) {
    failures.push({ prompt, truth, got: { customer: got.customer, amount: got.amount, type: got.type, items: got.items, dayOffset: got.dayOffset } });
  }
}

const pct = x => n ? (100 * x / n).toFixed(1) + '%' : 'n/a';
const report = {
  dataset: path.basename(file),
  evaluatedAt: new Date().toISOString(),
  rowsEvaluated: n,
  rowsSkipped: skipped,
  accuracy: {
    customer: pct(cOk), amount: pct(aOk), type: pct(tOk),
    itemsOverlap50: pct(iOk), dayOffset: pct(dOk),
    coreFieldsAllCorrect: pct(allOk)
  },
  sampleFailures: failures
};
console.log(JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(__dirname, 'evaluation-report.json'), JSON.stringify(report, null, 2));
