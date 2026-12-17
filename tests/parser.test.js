/* UdhaarSaathi parser tests — run: node tests/parser.test.js */
const assert = require('assert');
const { parseEntry } = require('../parser.js');

const BASE = new Date(2026, 11, 11); // Fri 11 Dec 2026
let passed = 0, failed = 0;
const failures = [];

function check(text, expected, known) {
  const got = parseEntry(text, known || [], BASE);
  const problems = [];
  if ('customer' in expected && got.customer !== expected.customer)
    problems.push(`customer: got ${got.customer}, want ${expected.customer}`);
  if ('amount' in expected && got.amount !== expected.amount)
    problems.push(`amount: got ${got.amount}, want ${expected.amount}`);
  if ('type' in expected && got.type !== expected.type)
    problems.push(`type: got ${got.type}, want ${expected.type}`);
  if ('dayOffset' in expected && got.dayOffset !== expected.dayOffset)
    problems.push(`dayOffset: got ${got.dayOffset}, want ${expected.dayOffset}`);
  if ('itemsContains' in expected && !got.items.includes(expected.itemsContains))
    problems.push(`items: got "${got.items}", want contains "${expected.itemsContains}"`);
  if ('partial' in expected && got.partial !== expected.partial)
    problems.push(`partial: got ${got.partial}, want ${expected.partial}`);
  if ('negated' in expected && got.negated !== expected.negated)
    problems.push(`negated: got ${got.negated}, want ${expected.negated}`);
  if ('itemsEmpty' in expected && got.items !== '')
    problems.push(`items: got "${got.items}", want empty`);
  if (problems.length) {
    failed++;
    failures.push(`"${text}" -> ${problems.join('; ')}`);
  } else passed++;
}

// --- Core udhaar patterns ---
check('Ramesh ko 500 ka udhaar, chawal 2kg', { customer: 'Ramesh', amount: 500, type: 'udhaar', itemsContains: 'chawal' });
check('Sita 300 baki', { customer: 'Sita', amount: 300, type: 'udhaar' });
check('Amit ne atta liya 250 ka', { customer: 'Amit', amount: 250, type: 'udhaar', itemsContains: 'atta' });
check('Priya ko doodh diya 60 ka', { customer: 'Priya', amount: 60, type: 'udhaar', itemsContains: 'doodh' });
check('500 Ramesh ke naam likho', { customer: 'Ramesh', amount: 500, type: 'udhaar' });
check('Kavita 150 udhaar tel', { customer: 'Kavita', amount: 150, type: 'udhaar', itemsContains: 'tel' });
check('Vijay ko 2 packet biscuit 60 ka udhaar', { customer: 'Vijay', amount: 60, type: 'udhaar', itemsContains: 'biscuit' });
check('Sunita ne chini li 90 ki', { customer: 'Sunita', amount: 90, type: 'udhaar' });
check('Rahul 1000 ka samaan le gaya', { customer: 'Rahul', amount: 1000, type: 'udhaar' });
check('Geeta ko sabun 40 ka baki', { customer: 'Geeta', amount: 40, type: 'udhaar', itemsContains: 'sabun' });

// --- Payments ---
check('Sita ne 200 diye', { customer: 'Sita', amount: 200, type: 'payment' });
check('Ramesh ne 500 jama kiye', { customer: 'Ramesh', amount: 500, type: 'payment' });
check('Amit 300 paid', { customer: 'Amit', amount: 300, type: 'payment' });
check('Priya ne baki ke 150 diye', { customer: 'Priya', amount: 150, type: 'payment' });
check('Vijay ne UPI kiya 450', { customer: 'Vijay', amount: 450, type: 'payment' });
check('Kavita ne aadha diya 250', { customer: 'Kavita', amount: 250, type: 'payment', partial: true });
check('Rahul se 700 vasool', { customer: 'Rahul', amount: 700, type: 'payment' });
check('Sunita ne poora baki chukaya 800', { customer: 'Sunita', amount: 800, type: 'payment' });

// --- Amount formats ---
check('Ramesh ₹750 udhaar', { customer: 'Ramesh', amount: 750, type: 'udhaar' });
check('Sita 200 rs baki', { customer: 'Sita', amount: 200, type: 'udhaar' });
check('Amit 1.5k udhaar', { customer: 'Amit', amount: 1500, type: 'udhaar' });
check('Priya ko 350/- ka udhaar', { customer: 'Priya', amount: 350, type: 'udhaar' });
check('Vijay 1,200 ka udhaar', { customer: 'Vijay', amount: 1200, type: 'udhaar' });
check('Kavita do sau ka udhaar', { customer: 'Kavita', amount: 200, type: 'udhaar' });
check('Rahul pachas rupay baki', { customer: 'Rahul', amount: 50, type: 'udhaar' });
check('Geeta ek hazar udhaar', { customer: 'Geeta', amount: 1000, type: 'udhaar' });

// --- Quantities must not become amounts ---
check('Ramesh chawal 2kg 200 ka', { customer: 'Ramesh', amount: 200, type: 'udhaar' });
check('Sita doodh 1 litre 60', { customer: 'Sita', amount: 60, type: 'udhaar' });
check('Amit namak 500g 20 ka udhaar', { customer: 'Amit', amount: 20, type: 'udhaar' });

// --- Day hints ---
check('Ramesh kal 400 ka udhaar le gaya', { customer: 'Ramesh', amount: 400, type: 'udhaar', dayOffset: -1 });
check('Sita parso 300 diye', { customer: 'Sita', amount: 300, type: 'payment', dayOffset: -2 });
check('Amit 3 din pehle 500 udhaar', { customer: 'Amit', amount: 500, type: 'udhaar', dayOffset: -3 });
check('Priya aaj 100 ka baki', { customer: 'Priya', amount: 100, type: 'udhaar', dayOffset: 0 });

// --- English / mixed ---
check('Ramesh took groceries worth 650 on credit', { customer: 'Ramesh', amount: 650, type: 'udhaar' });
check('Sita paid 275 today', { customer: 'Sita', amount: 275, type: 'payment' });
check('Amit 500 udhaar for atta and dal', { customer: 'Amit', amount: 500, type: 'udhaar', itemsContains: 'atta' });

// --- Known customer matching ---
check('ramesh ko 100 aur udhaar', { customer: 'Ramesh', amount: 100, type: 'udhaar' }, ['Ramesh', 'Sita']);
check('SITA NE 100 DIYE', { customer: 'Sita', amount: 100, type: 'payment' }, ['Ramesh', 'Sita']);

// --- First-name matching against known customers ---
check('Vijay ne 220 diye', { customer: 'Vijay Singh', amount: 220, type: 'payment' }, ['Ramesh Gupta', 'Vijay Singh']);
check('Ramesh ko 100 udhaar', { customer: 'Ramesh Gupta', amount: 100, type: 'udhaar' }, ['Ramesh Gupta', 'Vijay Singh']);
check('Ramesh ko 100 udhaar', { customer: 'Ramesh', amount: 100, type: 'udhaar' }, ['Ramesh Gupta', 'Ramesh Verma']);

// --- Negation guard (semi-final fix, 17 Dec 2026): a payment that did
// NOT happen must never be recorded as a payment ---
check('Vijay ne 220 nahi diye', { customer: 'Vijay Singh', amount: 220, type: 'ambiguous', negated: true, itemsEmpty: true }, ['Ramesh Gupta', 'Vijay Singh']);
check('Ramesh ne 500 nahi diye', { customer: 'Ramesh Gupta', amount: 500, type: 'ambiguous', negated: true, itemsEmpty: true }, ['Ramesh Gupta', 'Vijay Singh']);
check('Sita ne 200 nahi diye', { customer: 'Sita', amount: 200, type: 'ambiguous', negated: true });
check('Amit ka payment nahi aaya 300', { customer: 'Amit', amount: 300, type: 'ambiguous', negated: true });
check('Rahul ne 700 nahi bheje', { customer: 'Rahul', amount: 700, type: 'ambiguous', negated: true });
check('Priya ne 150 not paid', { customer: 'Priya', amount: 150, type: 'ambiguous', negated: true });
// ...but a real payment still parses as payment:
check('Sita ne 200 diye', { customer: 'Sita', amount: 200, type: 'payment', negated: false });

// --- Dates computed from base ---
const p = parseEntry('Ramesh kal 100 udhaar', [], BASE);
assert.strictEqual(p.dateISO, '2026-12-10', 'kal should map to 2026-12-10');
passed++;

console.log(`\nParser tests: ${passed} passed, ${failed} failed`);
if (failures.length) {
  console.log('\nFailures:');
  failures.forEach(f => console.log('  ✗ ' + f));
  process.exit(1);
}
console.log('All parser tests green.');
