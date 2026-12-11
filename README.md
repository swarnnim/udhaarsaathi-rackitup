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
  No account, no server, no fees. One-tap CSV export for records.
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
- `tests/parser.test.js` — 42-case test suite (`node tests/parser.test.js`).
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
