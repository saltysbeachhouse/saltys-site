/* Draws the availability calendar. Dates live in availability.js, not here. */
(function () {
  var root = document.getElementById('cal'), cfg = window.SALTYS;
  if (!root || !cfg) return;
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DAY = 864e5, blocked = {}, start = null, end = null, offset = 0, MAX = 17;
  var status = document.getElementById('cal-status'), out = document.getElementById('cal-out');

  // Dates are handled as UTC midnights so daylight saving never shifts a day.
  function parse(s) { var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return p ? Date.UTC(+p[1], p[2] - 1, +p[3]) : NaN; }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  function nice(t) { var d = new Date(t); return MONTHS[d.getUTCMonth()].slice(0, 3) + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear(); }
  var n = new Date(), today = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());

  function load(list) {
    blocked = {};
    (list || []).forEach(function (r) {
      var a = parse(r[0]), b = parse(r[1]);
      if (isNaN(a) || isNaN(b)) { console.warn('Calendar: skipped a date it could not read', r); return; }
      for (var t = a; t < b; t += DAY) blocked[t] = true;
    });
  }
  function nightsFree(a, b) { for (var t = a; t < b; t += DAY) if (blocked[t]) return false; return true; }
  function canStart(t) { return t >= today && nightsFree(t, t + cfg.minNights * DAY); }
  function canEnd(t) { return start !== null && t >= start + cfg.minNights * DAY && nightsFree(start, t); }

  function month(y, m) {
    var first = Date.UTC(y, m, 1), days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), pad = new Date(first).getUTCDay();
    var h = '<div class="cal-m"><h3>' + MONTHS[m] + ' ' + y + '</h3><div class="cal-g"><span class="dow">S</span><span class="dow">M</span><span class="dow">T</span><span class="dow">W</span><span class="dow">T</span><span class="dow">F</span><span class="dow">S</span>';
    while (pad--) h += '<span></span>';
    for (var i = 0; i < days; i++) {
      var t = first + i * DAY, picking = start !== null && end === null;
      var ok = canStart(t) || (picking && canEnd(t)), past = t < today, c = past ? 'past' : blocked[t] ? 'booked' : 'open';
      if (t === start || t === end) c += ' pick'; else if (start !== null && end !== null && t > start && t < end) c += ' mid';
      var label = nice(t) + (past ? ', past' : blocked[t] ? ', booked' : ok ? '' : ', too short a gap for ' + cfg.minNights + ' nights');
      h += '<button type="button" data-t="' + t + '" class="' + c + '" aria-label="' + label + '" aria-pressed="' + (t === start || t === end) + '"' + (ok || t === start ? '' : ' disabled') + '>' + (i + 1) + '</button>';
    }
    return h + '</div></div>';
  }
  function draw(focus) {
    var y = n.getFullYear(), m = n.getMonth() + offset;
    var a = new Date(Date.UTC(y, m, 1)), b = new Date(Date.UTC(y, m + 1, 1));
    root.innerHTML = '<div class="cal-nav"><button type="button" class="prev" aria-label="Earlier months"' + (offset ? '' : ' disabled') + '>\u2190</button><button type="button" class="next" aria-label="Later months"' + (offset >= MAX ? ' disabled' : '') + '>\u2192</button></div><div class="cal-ms">' + month(a.getUTCFullYear(), a.getUTCMonth()) + month(b.getUTCFullYear(), b.getUTCMonth()) + '</div>';
    if (focus) { var f = root.querySelector(focus); if (f && !f.disabled) f.focus(); }
    summary();
  }
  function summary() {
    if (start === null) { out.innerHTML = '<p>Pick a check-in date, then a check-out date. ' + cfg.minNights + '-night minimum.</p>'; return; }
    if (end === null) { out.innerHTML = '<p><b>Check-in ' + nice(start) + '.</b> Now pick a check-out date.</p>'; return; }
    var nights = Math.round((end - start) / DAY), w = Math.floor(nights / 7), rest = nights % 7;
    var price = nights <= 14 ? 'Estimated $' + (w * cfg.weekly + rest * cfg.nightly).toLocaleString('en-US') + ' USD.' : 'Ask us about longer-stay rates.';
    var msg = "Hi Aldo, is Salty's free from " + nice(start) + ' to ' + nice(end) + ' (' + nights + ' nights)?', enc = encodeURIComponent(msg);
    out.innerHTML = '<p><b>' + nice(start) + ' to ' + nice(end) + '</b><br>' + nights + ' nights. ' + price + ' We\u2019ll confirm the dates and total.</p><div class="actions"><a class="btn" href="mailto:' + cfg.email + '?subject=' + encodeURIComponent("Dates at Salty's Beach House") + '&body=' + enc + '">Email these dates</a><a class="btn ghost" href="sms:' + cfg.phone + '?&body=' + enc + '">Text these dates</a><button type="button" class="clear">Clear</button></div>';
  }

  root.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.classList.contains('prev')) { offset--; return draw('.prev'); }
    if (b.classList.contains('next')) { offset++; return draw('.next'); }
    var t = +b.dataset.t;
    if (start !== null && end === null && canEnd(t)) end = t;
    else if (t === start) { start = end = null; }
    else { start = t; end = null; }
    draw('[data-t="' + t + '"]');
  });
  out.addEventListener('click', function (e) { if (e.target.closest('.clear')) { start = end = null; draw(); } });

  function manual() {
    load(cfg.booked);
    var u = parse(cfg.updated);
    status.textContent = isNaN(u) ? 'Booked dates aren\u2019t shown here yet. Send us your dates and we\u2019ll confirm.' : 'Calendar updated ' + nice(u) + '. We\u2019ll confirm before you book.';
    draw();
  }
  manual();

  // Live Airbnb and Vrbo dates, when the sync add-on is installed. Otherwise the list above is used.
  fetch('/api/availability').then(function (r) {
    if (!r.ok || !/json/.test(r.headers.get('content-type') || '')) throw 0;
    return r.json();
  }).then(function (d) {
    if (!Array.isArray(d.blocked)) throw 0;
    load(d.blocked.concat(cfg.booked));
    if (start !== null && !nightsFree(start, end === null ? start + DAY : end)) start = end = null;
    status.textContent = 'Synced with our Airbnb and Vrbo calendars. We\u2019ll confirm before you book.';
    draw();
  }).catch(function () {});
})();
