/* UdhaarSaathi HELD-OUT evaluation — run: node tests/heldout.js
 * 100 NEW inputs written 17 Dec 2026 for the semi-final, AFTER the parser
 * was frozen. The parser was NOT tuned on this set: whatever it scores is
 * reported honestly (including failures). Categories: clean (20), typos (20),
 * multiple amounts (10), negations (10), similar names (10), partial
 * payments (10), ambiguous dates (10), multi-item/mixed (10).
 * Scoring: customer, amount, type, dayOffset. A negated line is type-correct
 * only if the parser returns type 'ambiguous' + negated:true.
 */
const { parseEntry } = require('../parser.js');
const BASE = new Date(2026, 11, 11); // Fri 11 Dec 2026
const KNOWN = ['Ramesh Gupta', 'Ramesh Verma', 'Sita Devi', 'Amit Verma',
  'Priya Sharma', 'Vijay Singh', 'Kavita Rao', 'Rahul Mehta', 'Sunita Yadav',
  'Geeta Nair', 'Sunil Kumar', 'Meena Kumari', 'Arjun Patel', 'Neha Singh'];

// [text, {customer, amount, type, dayOffset, negated?}]
// Customer scoring: the parser's documented contract resolves a typed first
// name to the matching KNOWN customer record ("Vijay" -> "Vijay Singh").
// A full-name resolution whose first name matches the expected name counts
// as correct; a wrong person (e.g. Ramesh Verma for Ramesh Gupta) does not.
function customerOk(got, exp) {
  if (got === exp) return true;
  if (!got) return false;
  return got.split(/\s+/)[0] === exp && KNOWN.indexOf(got) !== -1;
}

const CASES = [
  // --- 1. Clean baseline (20) ---
  ['Ramesh ko 500 ka udhaar, chawal 2kg', { customer: 'Ramesh', amount: 500, type: 'udhaar', dayOffset: 0 }],
  ['Sita ne 200 diye', { customer: 'Sita', amount: 200, type: 'payment', dayOffset: 0 }],
  ['Amit kal 350 ka atta le gaya', { customer: 'Amit', amount: 350, type: 'udhaar', dayOffset: -1 }],
  ['Priya ne baki ke 150 jama kiye', { customer: 'Priya', amount: 150, type: 'payment', dayOffset: 0 }],
  ['Vijay ne UPI kiya 450', { customer: 'Vijay', amount: 450, type: 'payment', dayOffset: 0 }],
  ['Kavita 150 udhaar tel', { customer: 'Kavita', amount: 150, type: 'udhaar', dayOffset: 0 }],
  ['Rahul 1000 ka samaan le gaya', { customer: 'Rahul', amount: 1000, type: 'udhaar', dayOffset: 0 }],
  ['Sunita ne chini li 90 ki', { customer: 'Sunita', amount: 90, type: 'udhaar', dayOffset: 0 }],
  ['Geeta ko sabun 40 ka baki', { customer: 'Geeta', amount: 40, type: 'udhaar', dayOffset: 0 }],
  ['Sunil ne 700 vasool karwaye', { customer: 'Sunil', amount: 700, type: 'payment', dayOffset: 0 }],
  ['Meena ko doodh 60 ka udhaar', { customer: 'Meena', amount: 60, type: 'udhaar', dayOffset: 0 }],
  ['Arjun ne 250 diye', { customer: 'Arjun', amount: 250, type: 'payment', dayOffset: 0 }],
  ['Neha 800 ka udhaar le gayi', { customer: 'Neha', amount: 800, type: 'udhaar', dayOffset: 0 }],
  ['Ramesh ne 500 jama kiye', { customer: 'Ramesh', amount: 500, type: 'payment', dayOffset: 0 }],
  ['Sita 300 baki', { customer: 'Sita', amount: 300, type: 'udhaar', dayOffset: 0 }],
  ['Amit 300 paid', { customer: 'Amit', amount: 300, type: 'payment', dayOffset: 0 }],
  ['Priya ko doodh diya 60 ka', { customer: 'Priya', amount: 60, type: 'udhaar', dayOffset: 0 }],
  ['Vijay ko 2 packet biscuit 60 ka udhaar', { customer: 'Vijay', amount: 60, type: 'udhaar', dayOffset: 0 }],
  ['Kavita ne aadha diya 250', { customer: 'Kavita', amount: 250, type: 'payment', dayOffset: 0 }],
  ['Rahul se 700 vasool', { customer: 'Rahul', amount: 700, type: 'payment', dayOffset: 0 }],
  // --- 2. Typos / misspellings (20) ---
  ['Rames ko 500 udhar', { customer: 'Rames', amount: 500, type: 'udhaar', dayOffset: 0 }],
  ['Sita ne 200 dye', { customer: 'Sita', amount: 200, type: 'payment', dayOffset: 0 }],
  ['Amit 300 bki', { customer: 'Amit', amount: 300, type: 'udhaar', dayOffset: 0 }],
  ['Vijay ne 220 diye', { customer: 'Vijay', amount: 220, type: 'payment', dayOffset: 0 }],
  ['Kavita ko 150 udhar tel', { customer: 'Kavita', amount: 150, type: 'udhaar', dayOffset: 0 }],
  ['Rahul 1000 ka sman le gaya', { customer: 'Rahul', amount: 1000, type: 'udhaar', dayOffset: 0 }],
  ['Sunita ne chni li 90 ki', { customer: 'Sunita', amount: 90, type: 'udhaar', dayOffset: 0 }],
  ['Geeta ko sabun 40 ka baki hai', { customer: 'Geeta', amount: 40, type: 'udhaar', dayOffset: 0 }],
  ['Priya ne 150 jma kiye', { customer: 'Priya', amount: 150, type: 'payment', dayOffset: 0 }],
  ['Amit kal 350 ka ata le gaya', { customer: 'Amit', amount: 350, type: 'udhaar', dayOffset: -1 }],
  ['Sita 200 rs baki', { customer: 'Sita', amount: 200, type: 'udhaar', dayOffset: 0 }],
  ['Ramesh 750 udhaar', { customer: 'Ramesh', amount: 750, type: 'udhaar', dayOffset: 0 }],
  ['Neha ne 100 diye kal', { customer: 'Neha', amount: 100, type: 'payment', dayOffset: -1 }],
  ['Arjun 500 udhaar for atta', { customer: 'Arjun', amount: 500, type: 'udhaar', dayOffset: 0 }],
  ['Meena doodh 1 litre 60', { customer: 'Meena', amount: 60, type: 'udhaar', dayOffset: 0 }],
  ['Sunil 2k udhaar', { customer: 'Sunil', amount: 2000, type: 'udhaar', dayOffset: 0 }],
  ['Vijay 1200 ka udhaar', { customer: 'Vijay', amount: 1200, type: 'udhaar', dayOffset: 0 }],
  ['Kavita do sau ka udhaar', { customer: 'Kavita', amount: 200, type: 'udhaar', dayOffset: 0 }],
  ['Ramesh chawal 2kg 200 ka', { customer: 'Ramesh', amount: 200, type: 'udhaar', dayOffset: 0 }],
  ['Sita paid 275 today', { customer: 'Sita', amount: 275, type: 'payment', dayOffset: 0 }],
  // --- 3. Multiple amounts (10) — ground truth = the transaction amount ---
  ['Ramesh ko 500 ka udhaar, pehle 200 baki tha', { customer: 'Ramesh', amount: 500, type: 'udhaar', dayOffset: 0 }],
  ['Sita ne 300 diye, 100 kal diye the', { customer: 'Sita', amount: 300, type: 'payment', dayOffset: 0 }],
  ['Amit 1500 ka samaan, 500 cash diya, 1000 udhaar', { customer: 'Amit', amount: 1000, type: 'udhaar', dayOffset: 0 }],
  ['Priya ko 250 ka udhaar, total baki 900', { customer: 'Priya', amount: 250, type: 'udhaar', dayOffset: 0 }],
  ['Vijay ne 400 diye, baki 600 reh gaya', { customer: 'Vijay', amount: 400, type: 'payment', dayOffset: 0 }],
  ['Kavita 800 ka udhaar, 200 ka tel alag se', { customer: 'Kavita', amount: 800, type: 'udhaar', dayOffset: 0 }],
  ['Rahul ne 1000 diye, 500 udhaar tha', { customer: 'Rahul', amount: 1000, type: 'payment', dayOffset: 0 }],
  ['Sunita 450 ka atta, 50 ka namak, total 500 udhaar', { customer: 'Sunita', amount: 500, type: 'udhaar', dayOffset: 0 }],
  ['Geeta ne 600 jama kiye, 200 kal jama kiye the', { customer: 'Geeta', amount: 600, type: 'payment', dayOffset: 0 }],
  ['Arjun ko 300 udhaar, 100 ka biscuit bhi', { customer: 'Arjun', amount: 300, type: 'udhaar', dayOffset: 0 }],
  // --- 4. Negations (10) — must be ambiguous + negated ---
  ['Vijay ne 220 nahi diye', { customer: 'Vijay', amount: 220, type: 'ambiguous', dayOffset: 0, negated: true }],
  ['Ramesh ne 500 nahi diye', { customer: 'Ramesh', amount: 500, type: 'ambiguous', dayOffset: 0, negated: true }],
  ['Sita ne 200 nahi diye', { customer: 'Sita', amount: 200, type: 'ambiguous', dayOffset: 0, negated: true }],
  ['Amit ka payment nahi aaya 300', { customer: 'Amit', amount: 300, type: 'ambiguous', dayOffset: 0, negated: true }],
  ['Priya ne 150 not paid', { customer: 'Priya', amount: 150, type: 'ambiguous', dayOffset: 0, negated: true }],
  ['Kavita ne 250 nahi bheje', { customer: 'Kavita', amount: 250, type: 'ambiguous', dayOffset: 0, negated: true }],
  ['Rahul ka paisa nahi mila 700', { customer: 'Rahul', amount: 700, type: 'ambiguous', dayOffset: 0, negated: true }],
  ['Sunita ne 100 nahi diya', { customer: 'Sunita', amount: 100, type: 'ambiguous', dayOffset: 0, negated: true }],
  ['Geeta ne payment nahi kiya 400', { customer: 'Geeta', amount: 400, type: 'ambiguous', dayOffset: 0, negated: true }],
  ['Neha ne 800 nahi chukaye', { customer: 'Neha', amount: 800, type: 'ambiguous', dayOffset: 0, negated: true }],
  // --- 5. Similar names (10) — known list has Ramesh Gupta + Ramesh Verma ---
  ['Ramesh Gupta ko 500 ka udhaar', { customer: 'Ramesh Gupta', amount: 500, type: 'udhaar', dayOffset: 0 }],
  ['Ramesh Verma ne 300 diye', { customer: 'Ramesh Verma', amount: 300, type: 'payment', dayOffset: 0 }],
  ['Ramesh ko 100 udhaar', { customer: 'Ramesh', amount: 100, type: 'udhaar', dayOffset: 0 }],
  ['Neha Singh ne 200 diye', { customer: 'Neha Singh', amount: 200, type: 'payment', dayOffset: 0 }],
  ['Neha ko 150 ka udhaar', { customer: 'Neha', amount: 150, type: 'udhaar', dayOffset: 0 }],
  ['Amit Verma kal 400 ka udhaar le gaya', { customer: 'Amit Verma', amount: 400, type: 'udhaar', dayOffset: -1 }],
  ['Amit ne 250 diye', { customer: 'Amit', amount: 250, type: 'payment', dayOffset: 0 }],
  ['Sita Devi ko 600 ka udhaar', { customer: 'Sita Devi', amount: 600, type: 'udhaar', dayOffset: 0 }],
  ['Sita ne 100 diye', { customer: 'Sita', amount: 100, type: 'payment', dayOffset: 0 }],
  ['Vijay Singh ne 220 diye', { customer: 'Vijay Singh', amount: 220, type: 'payment', dayOffset: 0 }],
  // --- 6. Partial payments (10) ---
  ['Kavita ne aadha diya 250', { customer: 'Kavita', amount: 250, type: 'payment', dayOffset: 0 }],
  ['Rahul ne aadha baki chukaya 400', { customer: 'Rahul', amount: 400, type: 'payment', dayOffset: 0 }],
  ['Sita ne half paid 300', { customer: 'Sita', amount: 300, type: 'payment', dayOffset: 0 }],
  ['Amit ne aadhe paise diye 500', { customer: 'Amit', amount: 500, type: 'payment', dayOffset: 0 }],
  ['Priya ne 150 aadha diya', { customer: 'Priya', amount: 150, type: 'payment', dayOffset: 0 }],
  ['Vijay ne 200 me se 100 diye', { customer: 'Vijay', amount: 100, type: 'payment', dayOffset: 0 }],
  ['Ramesh ne 1000 me se 600 jama kiye', { customer: 'Ramesh', amount: 600, type: 'payment', dayOffset: 0 }],
  ['Sunita ne aadhi rakam di 175', { customer: 'Sunita', amount: 175, type: 'payment', dayOffset: 0 }],
  ['Geeta ne 800 me se aadha diya 400', { customer: 'Geeta', amount: 400, type: 'payment', dayOffset: 0 }],
  ['Neha ne thoda diya 50', { customer: 'Neha', amount: 50, type: 'payment', dayOffset: 0 }],
  // --- 7. Ambiguous dates (10) ---
  ['Ramesh kal 400 ka udhaar le gaya', { customer: 'Ramesh', amount: 400, type: 'udhaar', dayOffset: -1 }],
  ['Sita parso 300 diye', { customer: 'Sita', amount: 300, type: 'payment', dayOffset: -2 }],
  ['Amit 3 din pehle 500 udhaar', { customer: 'Amit', amount: 500, type: 'udhaar', dayOffset: -3 }],
  ['Priya aaj 100 ka baki', { customer: 'Priya', amount: 100, type: 'udhaar', dayOffset: 0 }],
  ['Vijay pichle hafte 700 ka udhaar le gaya', { customer: 'Vijay', amount: 700, type: 'udhaar', dayOffset: -7 }],
  ['Kavita 5 din pehle 200 diye', { customer: 'Kavita', amount: 200, type: 'payment', dayOffset: -5 }],
  ['Rahul kal raat 900 ka samaan le gaya', { customer: 'Rahul', amount: 900, type: 'udhaar', dayOffset: -1 }],
  ['Sunita aaj subah 120 ka doodh liya', { customer: 'Sunita', amount: 120, type: 'udhaar', dayOffset: 0 }],
  ['Geeta 2 din pehle 350 ka udhaar', { customer: 'Geeta', amount: 350, type: 'udhaar', dayOffset: -2 }],
  ['Arjun parso 600 diye', { customer: 'Arjun', amount: 600, type: 'payment', dayOffset: -2 }],
  // --- 8. Multi-item / mixed (10) ---
  ['Ramesh ko atta 5kg, tel 1L, cheeni 2kg 1200 ka udhaar', { customer: 'Ramesh', amount: 1200, type: 'udhaar', dayOffset: 0 }],
  ['Sita ne chawal 2kg aur dal 1kg liya 450 ka', { customer: 'Sita', amount: 450, type: 'udhaar', dayOffset: 0 }],
  ['Amit ko sabun, shampoo, toothpaste 300 ka udhaar', { customer: 'Amit', amount: 300, type: 'udhaar', dayOffset: 0 }],
  ['Priya ne doodh 2 litre aur bread liya 120 ka', { customer: 'Priya', amount: 120, type: 'udhaar', dayOffset: 0 }],
  ['Vijay ko aalu 2kg, pyaaz 1kg, tamatar 500g 180 ka udhaar', { customer: 'Vijay', amount: 180, type: 'udhaar', dayOffset: 0 }],
  ['Kavita ne maggi 4 packet aur biscuit liya 160 ka', { customer: 'Kavita', amount: 160, type: 'udhaar', dayOffset: 0 }],
  ['Rahul ko ghee 1kg aur maida 2kg 900 ka udhaar', { customer: 'Rahul', amount: 900, type: 'udhaar', dayOffset: 0 }],
  ['Sunita ne chai patti 250g aur chini 1kg liya 210 ka', { customer: 'Sunita', amount: 210, type: 'udhaar', dayOffset: 0 }],
  ['Geeta ko 3 packet namkeen aur 2 biscuit 140 ka udhaar', { customer: 'Geeta', amount: 140, type: 'udhaar', dayOffset: 0 }],
  ['Arjun ne ande 12 aur bread liya 110 ka', { customer: 'Arjun', amount: 110, type: 'udhaar', dayOffset: 0 }],
];

let correct = { customer: 0, amount: 0, type: 0, dayOffset: 0, all: 0, core: 0 };
const failures = [];
CASES.forEach(([text, exp]) => {
  const got = parseEntry(text, KNOWN, BASE);
  const ok = {
    customer: customerOk(got.customer, exp.customer),
    amount: got.amount === exp.amount,
    type: got.type === exp.type && (exp.negated ? got.negated === true : true),
    dayOffset: got.dayOffset === exp.dayOffset,
  };
  Object.keys(ok).forEach(k => { if (ok[k]) correct[k]++; });
  if (ok.customer && ok.amount && ok.type) correct.core++;
  if (ok.customer && ok.amount && ok.type && ok.dayOffset) correct.all++;
  if (!ok.customer || !ok.amount || !ok.type || !ok.dayOffset) {
    const bad = Object.keys(ok).filter(k => !ok[k])
      .map(k => `${k}: got ${k === 'type' ? got.type + (got.negated ? '(negated)' : '') : got[k]}, want ${exp[k]}`).join('; ');
    failures.push(`"${text}" -> ${bad}`);
  }
});
const n = CASES.length;
const pct = v => (100 * v / n).toFixed(1) + '%';
console.log(`Held-out evaluation (n=${n}, parser FROZEN — not tuned on this set)`);
console.log(`  customer:   ${correct.customer}/${n} = ${pct(correct.customer)}`);
console.log(`  amount:     ${correct.amount}/${n} = ${pct(correct.amount)}`);
console.log(`  type:       ${correct.type}/${n} = ${pct(correct.type)}`);
console.log(`  dayOffset:  ${correct.dayOffset}/${n} = ${pct(correct.dayOffset)}`);
console.log(`  core (cust+amount+type): ${correct.core}/${n} = ${pct(correct.core)}`);
console.log(`  all fields: ${correct.all}/${n} = ${pct(correct.all)}`);
if (failures.length) {
  console.log(`\nFailures (${failures.length}):`);
  failures.forEach(f => console.log('  ✗ ' + f));
}
