# UdhaarSaathi — Kirana Udhaar Ledger Helper

**Rack It Up 2026 · Local Business & Commerce · Solo build by Swarnnim Agnihotri**

UdhaarSaathi turns the way kirana shopkeepers already type on WhatsApp —
*"Ramesh ko 500 ka udhaar, chawal 2kg"*, *"Sita ne 200 diye"* — into a clean
digital credit ledger: customer balances, how old each pending amount is,
and polite, ready-to-send payment reminders. No bahi-khata (paper ledger),
no forgotten balances, no awkward "kitna baki tha?" moments.

**Live demo:** https://swarnnim.github.io/udhaarsaathi-rackitup/ (live since 11 Dec 2026; stays up through Demo Day, 20 Dec)

**Demo video (2 min):** https://drive.google.com/file/d/1tRxlBckrbTeTilY087GwP1kiigbE6lXx/view (also in-repo: [`demo/UdhaarSaathi-Demo.mp4`](demo/UdhaarSaathi-Demo.mp4))

**Presentation:** [`presentation/UdhaarSaathi-RackItUp2026.pdf`](presentation/UdhaarSaathi-RackItUp2026.pdf) (official Rack It Up template, 10 slides)

## Who it's for

Lakhs of small kirana and general stores across India still run udhaar
(credit) on paper notebooks. Balances get forgotten, old dues pile up, and
reminding customers feels awkward. UdhaarSaathi is built for exactly that
shopkeeper: type one Hinglish line, check the parsed entry, save. Done.

## What it does

- **Hinglish entry parsing** — customer, amount, udhaar vs payment, items,
  and day hints (*aaj / kal / parso / 3 din pehle*) extracted from one line.
  Handles ₹, Rs, `500/-`, `1.5k`, Hindi number words (*do sau*, *pachas*),
  and quantities (*chawal 2kg* never becomes the amount).
- **Balances & aging** — per-customer running balance; FIFO aging shows
  which dues are 7/30+ days old; dashboard totals for today and overall.
- **Reminder drafts** — soft / friendly / firm tones in Hinglish, Hindi
  (Devanagari) and English, with optional UPI ID, one-tap copy and a
  WhatsApp deep link. The shopkeeper always reviews before sending —
  the app never auto-sends.
- **Private by design** — everything lives in the browser's localStorage.
  No account, no server, no fees. One-tap CSV export for records, plus a
  **JSON backup / restore** (1-tap download + restore from file) so clearing
  browser data can no longer wipe the ledger; a failed save now shows a
  visible error instead of a false success.
- **Negation guard** — *"Vijay ne 220 nahi diye"* (payment did NOT happen) is
  flagged and can never be saved as a payment; the balance is never wrongly
  decreased. Demo data loads idempotently (loading twice no longer doubles
  the ledger), and the 30+ day overdue total is now true FIFO remaining
  amounts (₹2,130 on demo data, not the old ₹2,390 whole-balance figure).
- **Demo mode** — clearly-labelled sample data to try the full flow in
  30 seconds, removable in one tap.

## How to test (60 seconds)

1. Open the live link → tap **"Demo data bharo"**.
2. See balances and the red "30+ din purana" badges; click **Amit Verma**.
3. Read the reminder draft, switch tone to **Sakht**, language to **Hindi**.
4. Type `Vijay ne 220 diye` in the top box → **Samjho →** → save. Vijay's
   balance clears.
5. Try your own line: `Meena ko 450 ka udhaar, atta 10kg`.

## Tech

- Vanilla HTML/CSS/JS — zero build step, instant load on any phone.
- `parser.js` — dependency-free Hinglish parser (browser + Node).
- `tests/parser.test.js` — 49-case test suite (`node tests/parser.test.js`),
  including 7 negation-guard cases.
- `tests/heldout.js` — 100 NEW unseen inputs (typos, multi-amount lines,
  negations, similar names, partial payments, ambiguous dates, multi-item
  lines), evaluated with the parser frozen: **core 91.0%, all fields 89.0%**
  (customer 100%, amount 94%, type 96%, day offset 98%). Full output in
  [`tests/heldout-report.txt`](tests/heldout-report.txt). The parser was
  NOT tuned on this set; the 11 failures are listed in the report.
- Deployed free on GitHub Pages.

## Best Use of Adaption

The parser was evaluated and improved against a **synthetic Hinglish
kirana-ledger dataset generated with Adaption (Invent a Dataset)**:
1,000 WhatsApp-style utterances with structured JSON ground truth
(customer / amount / type / items / day offset). The dataset, the
evaluation script and the results live in [`adaption/`](adaption/) —
including the failure cases that drove parser fixes. The app itself runs
fully offline; Adaption made the parser measurably better, it is not a
runtime dependency.

## Run locally

```bash
git clone https://github.com/swarnnim/udhaarsaathi-rackitup.git
cd udhaarsaathi-rackitup
python3 -m http.server 8000   # then open http://localhost:8000
node tests/parser.test.js     # parser test suite
```

## Built in the window

All code in this repo was written during Rack It Up 2026
(Fri 11 Dec 18:00 – Sun 13 Dec 18:00 IST); the first commit is after
Fri 18:00 IST, as the rules require.

## Semi-final refinements (17 Dec 2026, refinement window)

The semi-final round allows bug fixes and new features on the same project.
What changed since the Round 1 submission (13 Dec):

1. **Negation guard** — *"nahi diye"* lines can no longer be recorded as
   payments (parser returns `ambiguous` + `negated:true`; the app blocks
   saving them). 7 new parser tests.
2. **Ledger correctness** — demo-data loading is idempotent; the 30+ day
   overdue total is true FIFO remaining amounts (demo: ₹2,390 → ₹2,130);
   entry deletion now needs confirmation.
3. **Data durability** — JSON backup download + restore from file; failed
   saves show a visible error; "Demo hatao" removes demo entries only.
4. **Honest held-out evaluation** — 100 new unseen inputs, parser frozen:
   core **91.0%**, all fields **89.0%** (`node tests/heldout.js`).
   The Adaption dev-set score is unchanged at **97.0% core**
   (customer 99.4%, amount 99.2%, type 97.8%, day 99.4%; items 77.3%).
