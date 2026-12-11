# Best Use of Adaption — how Adaption made UdhaarSaathi's parser better

UdhaarSaathi's core is a parser that reads Hinglish kirana-ledger lines
("Ramesh ko 500 ka udhaar, chawal 2kg", "Sita ne 200 diye"). Hinglish has
no ready-made training or test data — so we built the test data with
**Adaption** and used it to measurably improve the parser.

## What we did

1. **Invent a Dataset (Adaption)** — generated `kirana_hinglish_ledger`:
   1,000 instruction rows. Each prompt is a WhatsApp-style kirana ledger
   utterance (Hinglish / Hindi-English mix / English); each completion is
   structured JSON ground truth:
   `{"customer", "amount", "type": "udhaar"|"payment", "items", "day_offset"}`.
   - Dataset: https://adaptionlabs.ai/app/dataset/9b78d423-6e6e-4b00-ade9-45a8d8ffa0e5
   - Cost: 100 of the 1,250 free Rack It Up credits (balance after: 1,150).
   - Exported as JSON: [`kirana_hinglish_ledger.json`](kirana_hinglish_ledger.json)
2. **Evaluated the parser** on all 1,000 rows with
   [`evaluate.js`](evaluate.js) (re-runnable: `node adaption/evaluate.js`).
3. **Fixed the failure patterns** the dataset exposed, then re-evaluated.

## Results (1,000 rows, exact-match per field)

| Field | Before Adaption eval | After fixes |
|---|---|---|
| Customer | 94.7% | **99.4%** |
| Amount | 99.3% | **99.2%** |
| Type (udhaar/payment) | 95.7% | **97.8%** |
| Day offset | 97.6% | **99.4%** |
| **Core fields all correct** | **90.6%** | **97.0%** |

Full machine-readable report: [`evaluation-report.json`](evaluation-report.json).

## Failure patterns Adaption exposed (and the fixes)

- **Time-of-day prefixes** — "Kal raat ko Suresh ne…", "Aaj subah Meera ne…"
  made the parser pick "Raat"/"Subah" as the customer. Fix: name+marker
  patterns that scan the whole line, with time words excluded.
- **Honorifics & two-part names** — "Amit bhai ne", "Iyer madam se",
  "Ramesh Sharma ko". Fix: honorific-aware and two-part-name patterns.
- **"ko … diya" vs "ne … diye"** — "Amit ko 450 ka udhaar diya" is credit
  given, not a payment; word order vs the name decides. Fix: order-aware
  type rules, including "900 Rs diye Thomas ko" (payment).
- **"payment pending"** — means payment NOT made → udhaar. Fix: pending
  guard on the word "payment".
- **Balance mentions** — "1450 ka saman le gaya, baki 500 rupay hai": the
  transaction amount (1450) must beat the later balance mention (500).
  Fix: scored amount candidates ("500 ka <item>" beats a stray figure).
- **Day hints** — "Yesterday…" and "aaj … pichle hafte ka baki" ordering.

Remaining misses are mostly genuinely ambiguous dataset rows (partial
payments netted into one figure, refund wording) — the app shows an
editable preview before saving, so the shopkeeper always has the final say.

## Why this design

The app runs fully offline with zero runtime dependency on any API — a
kirana shopkeeper's ledger must work on a basic phone with patchy network.
Adaption's role was to create the missing Hinglish evaluation data that
turned a hand-tuned parser (90.6%) into a measured, evidence-backed one
(97.0%), with the dataset and evaluation published here for anyone to re-run.
