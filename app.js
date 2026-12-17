/* UdhaarSaathi app logic — localStorage ledger, aging, reminders, CSV.
 * Built fresh for Rack It Up 2026 (11 Dec 2026, in-window). */
(function () {
  'use strict';

  var STORE_KEY = 'udhaarsaathi_v1';
  var state = load() || { customers: [], entries: [], settings: { shopName: '', upiId: '' }, demo: false };
  var selectedCustomerId = null;
  var pendingType = 'udhaar';
  var parsedNegated = false; // set by doParse; saveEntry blocks a negated line

  var $ = function (id) { return document.getElementById(id); };

  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  // Returns true on success. On failure shows a VISIBLE error — a ledger
  // must never claim a save succeeded when persistence actually failed
  // (semi-final fix, 17 Dec 2026).
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); return true; }
    catch (e) {
      toast('⚠ Save nahi hua — browser storage full/blocked hai. Pehle JSON backup download karo, phir dobara try karo.');
      return false;
    }
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function todayISO() { return UdhaarParser.toISODate(0); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(n) { return '₹' + Number(n || 0).toLocaleString('en-IN'); }
  // Customer balance: a negative balance means the customer paid in advance.
  function fmtBal(n) {
    if (n < 0) return '₹0';
    return fmt(n);
  }
  function advanceNote(n) {
    return n < 0 ? ' · ' + fmt(-n) + ' advance jama' : '';
  }
  function fmtDate(iso) {
    if (!iso) return '';
    var p = iso.split('-');
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return parseInt(p[2], 10) + ' ' + months[parseInt(p[1], 10) - 1] + ' ' + p[0];
  }
  function daysBetween(fromISO, toISO) {
    var a = new Date(fromISO + 'T00:00:00'), b = new Date(toISO + 'T00:00:00');
    return Math.round((b - a) / 86400000);
  }
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    setTimeout(function () { t.hidden = true; }, 2600);
  }

  // ---------- Ledger maths ----------
  function customerEntries(cid) {
    return state.entries.filter(function (e) { return e.customerId === cid; })
      .sort(function (a, b) { return a.dateISO < b.dateISO ? -1 : a.dateISO > b.dateISO ? 1 : a.createdAt - b.createdAt; });
  }
  function balanceOf(cid) {
    return customerEntries(cid).reduce(function (sum, e) {
      return sum + (e.type === 'udhaar' ? e.amount : -e.amount);
    }, 0);
  }
  // FIFO: apply payments to oldest udhaar first; return the queue of
  // still-unpaid udhaar buckets with their remaining amounts.
  function fifoUnpaidQueue(cid) {
    var entries = customerEntries(cid);
    var queue = [];
    entries.forEach(function (e) {
      if (e.type === 'udhaar') queue.push({ dateISO: e.dateISO, remaining: e.amount });
      else {
        var pay = e.amount;
        while (pay > 0 && queue.length) {
          var take = Math.min(pay, queue[0].remaining);
          queue[0].remaining -= take; pay -= take;
          if (queue[0].remaining <= 0) queue.shift();
        }
      }
    });
    return queue;
  }
  function oldestUnpaidAge(cid) {
    var queue = fifoUnpaidQueue(cid);
    if (!queue.length) return null;
    return Math.max(0, daysBetween(queue[0].dateISO, todayISO()));
  }
  // Semi-final fix (17 Dec 2026): overdue total must be the ACTUAL remaining
  // amount in buckets aged >=30 days, not the whole customer balance when
  // the oldest unpaid entry is >=30d. Demo data before fix: ₹2,390 shown,
  // correct FIFO overdue is ₹2,130 (Ramesh ₹1,030 + Amit ₹1,100).
  function overdueAmount(cid) {
    var t = todayISO();
    return fifoUnpaidQueue(cid).reduce(function (sum, b) {
      return sum + (daysBetween(b.dateISO, t) >= 30 ? b.remaining : 0);
    }, 0);
  }
  function ageBadge(balance, age) {
    if (balance <= 0) return '<span class="age-badge age-clear">Baki saaf ✓</span>';
    if (age === null) return '';
    if (age >= 30) return '<span class="age-badge age-old">' + age + ' din purana</span>';
    if (age >= 7) return '<span class="age-badge age-mid">' + age + ' din purana</span>';
    return '<span class="age-badge age-fresh">' + (age === 0 ? 'Aaj ka' : age + ' din purana') + '</span>';
  }
  function findOrCreateCustomer(name) {
    var clean = name.trim();
    var found = state.customers.find(function (c) { return c.name.toLowerCase() === clean.toLowerCase(); });
    if (found) return found;
    // First-name safety net: "Vijay" should not duplicate "Vijay Singh".
    var firstHits = state.customers.filter(function (c) {
      return c.name.split(/\s+/)[0].toLowerCase() === clean.toLowerCase();
    });
    if (firstHits.length === 1) return firstHits[0];
    var cust = { id: uid(), name: clean, phone: '', createdAt: Date.now() };
    state.customers.push(cust);
    return cust;
  }

  // ---------- Rendering ----------
  function renderStats() {
    var t = todayISO();
    var todayU = 0, todayP = 0, total = 0, old = 0;
    state.entries.forEach(function (e) {
      if (e.dateISO === t) { if (e.type === 'udhaar') todayU += e.amount; else todayP += e.amount; }
    });
    state.customers.forEach(function (c) {
      var bal = balanceOf(c.id);
      if (bal > 0) {
        total += bal;
        old += overdueAmount(c.id);
      }
    });
    $('statTodayUdhaar').textContent = fmt(todayU);
    $('statTodayPaid').textContent = fmt(todayP);
    $('statTotal').textContent = fmt(total);
    $('statOld').textContent = fmt(old);
  }

  function renderCustomers() {
    var q = ($('searchInput').value || '').toLowerCase();
    var list = $('customerListEl');
    var rows = state.customers
      .map(function (c) { return { c: c, bal: balanceOf(c.id), age: oldestUnpaidAge(c.id) }; })
      .filter(function (r) { return !q || r.c.name.toLowerCase().indexOf(q) !== -1; })
      .sort(function (a, b) { return b.bal - a.bal; });
    list.innerHTML = rows.map(function (r) {
      var n = customerEntries(r.c.id).length;
      return '<li class="customer-item' + (r.c.id === selectedCustomerId ? ' selected' : '') + '" data-cid="' + r.c.id + '">' +
        '<div><div class="c-name">' + esc(r.c.name) + '</div><div class="c-sub">' + n + ' entries' +
        (r.c.phone ? ' · 📱 ' + esc(r.c.phone) : '') + advanceNote(r.bal) + '</div></div>' +
        '<div><div class="c-balance' + (r.bal <= 0 ? ' zero' : '') + '">' + fmtBal(r.bal) + '</div>' + ageBadge(r.bal, r.age) + '</div></li>';
    }).join('');
    $('emptyCustomers').hidden = state.customers.length !== 0;
    $('customerList').innerHTML = state.customers.map(function (c) {
      return '<option value="' + esc(c.name) + '"></option>';
    }).join('');
    Array.prototype.forEach.call(list.querySelectorAll('.customer-item'), function (el) {
      el.addEventListener('click', function () { selectCustomer(el.getAttribute('data-cid')); });
    });
  }

  function renderDetail() {
    var cust = state.customers.find(function (c) { return c.id === selectedCustomerId; });
    $('detailEmpty').hidden = !!cust;
    $('detailBody').hidden = !cust;
    if (!cust) return;
    var bal = balanceOf(cust.id);
    var age = oldestUnpaidAge(cust.id);
    var entries = customerEntries(cust.id);
    $('dName').textContent = cust.name;
    $('dMeta').textContent = entries.length + ' entries' +
      (entries.length ? ' · pehli entry ' + fmtDate(entries[0].dateISO) : '') + advanceNote(bal);
    $('dBalance').textContent = fmtBal(bal);
    $('dAge').outerHTML = '<span id="dAge">' + ageBadge(bal, age) + '</span>';
    if (document.activeElement !== $('dPhone')) $('dPhone').value = cust.phone || '';
    // Ledger with running balance
    var run = 0;
    $('ledgerList').innerHTML = entries.slice().reverse().map(function (e) { return e; }).length === 0
      ? '<li class="empty">Abhi koi entry nahi.</li>'
      : (function () {
          var withRun = entries.map(function (e) {
            run += e.type === 'udhaar' ? e.amount : -e.amount;
            return { e: e, run: run };
          }).reverse();
          return withRun.map(function (r) {
            var e = r.e;
            return '<li class="ledger-item"><div>' +
              '<div>' + (e.type === 'udhaar' ? '📒 Udhaar' : '💵 Payment') +
              (e.items ? ' — ' + esc(e.items) : '') + '</div>' +
              '<div class="l-sub">' + fmtDate(e.dateISO) + (e.raw ? ' · "' + esc(e.raw) + '"' : '') + '</div></div>' +
              '<div style="text-align:right"><span class="l-amount ' + e.type + '">' +
              (e.type === 'udhaar' ? '+' : '−') + fmt(e.amount) + '</span>' +
              '<div class="l-sub">baki ' + fmtBal(r.run) + advanceNote(r.run) + '</div></div>' +
              '<button class="delete-entry" data-del="' + e.id + '" title="Entry hatao" aria-label="Delete entry">🗑</button></li>';
          }).join('');
        })();
    // Entry delete needs confirmation (semi-final fix, 17 Dec 2026):
    // first tap arms the button ("Pakka?"), second tap within 5s deletes.
    Array.prototype.forEach.call($('ledgerList').querySelectorAll('[data-del]'), function (btn) {
      btn.addEventListener('click', function () {
        if (btn.getAttribute('data-armed') !== '1') {
          btn.setAttribute('data-armed', '1');
          btn.textContent = 'Pakka?';
          toast('Entry hatani hai? 🗑 phir se dabao.');
          setTimeout(function () { btn.setAttribute('data-armed', ''); btn.textContent = '🗑'; }, 5000);
          return;
        }
        state.entries = state.entries.filter(function (e) { return e.id !== btn.getAttribute('data-del'); });
        if (!save()) return;
        renderAll(); toast('Entry hata di gayi.');
      });
    });
    updateReminder();
  }

  function renderRecent() {
    var recent = state.entries.slice()
      .sort(function (a, b) { return b.createdAt - a.createdAt; }).slice(0, 8);
    $('recentList').innerHTML = recent.length === 0
      ? '<li class="empty">Abhi koi entry nahi hai.</li>'
      : recent.map(function (e) {
          var cust = state.customers.find(function (c) { return c.id === e.customerId; });
          return '<li class="recent-item"><div><strong>' + esc(cust ? cust.name : '?') + '</strong> — ' +
            (e.type === 'udhaar' ? 'udhaar' : 'payment') + (e.items ? ' · ' + esc(e.items) : '') +
            '<div class="l-sub">' + fmtDate(e.dateISO) + '</div></div>' +
            '<span class="l-amount ' + e.type + '">' + (e.type === 'udhaar' ? '+' : '−') + fmt(e.amount) + '</span></li>';
        }).join('');
  }

  function renderVasuli() {
    var rows = state.customers
      .map(function (c) { return { c: c, bal: balanceOf(c.id), age: oldestUnpaidAge(c.id) }; })
      .filter(function (r) { return r.bal > 0 && r.age !== null && r.age >= 7; })
      .sort(function (a, b) { return (b.age * 1000 + b.bal) - (a.age * 1000 + a.bal); })
      .slice(0, 3);
    $('vasuliCard').hidden = rows.length === 0;
    $('vasuliList').innerHTML = rows.map(function (r) {
      return '<li class="customer-item" data-cid="' + r.c.id + '">' +
        '<div><div class="c-name">' + esc(r.c.name) + '</div>' +
        '<div class="c-sub">' + r.age + ' din se baki · reminder ke liye tap karo</div></div>' +
        '<div><div class="c-balance">' + fmtBal(r.bal) + '</div>' + ageBadge(r.bal, r.age) + '</div></li>';
    }).join('');
    Array.prototype.forEach.call($('vasuliList').querySelectorAll('.customer-item'), function (el) {
      el.addEventListener('click', function () { selectCustomer(el.getAttribute('data-cid')); });
    });
  }

  function renderAll() {
    $('demoBanner').hidden = !state.demo;
    renderStats(); renderVasuli(); renderCustomers(); renderDetail(); renderRecent();
  }

  function selectCustomer(cid) {
    selectedCustomerId = cid;
    renderCustomers(); renderDetail();
    if (window.innerWidth < 760) $('detailCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---------- Reminders ----------
  function buildReminder(cust) {
    var bal = balanceOf(cust.id);
    var age = oldestUnpaidAge(cust.id);
    var days = age === null ? 0 : age;
    var shop = state.settings.shopName || 'hamari dukaan';
    var upi = state.settings.upiId;
    var tone = $('reminderTone').value;
    var lang = $('reminderLang').value;
    var amt = fmt(bal);
    var text;
    if (bal <= 0) {
      text = lang === 'english'
        ? 'Hello ' + cust.name + ' ji, your account with ' + shop + ' is fully settled. Thank you!'
        : 'Namaste ' + cust.name + ' ji, aapka ' + shop + ' par koi baki nahi hai. Dhanyavaad!';
    } else if (lang === 'hindi') {
      if (tone === 'firm') text = 'नमस्ते ' + cust.name + ' जी, ' + shop + ' पर आपका ' + amt + ' का उधार ' + days + ' दिन से बाकी है। कृपया आज ही भुगतान कर दें ताकि आगे की खरीदारी में कोई दिक्कत न हो।';
      else if (tone === 'friendly') text = 'नमस्ते ' + cust.name + ' जी! 🙏 ' + shop + ' पर आपका ' + amt + ' बाकी है (' + days + ' दिन)। जब भी समय मिले, भुगतान कर दीजिएगा। धन्यवाद!';
      else text = 'नमस्ते ' + cust.name + ' जी, ' + shop + ' पर आपका ' + amt + ' बाकी है (' + days + ' दिन से)। जब समय मिले तो कृपया भुगतान कर दें। धन्यवाद!';
    } else if (lang === 'english') {
      if (tone === 'firm') text = 'Hello ' + cust.name + ' ji, your credit of ' + amt + ' at ' + shop + ' has been pending for ' + days + ' days. Please clear it today so your future purchases are not affected.';
      else if (tone === 'friendly') text = 'Hello ' + cust.name + ' ji! 🙏 A friendly reminder — ' + amt + ' is pending at ' + shop + ' (' + days + ' days). Please pay whenever convenient. Thank you!';
      else text = 'Hello ' + cust.name + ' ji, ' + amt + ' is pending on your account at ' + shop + ' (' + days + ' days). Please pay at your convenience. Thank you!';
    } else { // hinglish
      if (tone === 'firm') text = 'Namaste ' + cust.name + ' ji, ' + shop + ' par aapka ' + amt + ' ka udhaar ' + days + ' din se baki hai. Kripya aaj hi bhugtan kar dein taaki aage ki kharidari mein dikkat na ho.';
      else if (tone === 'friendly') text = 'Namaste ' + cust.name + ' ji! 🙏 ' + shop + ' par aapka ' + amt + ' baki hai (' + days + ' din). Jab samay mile, bhugtan kar dijiyega. Dhanyavaad!';
      else text = 'Namaste ' + cust.name + ' ji, ' + shop + ' par aapka ' + amt + ' baki hai (' + days + ' din se). Jab samay mile to kripya bhugtan kar dein. Dhanyavaad!';
    }
    if (bal > 0 && upi) {
      text += lang === 'hindi' ? ' UPI पर भेज सकते हैं: ' + upi : ' UPI par bhej sakte hain: ' + upi;
    }
    return text;
  }
  function updateReminder() {
    var cust = state.customers.find(function (c) { return c.id === selectedCustomerId; });
    if (!cust) return;
    var text = buildReminder(cust);
    $('reminderText').value = text;
    var wa = $('whatsappBtn');
    var phone = (cust.phone || '').replace(/\D/g, '');
    if (phone.length === 10) {
      wa.href = 'https://wa.me/91' + phone + '?text=' + encodeURIComponent(text);
      wa.textContent = 'WhatsApp par bhejo →';
      wa.removeAttribute('aria-disabled');
    } else {
      wa.href = 'https://wa.me/?text=' + encodeURIComponent(text);
      wa.textContent = 'WhatsApp kholo (number chuno) →';
    }
  }

  // ---------- Quick add / parse ----------
  function setPendingType(type) {
    pendingType = type;
    $('typeUdhaar').className = 'toggle' + (type === 'udhaar' ? ' active-udhaar' : '');
    $('typePayment').className = 'toggle' + (type === 'payment' ? ' active-payment' : '');
  }
  function doParse() {
    var text = $('quickInput').value.trim();
    if (!text) { toast('Pehle ek entry likho.'); return; }
    var known = state.customers.map(function (c) { return c.name; });
    var p = UdhaarParser.parseEntry(text, known);
    parsedNegated = !!p.negated;
    $('fCustomer').value = p.customer || '';
    $('fAmount').value = p.amount || '';
    $('fItems').value = p.items || '';
    $('fDate').value = p.dateISO;
    // Negated line ("nahi diye" = payment did NOT happen): never default to
    // payment. Keep the toggle on udhaar and block saving until the user
    // re-types a real transaction.
    if (p.negated) setPendingType('udhaar');
    else if (p.type === 'udhaar' || p.type === 'payment') setPendingType(p.type);
    var warn = [];
    if (p.negated) warn.push('"nahi diye" — payment hua hi nahi hai! Ye entry save mat karo; balance galat ho jayega');
    if (!p.confidence.customer) warn.push('grahak ka naam samajh nahi aaya — neeche bhar do');
    if (!p.confidence.amount) warn.push('rakam samajh nahi aayi — neeche bhar do');
    if (p.confidence.type === 'low' && !p.negated) warn.push('udhaar/payment pakka nahi hai — check kar lo');
    var w = $('parseWarning');
    if (warn.length) { w.textContent = '⚠ ' + warn.join('; ') + '.'; w.hidden = false; }
    else w.hidden = true;
    $('parsePreview').hidden = false;
    $('parsePreview').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function saveEntry() {
    // Negation guard: a "nahi diye" line must never enter the ledger as a
    // payment (or as anything) — it records a non-event.
    if (parsedNegated) {
      toast('⚠ Ye entry save nahi hogi — "nahi diye" matlab payment hua hi nahi. Sahi line likho (jaise "Sita ne 200 diye").');
      return;
    }
    var name = $('fCustomer').value.trim();
    var amount = parseFloat($('fAmount').value);
    var dateISO = $('fDate').value || todayISO();
    if (!name) { toast('Grahak ka naam bharo.'); $('fCustomer').focus(); return; }
    if (!amount || amount <= 0) { toast('Sahi rakam bharo.'); $('fAmount').focus(); return; }
    var cust = findOrCreateCustomer(name);
    state.entries.push({
      id: uid(), customerId: cust.id, amount: Math.round(amount * 100) / 100,
      type: pendingType, items: $('fItems').value.trim(), dateISO: dateISO,
      raw: $('quickInput').value.trim(), createdAt: Date.now()
    });
    if (!save()) return;
    parsedNegated = false;
    selectedCustomerId = cust.id;
    $('quickInput').value = '';
    $('parsePreview').hidden = true;
    renderAll();
    toast('✓ ' + cust.name + ' ke khate mein ' + fmt(amount) + ' ' + (pendingType === 'udhaar' ? 'udhaar jod diya.' : 'payment jod diya.'));
  }

  // ---------- Demo data (clearly labelled, one tap to remove) ----------
  // Semi-final fix (17 Dec 2026): loading demo data twice used to DOUBLE
  // the ledger (₹3,445 → ₹7,110). Now idempotent: if demo entries already
  // exist, do nothing and say so.
  function loadDemo() {
    if (state.demo || state.entries.some(function (e) { return e.demo; })) {
      toast('Demo data pehle se bhara hai — dobara load nahi hoga.');
      return;
    }
    var names = [
      { name: 'Ramesh Gupta', phone: '9812345670' },
      { name: 'Sita Devi', phone: '9823456710' },
      { name: 'Amit Verma', phone: '' },
      { name: 'Priya Sharma', phone: '9834567120' },
      { name: 'Vijay Singh', phone: '' }
    ];
    var custs = names.map(function (n) {
      var c = findOrCreateCustomer(n.name);
      if (n.phone) c.phone = n.phone;
      return c;
    });
    var plan = [
      [0, 'udhaar', 1250, 'chawal 10kg, atta 5kg', -42],
      [0, 'udhaar', 480, 'tel 2 litre, chini 2kg', -35],
      [0, 'payment', 700, '', -20],
      [0, 'udhaar', 260, 'sabun, namak, biscuit', -6],
      [1, 'udhaar', 860, 'doodh, dahi, bread', -18],
      [1, 'payment', 860, '', -12],
      [1, 'udhaar', 340, 'chai patti, chini', -2],
      [2, 'udhaar', 2100, 'atta 20kg, dal 5kg, ghee', -48],
      [2, 'payment', 1000, '', -25],
      [3, 'udhaar', 540, 'shampoo, sabun, toothpaste', -9],
      [3, 'udhaar', 175, 'biscuit, namkeen', 0],
      [4, 'udhaar', 390, 'aalu, pyaaz, tamatar', -4],
      [4, 'payment', 390, '', -1],
      [4, 'udhaar', 220, 'doodh 2 litre', 0]
    ];
    plan.forEach(function (row, i) {
      state.entries.push({
        id: uid() + i, customerId: custs[row[0]].id, type: row[1], amount: row[2],
        items: row[3], dateISO: UdhaarParser.toISODate(row[4]), raw: '(demo)',
        demo: true, createdAt: Date.now() - (plan.length - i) * 1000
      });
    });
    state.demo = true;
    save(); renderAll();
    toast('Demo data bhar diya — try karke dekho!');
  }

  // ---------- CSV export ----------
  function exportCSV() {
    if (!state.entries.length) { toast('Export ke liye koi entry nahi hai.'); return; }
    var lines = ['Customer,Phone,Date,Type,Amount (INR),Items,Raw entry'];
    state.entries.slice().sort(function (a, b) { return a.dateISO < b.dateISO ? -1 : 1; }).forEach(function (e) {
      var cust = state.customers.find(function (c) { return c.id === e.customerId; });
      var cells = [cust ? cust.name : '', cust ? cust.phone : '', e.dateISO, e.type, e.amount, e.items || '', e.raw || ''];
      lines.push(cells.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(','));
    });
    var blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'udhaarsaathi-ledger-' + todayISO() + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(a.href);
    toast('CSV download ho gaya.');
  }

  // ---------- JSON backup / restore (semi-final fix, 17 Dec 2026) ----------
  // localStorage-only data can be wiped by clearing browser data. A 1-tap
  // JSON backup + restore is the safety net (CSV export stays for reports).
  function downloadJSON() {
    var payload = { app: 'UdhaarSaathi', version: 1, exported: new Date().toISOString(), state: state };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'udhaarsaathi-backup-' + todayISO() + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(a.href);
    toast('JSON backup download ho gaya — ise safe jagah rakho.');
  }
  function restoreJSON(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        var s = data && data.state ? data.state : data;
        if (!s || !Array.isArray(s.customers) || !Array.isArray(s.entries)) {
          toast('⚠ Ye valid UdhaarSaathi backup nahi hai.');
          return;
        }
        state = {
          customers: s.customers, entries: s.entries,
          settings: s.settings || { shopName: '', upiId: '' },
          demo: !!s.demo
        };
        selectedCustomerId = null;
        if (!save()) return;
        renderAll();
        toast('✓ Backup restore ho gaya — ' + state.customers.length + ' grahak, ' + state.entries.length + ' entries.');
      } catch (e) {
        toast('⚠ Backup file padh nahi paya — file kharab ya galat format hai.');
      }
    };
    reader.onerror = function () { toast('⚠ Backup file padh nahi paya.'); };
    reader.readAsText(file);
  }

  // ---------- Wire up ----------
  $('parseBtn').addEventListener('click', doParse);
  $('quickInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') doParse(); });
  Array.prototype.forEach.call(document.querySelectorAll('.chip'), function (chip) {
    chip.addEventListener('click', function () {
      $('quickInput').value = chip.getAttribute('data-example');
      doParse();
    });
  });
  $('typeUdhaar').addEventListener('click', function () { setPendingType('udhaar'); });
  $('typePayment').addEventListener('click', function () { setPendingType('payment'); });
  $('saveEntryBtn').addEventListener('click', saveEntry);
  $('cancelParseBtn').addEventListener('click', function () { $('parsePreview').hidden = true; });
  $('searchInput').addEventListener('input', renderCustomers);
  $('reminderTone').addEventListener('change', updateReminder);
  $('reminderLang').addEventListener('change', updateReminder);
  $('copyReminderBtn').addEventListener('click', function () {
    var text = $('reminderText').value;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('Reminder copy ho gaya.'); },
        function () { $('reminderText').select(); document.execCommand('copy'); toast('Reminder copy ho gaya.'); });
    } else { $('reminderText').select(); document.execCommand('copy'); toast('Reminder copy ho gaya.'); }
  });
  $('savePhoneBtn').addEventListener('click', function () {
    var cust = state.customers.find(function (c) { return c.id === selectedCustomerId; });
    if (!cust) return;
    var phone = $('dPhone').value.replace(/\D/g, '');
    if (phone && phone.length !== 10) { toast('10-digit mobile number bharo.'); return; }
    cust.phone = phone; save(); renderAll(); toast('Number save ho gaya.');
  });
  $('demoBtn').addEventListener('click', loadDemo);
  // "Demo hatao" removes ONLY demo entries (and demo-only customers) —
  // real entries are never wiped by this button (semi-final fix, 17 Dec 2026).
  $('clearDemoBtn').addEventListener('click', function () {
    var removed = state.entries.filter(function (e) { return e.demo; }).length;
    state.entries = state.entries.filter(function (e) { return !e.demo; });
    state.customers = state.customers.filter(function (c) {
      return state.entries.some(function (e) { return e.customerId === c.id; });
    });
    state.demo = false;
    selectedCustomerId = null; save(); renderAll();
    toast(removed ? removed + ' demo entries hata di — asli khata surakshit hai.' : 'Koi demo data nahi tha.');
  });
  var clearArmed = false, clearTimer = null;
  $('clearBtn').addEventListener('click', function () {
    // Two-tap confirm (no native dialog): first tap arms, second clears.
    if (!clearArmed) {
      clearArmed = true;
      $('clearBtn').textContent = '⚠ Pakka? Saara data jayega — phir dabao';
      toast('Pakka saaf karna hai? Button phir se dabao. (CSV export pehle kar lo, chaho to.)');
      clearTimer = setTimeout(function () {
        clearArmed = false;
        $('clearBtn').textContent = '🗑 Sab saaf karo';
      }, 5000);
      return;
    }
    clearTimeout(clearTimer); clearArmed = false;
    $('clearBtn').textContent = '🗑 Sab saaf karo';
    state = { customers: [], entries: [], settings: state.settings, demo: false };
    selectedCustomerId = null; save(); renderAll(); toast('Sab saaf ho gaya.');
  });
  $('exportBtn').addEventListener('click', exportCSV);
  $('backupBtn').addEventListener('click', downloadJSON);
  $('restoreBtn').addEventListener('click', function () { $('restoreFile').click(); });
  $('restoreFile').addEventListener('change', function () {
    if (this.files && this.files[0]) restoreJSON(this.files[0]);
    this.value = '';
  });
  $('settingsBtn').addEventListener('click', function () {
    $('setShop').value = state.settings.shopName || '';
    $('setUpi').value = state.settings.upiId || '';
    $('settingsModal').hidden = false;
  });
  $('closeSettingsBtn').addEventListener('click', function () { $('settingsModal').hidden = true; });
  $('settingsModal').addEventListener('click', function (e) { if (e.target === $('settingsModal')) $('settingsModal').hidden = true; });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('settingsModal').hidden) $('settingsModal').hidden = true;
  });
  $('saveSettingsBtn').addEventListener('click', function () {
    state.settings.shopName = $('setShop').value.trim();
    state.settings.upiId = $('setUpi').value.trim();
    save(); $('settingsModal').hidden = true; updateReminder();
    toast('Settings save ho gayi.');
  });

  renderAll();
})();
