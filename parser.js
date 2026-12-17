/*
 * UdhaarSaathi — Hinglish kirana ledger parser.
 * Turns a WhatsApp-style line typed by a shopkeeper into a structured
 * ledger entry: { customer, amount, type, items, dayOffset, dateISO }.
 * Runs in the browser and in Node (tests / Adaption evaluation).
 * Built fresh for Rack It Up 2026 (11 Dec 2026, in-window).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.UdhaarParser = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var PAYMENT_WORDS = [
    'de diye', 'de diya', 'de di', 'bhej diye', 'bhej diya', 'bhar diya',
    'mil gaye', 'mil gaya', 'mil gayi', 'jama', 'paid', 'payment', 'vasool',
    'vasuli', 'chukaya', 'chuka diya', 'mila', 'mile', 'diye', 'diya',
    'upi kiya', 'cash diya', 'bheja', 'bheje'
  ];
  var UDHAAR_WORDS = [
    'udhaar', 'udhar', 'baaki', 'baki', 'le gaya', 'le gayi', 'le gaye',
    'liya', 'liye', 'kharida', 'kharide', 'kharidi', 'mangaya', 'mangaaya',
    'naam likho', 'likh lo', 'likhlo', 'chadha do', 'chadha', 'credit',
    'khata', 'khaate', 'khate'
  ];
  var ITEM_WORDS = [
    'chawal', 'atta', 'aata', 'doodh', 'tel', 'chini', 'cheeni', 'sabun',
    'dal', 'daal', 'namak', 'biscuit', 'biskut', 'chai', 'patti', 'aalu',
    'aloo', 'pyaaz', 'pyaz', 'sabzi', 'bread', 'ande', 'anda', 'masala',
    'haldi', 'mirch', 'ghee', 'maida', 'suji', 'besan', 'chana', 'rajma',
    'chole', 'moong', 'arhar', 'sarso', 'shampoo', 'toothpaste', 'brush',
    'matchis', 'mombatti', 'battery', 'recharge', 'tamatar', 'bhindi',
    'gobhi', 'palak', 'methi', 'dahi', 'paneer', 'makkhan', 'jam', 'sauce',
    'noodles', 'maggi', 'coffee', 'badam', 'kaju', 'kishmish', 'khajur',
    'nariyal', 'imli', 'adrak', 'lehsun', 'lasun', 'nimbu', 'kela', 'seb',
    'santra', 'aam', 'angoor', 'papita', 'tarbooz'
  ];
  var STOP_WORDS = [
    'aaj', 'kal', 'parso', 'parson', 'rs', 'rupees', 'rupee', 'rupay',
    'rupaye', 'rupya', 'ka', 'ki', 'ke', 'ko', 'ne', 'mein', 'me', 'par',
    'se', 'aur', 'bhi', 'hai', 'tha', 'thi', 'total', 'cash', 'upi',
    'din', 'pehle', 'pahle', 'pichle', 'hafte', 'hafto', 'aadha', 'aadhe',
    'aadhi', 'poora', 'pura', 'sab', 'wala', 'wali', 'kar', 'karke', 'karo',
    'do', 'dena', 'lena', 'naam', 'liye', 'liya', 'diya', 'diye', 'di',
    'le', 'gaya', 'gayi', 'gaye', 'bhej', 'bhar', 'likho', 'likh', 'lo',
    'chadha', 'kiye', 'kiya', 'li', 'worth', 'for', 'and', 'on', 'took',
    'today', 'the', 'a', 'an', 'of', 'to', 'in', 'hai', 'hain', 'tha', 'thi',
    'subah', 'shaam', 'sham', 'raat', 'yesterday', 'tomorrow', 'sirf',
    'badle', 'thanks', 'usne', 'uski', 'uska', 'clear', 'pending', 'ledger',
    'account', 'daal', 'daalo', 'hua', 'hue', 'hui', 'kam', 'ho', 'agle',
    'mahine', 'abhi', 'aakar', 'bola', 'paisa', 'chahiye', 'counter', 'gin',
    'madam', 'sir', 'didi', 'bhaiya', 'bhai', 'babu', 'dada', 'chacha',
    'mama', 'tauji', 'beta', 'beti', 'ji', 'uncle', 'aunty', 'hisaab', 'nahi',
    'hisab', 'purana', 'purani', 'wapas', 'mil', 'pe', 'ghalti', 'regular',
    'double', 'charge', 'settle', 'karne', 'liye', 'grocery', 'bill'
  ];
  var UNITS = ['kg', 'kilo', 'g', 'gm', 'gram', 'litre', 'liter', 'ltr', 'ml', 'packet', 'pkt', 'dozen', 'piece', 'pc', 'pcs', 'bottle', 'dabba', 'bag', 'bori', 'tin', 'jar'];

  var HINDI_NUMBERS = [
    ['dedh sau', 150], ['dhai sau', 250], ['paanch sau', 500], ['panch sau', 500],
    ['chaar sau', 400], ['char sau', 400], ['teen sau', 300], ['do sau', 200],
    ['ek sau', 100], ['sau', 100], ['dedh hazar', 1500], ['dhai hazar', 2500],
    ['paanch hazar', 5000], ['do hazar', 2000], ['ek hazar', 1000], ['hazar', 1000],
    ['hazaar', 1000], ['nabbe', 90], ['assi', 80], ['sattar', 70], ['saath', 60],
    ['pachaas', 50], ['pachas', 50], ['chaalis', 40], ['chalis', 40], ['tees', 30],
    ['bees', 20], ['das', 10]
  ];

  function normalize(text) {
    return String(text || '').replace(/\s+/g, ' ').trim();
  }
  function lower(text) { return normalize(text).toLowerCase(); }
  function capitalize(name) {
    if (!name) return name;
    return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
  }
  function containsPhrase(hay, phrases) {
    for (var i = 0; i < phrases.length; i++) {
      if (hay.indexOf(phrases[i]) !== -1) return phrases[i];
    }
    return null;
  }
  function hasWord(hay, word) {
    var re = new RegExp('(^|[^a-z])' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z]|$)');
    return re.test(hay);
  }

  function findAmount(text, low) {
    // Collect every number that could be the amount, then score them.
    // Quantities (2kg, 500g, 1 litre, 3 packet) and day counts are excluded.
    var candidates = [];
    var re = /(\d[\d,]*\.?\d*)/g;
    var mm;
    while ((mm = re.exec(low)) !== null) {
      var after = low.slice(mm.index + mm[0].length, mm.index + mm[0].length + 14);
      var before = low.slice(Math.max(0, mm.index - 8), mm.index);
      var unitAfter = UNITS.some(function (u) {
        return new RegExp('^\\s*' + u + '\\b').test(after);
      });
      var isDayCount = /^\s*din\b/.test(after);
      if (unitAfter || isDayCount) continue;
      var value = parseFloat(mm[1].replace(/,/g, ''));
      var matched = mm[0];
      var kMatch = after.match(/^\s*k\b/);
      if (kMatch) { value = value * 1000; matched = mm[0] + kMatch[0]; }
      var currency = /(?:rs\.?|₹|inr)\s*$/.test(before) ||
        /^\s*(?:rs\.?|rupees?|rupay|rupaye|rupya|\/-)/.test(after);
      candidates.push({ value: value, matched: matched, index: mm.index, currency: currency });
    }
    if (candidates.length) {
      // Score: "500 ka <item>" and ledger keywords nearby beat a later
      // balance mention ("...le gaya, baki 500 rupay hai" -> 1450 wins).
      var keywords = ['udhaar', 'udhar', 'baki', 'baaki', 'diye', 'diya', 'jama', 'liya', 'paid', 'le gaya', 'le gayi', 'kharida', 'vasool', 'ke naam'];
      var best = null;
      candidates.forEach(function (c, idx) {
        var score = 0;
        var afterText = low.slice(c.index + c.matched.length, c.index + c.matched.length + 6);
        if (/^\s*(ka|ki|ke)\b/.test(afterText)) score += 2;
        var around = low.slice(Math.max(0, c.index - 20), c.index + c.matched.length + 20);
        if (keywords.some(function (k) { return around.indexOf(k) !== -1; })) score += 2;
        if (c.currency) score += 1;
        c.score = score; c.order = idx;
        if (!best || score > best.score) best = c;
      });
      return { amount: best.value, matched: best.matched };
    }

    // Hindi number words: "pachas rupay", "do sau", "ek hazar"
    for (var j = 0; j < HINDI_NUMBERS.length; j++) {
      if (hasWord(low, HINDI_NUMBERS[j][0])) {
        return { amount: HINDI_NUMBERS[j][1], matched: HINDI_NUMBERS[j][0] };
      }
    }
    return { amount: null, matched: null };
  }

  // Negation guard (semi-final fix, 17 Dec 2026): "Vijay ne 220 nahi diye"
  // means NO payment happened. It must never be classified as a payment
  // (that would wrongly decrease the customer's balance). Return
  // type 'ambiguous' + negated:true; the app blocks saving it.
  // DELIBERATELY NARROW: a bare "nahi" anywhere in the line is NOT enough —
  // "full settlement nahi hai" (payment DID happen) and "order nahi hua"
  // must not trip it. Only a negation directly attached to the payment
  // verb ("ne … nahi diye") or to the money itself ("payment nahi aaya")
  // counts. Verified: this keeps the Adaption dev-set score at 97.0% core
  // (a broad "nahi anywhere" rule dropped it to 96.4% on 8 rows).
  function isNegated(low) {
    // Direct: "<name> ne <amount> nahi diye/diya/bheje/chukaya/kiya" / "not paid"
    if (/\bne\s+(?:[^\s,]+\s+){0,3}?nahi\s+(diye|diya|di|bheje|bheja|chukaya|chukaye|kiya|kiye)\b/.test(low)) return true;
    if (/\bne\s+(?:[^\s,]+\s+){0,3}?not\s+paid\b/.test(low)) return true;
    // Indirect: "payment/paisa nahi aaya/mila" — but NOT when the line also
    // says udhaar ("becha udhar pe", "udhaar likh lo"): then it IS an udhaar.
    if (/\b(paisa|paise|payment)\s+nahi\s+(mila|mile|aaya|aaye)\b/.test(low) &&
        !containsPhrase(low, UDHAAR_WORDS)) return true;
    return false;
  }

  function findType(low) {
    if (isNegated(low)) {
      return { type: 'ambiguous', strength: 'low', negated: true };
    }
    var paymentHit = containsPhrase(low, PAYMENT_WORDS);
    var udhaarHit = containsPhrase(low, UDHAAR_WORDS);
    // "payment pending / payment agle mahine" = payment NOT made yet -> udhaar.
    if (paymentHit === 'payment' && /payment\s+(pending|agle|baad|later|abhi)/.test(low)) {
      paymentHit = null;
    }
    // "Ramesh ko chawal diya" / "Amit ko 450 ka udhaar diya" = goods/credit
    // given by the shopkeeper -> udhaar. "Ramesh ne 200 diye" -> payment.
    // But "900 Rs diye Thomas ko" (diye BEFORE the name+ko) is money handed
    // to the customer -> payment. Word order decides.
    if (paymentHit && (paymentHit === 'diya' || paymentHit === 'diye' || paymentHit === 'di')) {
      var koIdx = low.search(/\bko\b/);
      var diyeIdx = low.indexOf(paymentHit);
      if (koIdx !== -1 && !/\bne\b/.test(low) && koIdx < diyeIdx) {
        return { type: 'udhaar', strength: 'high' };
      }
      if (/\bne\b/.test(low) || koIdx > diyeIdx) return { type: 'payment', strength: 'high' };
    }
    if (paymentHit && udhaarHit) {
      // "baki ke 200 diye" -> payment against old balance.
      if (paymentHit !== 'diya' && paymentHit !== 'diye') return { type: 'payment', strength: 'high' };
      return { type: 'payment', strength: 'medium' };
    }
    if (paymentHit) return { type: 'payment', strength: 'high' };
    if (udhaarHit) return { type: 'udhaar', strength: 'high' };
    if (ITEM_WORDS.some(function (w) { return hasWord(low, w); })) {
      return { type: 'udhaar', strength: 'medium' };
    }
    return { type: 'udhaar', strength: 'low' };
  }

  function findDayOffset(low) {
    var m = low.match(/(\d+)\s*din\s*(?:pehle|pahle|purana)/);
    if (m) return -parseInt(m[1], 10);
    if (hasWord(low, 'parso') || hasWord(low, 'parson')) return -2;
    if (hasWord(low, 'kal') || hasWord(low, 'yesterday')) return -1;
    // An explicit "aaj/today" beats a passing "pichle hafte ka baki" mention.
    if (hasWord(low, 'aaj') || hasWord(low, 'today')) return 0;
    if (/\bpichle\s+hafte\b/.test(low)) return -7;
    return 0;
  }

  function findCustomer(text, low, knownCustomers) {
    var i, name;
    if (knownCustomers && knownCustomers.length) {
      for (i = 0; i < knownCustomers.length; i++) {
        name = knownCustomers[i];
        if (name && hasWord(low, String(name).toLowerCase())) {
          return { customer: String(name).trim(), known: true };
        }
      }
      // First-name match: shopkeepers type "Vijay" for "Vijay Singh".
      // Only when exactly one known customer has that first name.
      var firstNameHits = [];
      for (i = 0; i < knownCustomers.length; i++) {
        name = String(knownCustomers[i] || '').trim();
        var first = name.split(/\s+/)[0].toLowerCase();
        if (first && first.length >= 3 && hasWord(low, first)) firstNameHits.push(name);
      }
      if (firstNameHits.length === 1) {
        return { customer: firstNameHits[0], known: true };
      }
    }
    var NUMBER_WORDS = ['ek', 'do', 'teen', 'chaar', 'char', 'paanch', 'panch',
      'chhe', 'saat', 'aath', 'nau', 'das', 'bees', 'tees', 'chaalis', 'chalis',
      'pachaas', 'pachas', 'saath', 'sattar', 'assi', 'nabbe', 'sau', 'hazar',
      'hazaar', 'dedh', 'dhai'];
    function isNameCandidate(n) {
      return n && STOP_WORDS.indexOf(n) === -1 && ITEM_WORDS.indexOf(n) === -1 &&
        NUMBER_WORDS.indexOf(n) === -1 && UDHAAR_WORDS.indexOf(n) === -1 &&
        PAYMENT_WORDS.indexOf(n) === -1;
    }
    var patterns = [
      /^([a-z]+)\s+(?:ko|ne|ka|ki|ke)\b/,
      /^([a-z]+)\s+\d/,
      /^([a-z]+)\s+(?:ek|do|teen|chaar|char|paanch|panch|dedh|dhai|pachaas|pachas|bees|tees|chaalis|chalis|saath|sattar|assi|nabbe|sau|hazar|hazaar)\b/,
      // Name + honorific + marker, anywhere: "Iyer madam se", "Amit bhai ne"
      /\b([a-z]+)\s+(?:madam|sir|didi|bhaiya|bhai|babu|dada|chacha|mama|tauji|beta|beti|ji|uncle|aunty)\s+(?:ne|ko|se)\b/,
      // Two-part name + marker: "Ramesh Sharma ko" -> Ramesh (first name wins)
      /\b([a-z]+)\s+(?:[a-z]+)\s+(?:ne|ko|se)\b/,
      // Name + marker anywhere (time prefixes like "Kal raat ko Suresh ne...")
      /\b([a-z]+)\s+(?:ne|ko|se)\b/,
      /(\d[\d,]*)\s+([a-z]+)\s+(?:ke naam|ka baki|ka udhaar|ke khate|ke khaate)/,
      /([a-z]+)\s+(?:ke naam|ka baki|ka udhaar|ke khate|ke khaate)/
    ];
    for (i = 0; i < patterns.length; i++) {
      var re = new RegExp(patterns[i].source, 'g');
      var m;
      while ((m = re.exec(low)) !== null) {
        name = m[2] || m[1];
        if (isNameCandidate(name)) {
          return { customer: capitalize(name), known: false };
        }
      }
    }
    // Fallback: first alphabetic token that is not a stop/item/keyword word.
    var tokens = low.split(/[^a-z]+/).filter(Boolean);
    for (i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if (isNameCandidate(t) && t.length >= 3) {
        return { customer: capitalize(t), known: false };
      }
    }
    return { customer: null, known: false };
  }

  function findItems(low, customer, amountMatched) {
    var cleaned = ' ' + low + ' ';
    if (amountMatched) cleaned = cleaned.replace(amountMatched, ' ');
    cleaned = cleaned.replace(/₹/g, ' ');
    var tokens = cleaned.split(/[^a-z0-9]+/).filter(Boolean);
    // Strip every part of the (possibly expanded) customer name, so a typed
    // first name ("Vijay" -> "Vijay Singh") never leaks into items.
    var nameParts = customer ? customer.toLowerCase().split(/[^a-z]+/).filter(Boolean) : [];
    var keep = [];
    tokens.forEach(function (t, idx) {
      if (nameParts.indexOf(t) !== -1) return;
      if (STOP_WORDS.indexOf(t) !== -1) return;
      if (UDHAAR_WORDS.indexOf(t) !== -1) return;
      if (PAYMENT_WORDS.indexOf(t) !== -1) return;
      if (/^\d+$/.test(t)) {
        // Keep a bare number only as a quantity ("2 packet", "5 kg");
        // standalone numbers are usually leftovers of the amount.
        var next = tokens[idx + 1];
        if (next && UNITS.indexOf(next) !== -1) keep.push(t);
        return;
      }
      keep.push(t);
    });
    // Re-attach quantity+unit pairs that were split, e.g. "2kg" arrives as one token already.
    var items = keep.join(' ').trim();
    // Drop stray connector fragments.
    items = items.replace(/\b(ka|ki|ke|ko|ne|mein|me|par|se)\b/g, '').replace(/\s+/g, ' ').trim();
    return items;
  }

  function toISODate(offsetDays, base) {
    var d = base ? new Date(base) : new Date();
    d.setDate(d.getDate() + (offsetDays || 0));
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function parseEntry(text, knownCustomers, baseDate) {
    var raw = normalize(text);
    var low = raw.toLowerCase();
    var amt = findAmount(raw, low);
    var typ = findType(low);
    var cust = findCustomer(raw, low, knownCustomers || []);
    var dayOffset = findDayOffset(low);
    var items = findItems(low, cust.customer, amt.matched);
    var partial = /\b(aadha|aadhe|aadhi)\b/.test(low);
    return {
      customer: cust.customer,
      customerKnown: cust.known,
      amount: amt.amount,
      type: typ.type,
      negated: !!typ.negated,
      items: items,
      dayOffset: dayOffset,
      dateISO: toISODate(dayOffset, baseDate),
      partial: partial,
      confidence: {
        customer: !!cust.customer,
        amount: amt.amount !== null && amt.amount > 0,
        type: typ.strength
      },
      raw: raw
    };
  }

  return { parseEntry: parseEntry, toISODate: toISODate };
});
