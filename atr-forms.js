/* =====================================================================
 * ATR Forms — native website forms for Austin's Tech Repair Group
 * =====================================================================
 * Replaces the JotForm embeds (Service Request 261955946010055,
 * Job Application 262347488023056, Investors 262354967610058) and adds
 * a native Contact form and "How Did We Do" feedback form.
 *
 * Every submission is written to Austin's own Supabase database
 * (project atr-customer-accounts) — that insert is the system of
 * record and the success criterion. A parallel email alert, sent by
 * the business's own backend (the form-alert Edge Function, mailing
 * through the business's own Zoho SMTP), goes to the business inbox
 * so Austin is notified instantly, exactly like the old lead emails.
 *
 * IMPORTANT (return=minimal): all inserts below intentionally use
 * supabase-js .insert() WITHOUT .select(). With no .select(), the
 * request carries "Prefer: return=minimal" and PostgREST does not try
 * to RETURN the row. The public (anon) role has INSERT-only access —
 * no SELECT policy — so an insert that asks for the row back would
 * FAIL even though the row was written. Never chain .select() here.
 *
 * NOTE (in-house alert, FORM_ALERTS_INHOUSE_2026_11_05): the email
 * alert is sent by the form-alert Edge Function on this same
 * Supabase project, through the business's own Zoho mail. If that
 * function's Zoho secrets are not configured it declines and no
 * alert sends - the database insert still succeeds silently, so
 * verify the alert separately during go-live testing.
 *
 * Style: ES5, matching the rest of script.js on the site.
 *
 * SITE_AUDIT_FIXES_2026_10_30: the service-request form now also
 * lives at step 4 of the repair wizard (one form, one insert path),
 * carries the guided selections in, and sends with no agreement
 * gates — the estimate comes first; terms and work authorization
 * are settled at Confirm and in Documents (v176.109).
 *
 * SITE_PAYSTEP_2026_10_30: after a successful service-request submit,
 * the success panel gains a payment step — the customer pays the
 * visit fee through Square and the appointment counts as fully
 * booked once the fee is paid. Display + link only; it runs after
 * the ticket insert has already decided success.
 * V162_PRICE_WORDING_2026_11_17: settled Nov 16-17, 2026 — the visit fee is
 * $14.99 for guests, $34.99 for business, always due, travel
 * only; diagnostics ($34.99 / $64.99) is separate and only when
 * the cause is unknown. The submit path carries no reliable
 * diagnostics signal and no audience signal, so the panel states
 * both tiers and the payment link is texted by staff for the
 * amount that applies — the old $36.32 Square button (GNUAO63Y,
 * $35 tier + $1.32 fee) collected the wrong amount and is
 * retired; do not reuse that link until Square holds a link
 * for the settled amount.
 *
 * V176_42_NO_HUMAN_CHECKS_2026_11_26 (owner, Nov 26, 2026): NO human
 * check on any form below. The Cloudflare Turnstile gate
 * (SITE_TURNSTILE_2026_11_02) was removed outright by the owner's
 * direct order. init() binds the real handler only: every submit
 * runs the handler at once, with no token and no server
 * confirmation. The honeypot check still runs first inside each
 * handler: spam that fills it gets the usual fake success
 * without ever reaching the insert. The verify-turnstile Edge
 * Function is never called and is inert. See the v176.42 report
 * for the residual-risk note (honeypot plus staged server-side
 * rate limiting, not yet deployed).
 * ===================================================================== */
(function () {
  'use strict';

  var SUPABASE_URL = 'https://lyujxpuicarblpkdzuuc.supabase.co';
  var SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx5dWp4cHVpY2FyYmxwa2R6dXVjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIxNjAxMjQsImV4cCI6MjEwNzczNjEyNH0.io4qD7pw878Xx97yoS6xzclO33aa4QYKENpwIyZ06xg';
  var SUPABASE_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
  /* FORM_ALERTS_INHOUSE_2026_11_05 (Austin, Nov 5, 2026): form alert
   * email is sent by our own backend - the form-alert Edge Function
   * on this same Supabase project - never by an outside form service. */
  var FORM_ALERT_URL = SUPABASE_URL + '/functions/v1/form-alert';
  var BUSINESS_PHONE_DISPLAY = '937-280-6243';
  var BUSINESS_PHONE_TEL = 'tel:+19372806243'; /* V176_208: +1 so Mac/Windows call apps take it clean. */
  var MAX_RESUME_BYTES = 10 * 1024 * 1024; // 10 MB client-side guard
  /* SITE_PAYSTEP_2026_10_30: Square payment link for the visit fee
   * — "House-Call Fee" link in the business Square account.
 * V162_PRICE_WORDING_2026_11_17: RETIRED — the $36.32 total was the old $35.00
 * with-diagnostics tier + $1.32 processing. The settled amounts
 * are $14.99 visit + $34.99 diagnostics (guests) and $34.99 +
 * $64.99 (business). This link is kept only as a record and is
 * no longer offered to guests (see showPayStep). */
  var SQUARE_HOUSECALL_LINK = 'https://square.link/u/GNUAO63Y'; /* V162_PRICE_WORDING_2026_11_17: RETIRED — collects $36.32, the old $35 tier; do not offer to guests. */
  /* CONNECT_PAY_STEP_2026_11_10 (owner ruling, Nov 10, 2026): the
   * ATR One join offered at the virtual pay step is the Individual
   * tier — this is the same Square link the site's own Join buttons
   * use for that tier (the ATR One page tiers and Manage
   * Membership, data-mm-tier="single"). One link, copied from the
   * site's own wiring; never invent another. */
  var ATR_ONE_JOIN_LINK = 'https://square.link/u/eFKxDvyo';
  /* VIRTUAL_ONE_ON_ONE_2026_11_10: the virtual first-hour payment
     runs through the square-ticket-checkout function (mode
     'virtual-first-hour'). HARDENED in v86 (Nov 10, 2026): the
     function takes the payment only from the booker's own signed-in
     session, with the booking email matching the account — so the
     pay step below sends the guest's session token, and a
     signed-out booker is asked to sign in first (booking saved). */
  var SQUARE_TICKET_CHECKOUT_URL = SUPABASE_URL + '/functions/v1/square-ticket-checkout';
  /* VIRTUAL_ONE_ON_ONE_2026_11_10 — THE FEE SWITCH (owner ruling,
     Nov 10, 2026): a virtual session SKIPS the visit fee. The
     guest pays the first hour at booking and the hourly rate for
     the time after, on the card they leave on file — guest $24.99
     first hour / $24.99 an hour, business $49.99 / $49.99 an hour.
     In person keeps its visit fee + hourly rate exactly as settled
     (guest $14.99 + $24.99/hr, business $34.99 + $49.99/hr).
     V146_AUDIT_2026_11_13: the old flat $15 / $25 wording is gone —
     the rates are the audience rates from the Nov 13, 2026 list. */
  var VIRTUAL_FEE_APPLIES = false;
  /* VIRTUAL_ONE_ON_ONE_2026_11_10 — WAIVER 1 of 2 (owner's consent
     law, Nov 10, 2026): before a virtual guest can pay, they agree
     to a privacy waiver in the pay step (its own box, unchecked,
     never bundled into the payment consent). The agreement is
     recorded against the booking by the virtual-session function
     (action 'waiver', kind 'booking') with this version string —
     shared with script.js (waiver 2, at session start) so a wording
     change bumps one version in both places. The text is a DRAFT
     awaiting the owner's approval (see the build report). */
  var VIRTUAL_WAIVER_VERSION = 'v1-draft-2026-11-10';
  var VIRTUAL_SESSION_URL = SUPABASE_URL + '/functions/v1/virtual-session';

  /* ---------------- Supabase client bootstrap ----------------
   * index.html already loads supabase-js v2 from the jsDelivr CDN, so
   * window.supabase normally exists. If it does not (form snippet used
   * on a page without the library), load that same CDN build lazily. */
  var sb = null;
  var sbWaiters = [];

  function createClient() {
    if (sb) return sb;
    if (window.supabase && window.supabase.createClient) {
      try { sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY); }
      catch (e) { sb = null; }
    }
    return sb;
  }

  function withClient(fn) {
    var client = createClient();
    if (client) { fn(client); return; }
    sbWaiters.push(fn);
    if (!withClient.loading) {
      withClient.loading = true;
      var s = document.createElement('script');
      s.src = SUPABASE_CDN;
      s.async = true;
      s.onload = function () {
        createClient();
        var waiters = sbWaiters.slice();
        sbWaiters.length = 0;
        waiters.forEach(function (w) { w(sb); });
      };
      s.onerror = function () {
        var waiters = sbWaiters.slice();
        sbWaiters.length = 0;
        waiters.forEach(function (w) { w(null); });
      };
      document.head.appendChild(s);
    }
  }

  /* ---------------- small helpers ---------------- */
  /* V176_20_MILEAGE_2026_11_22 (Austin, Nov 20-22, 2026): the website
   * estimate form calculates road miles on submit only. The visit fee
   * covers the first 25 road miles from Spring Valley; over 25 miles
   * is $1 a mile past 25. Free Nominatim + OSRM stack, fixed home pin (the
   * v176.6 Nominatim result, lot number stripped), lot-strip retry,
   * Ohio check, per-address cache. A failed lookup falls back to the
   * flat fee and never blocks the submit. The record rides in the
   * estimate's estimate_note. */
  var V176_20_INCLUDED_MILES = 25; /* V176_103_MILEAGE_GRACE_2026_12_05: same 25-mile grace as index.html. */
  var V176_20_SHOP_ORIGIN = { lat: 39.6171906, lng: -84.0088582 };
  function v176_20RoundMiles(m) { var v = Number(m); if (!(v > 0) || !isFinite(v)) return null; return Math.round(v * 10) / 10; }
  function v176_20BaseFee(audience) { return audience === 'business' ? 99.99 : 49.99; } /* V176_251_TECH_BENCH_FEE_MERGE_2026_12_26 */
  function v176_20DispatchFee(audience, miles) {
    var base = v176_20BaseFee(audience);
    var m = v176_20RoundMiles(miles);
    if (!m) return base;
    var over = Math.max(0, m - V176_20_INCLUDED_MILES);
    return Math.round((base + over) * 100) / 100;
  }
  /* V176_21_MILEAGE_GATE_FIX_2026_11_22: approx param + sequential geocode chain below. */
  function v176_20MileageNote(miles, audience, member, approx) {
    var m = v176_20RoundMiles(miles);
    if (member) {
      if (!m) return null;
      return 'Mileage ' + m + ' road miles from Spring Valley; no tech bench fee (ATR One member).';
    }
    if (!m) return 'Mileage could not be calculated for this address; tech bench fee is the flat $' + v176_20BaseFee(audience).toFixed(2) + '. Set the miles by hand if the trip runs over 25 miles.';
    var fee = v176_20DispatchFee(audience, m);
    var over = Math.max(0, m - V176_20_INCLUDED_MILES);
    var tail = over > 0 ? '25 miles included, ' + (Math.round(over * 10) / 10) + ' over at $1 a mile' : 'within the 25 included miles';
    return 'Mileage ' + m + ' road miles from Spring Valley' + (approx ? ', approximate' : '') + ' (' + tail + '); tech bench fee $' + fee.toFixed(2) + ' (travel and check; repair quoted part plus labor).';
  }
  /* V176_112_VERIFIED_MEMBER_FEE_2026_12_08: the success-screen fee text keys off the
     VERIFIED paid-tier membership in customer_memberships — the same query shape as
     index.html v176_110IsPaidAtrMember (latest ACTIVE row, paid tiers only: single,
     family, business, business_plus, business_pro). The guest is found by the email
     on the form, through the same anon customers lookup ensureGuestRecord already
     uses. A missing row, a failed read, a Free tier, or a lookup that takes over
     5 seconds reads as NOT a member, so normal fees apply and submit is never
     blocked. done() fires exactly once. The stored estimates.atr_one value is
     left untouched: the estimate view and Confirm do their own verified read. */
  var V176_112_PAID_TIERS = { single: true, family: true, business: true, business_plus: true, business_pro: true };
  function v176_112IsPaidAtrMember(client, customerId, done) {
    var settled = false;
    function no() { if (!settled) { settled = true; try { done(false); } catch (e) {} } }
    if (!client || !customerId) { no(); return; }
    try {
      client.from('customer_memberships').select('tier').eq('customer_id', customerId).eq('status', 'active').order('started_on', { ascending: false }).limit(1).maybeSingle().then(function (res) {
        if (settled) return; settled = true;
        var tier = (res && !res.error && res.data) ? res.data.tier : null;
        try { done(!!(tier && V176_112_PAID_TIERS[tier])); } catch (e) {}
      }).catch(function () { no(); });
    } catch (e) { no(); }
  }
  function v176_112ResolveEstimateMember(client, email, done) {
    var settled = false;
    var to = setTimeout(function () { if (!settled) { settled = true; try { done(false); } catch (e) {} } }, 5000);
    function finish(v) { if (settled) return; settled = true; clearTimeout(to); try { done(!!v); } catch (e) {} }
    var em = String(email || '').trim().toLowerCase();
    if (!client || !em || em.indexOf('@no-email-on-file.invalid') !== -1) { finish(false); return; }
    try {
      var pattern = em.replace(/([%_\\])/g, '\\$1');
      client.from('customers').select('id').ilike('email', pattern).limit(1).then(function (res) {
        var id = (!res.error && res.data && res.data.length) ? res.data[0].id : null;
        if (!id) { finish(false); return; }
        v176_112IsPaidAtrMember(client, id, finish);
      }).catch(function () { finish(false); });
    } catch (e) { finish(false); }
  }
  function v176_20FeeTextForDisplay(audience, member, miles, failed, approx) {
    if (member) return miles ? 'None \u2014 ATR One member (about ' + miles + ' road miles from Spring Valley)' : 'None \u2014 ATR One member';
    if (miles) return '$' + v176_20DispatchFee(audience, miles).toFixed(2) + ' (' + miles + ' road miles from Spring Valley' + (approx ? ', approximate' : '') + ')';
    return '$' + v176_20BaseFee(audience).toFixed(2) + (failed ? ' (road miles could not be calculated \u2014 flat fee)' : '');
  }
  var v176_20GeoCache = {};
  function v176_20CleanAddress(q) { return String(q || '').replace(/\blot\s*\d+[a-z]?\b/i, '').replace(/\s{2,}/g, ' ').trim(); }
  function v176_20GeocodeCandidates(text) {
    var seen = {};
    var out = [];
    function push(query, approx) {
      query = String(query || '').replace(/\s+/g, ' ').trim();
      if (!query || seen[query]) return;
      seen[query] = true;
      out.push({ query: query, approx: !!approx });
    }
    push(text, false);
    push(v176_20CleanAddress(text), false);
    var parts = String(text || '').split(',');
    var street = (parts[0] || '').trim();
    var noNumber = street.replace(/^\s*\d+[^,\s]*\s+/, '').trim();
    if (noNumber && noNumber !== street) push(noNumber + (parts.length > 1 ? ',' + parts.slice(1).join(',') : ''), true);
    /* V176_137_MILEAGE_25_2026_12_14: ZIP/city fallback — single-line
     * addresses with no commas used to get no locality candidate at all,
     * so one Nominatim miss read as inaccurate location. */
    var zipM = String((typeof text !== 'undefined' ? text : '') || (typeof address !== 'undefined' ? address : '')).match(/\b(4\d{4})(?:-\d{4})?\b/);
    var zip = zipM ? zipM[1] : '';
    if (parts.length >= 2) push(parts.slice(-2).join(',').trim(), true);
    if (zip) { push(street + ', OH ' + zip, true); push('OH ' + zip, true); push(zip, true); }
    return out;
  }
  function v176_20Geocode(text) {
    var key = trim(text).toLowerCase();
    if (!key) return Promise.resolve(null);
    if (v176_20GeoCache[key]) return Promise.resolve(v176_20GeoCache[key]);
    function once(q) {
      return fetch('https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=us&q=' + encodeURIComponent(q), { headers: { 'Accept': 'application/json' } })
        .then(function (r) { return r.json(); })
        .then(function (rows) {
          if (!rows || !rows.length) return null;
          var row = rows.filter(function (r) { return /ohio/i.test(r.display_name || ''); })[0] || rows[0];
          var out = { lat: parseFloat(row.lat), lng: parseFloat(row.lon), label: row.display_name };
          if (!/ohio/i.test(out.label || '')) return null;
          v176_20GeoCache[key] = out;
          return out;
        }).catch(function () { return null; });
    }
    var candidates = v176_20GeocodeCandidates(text);
    var i = 0;
    function next() {
      if (i >= candidates.length) return Promise.resolve(null);
      var cand = candidates[i++];
      return once(cand.query).then(function (g) {
        if (g) { g.approx = cand.approx; return g; }
        return next();
      });
    }
    return next();
  }
  function v176_20Route(a, b) {
    return fetch('https://router.project-osrm.org/route/v1/driving/' + a.lng + ',' + a.lat + ';' + b.lng + ',' + b.lat + '?overview=false')
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || j.code !== 'Ok' || !j.routes || !j.routes.length) return null;
        return { miles: Math.round(j.routes[0].distance / 1609.344 * 10) / 10 };
      }).catch(function () { return null; });
  }
  function v176_20ComputeMiles(address) {
    return new Promise(function (resolve) {
      var settled = false;
      function done(v) { if (!settled) { settled = true; resolve(v); } }
      var to = setTimeout(function () { done({ error: 'timed out' }); }, 15000);
      if (!trim(address)) { clearTimeout(to); done({ error: 'no address' }); return; }
      v176_20Geocode(address).then(function (g) {
        if (!g) { clearTimeout(to); done({ error: 'not found' }); return; }
        v176_20Route(V176_20_SHOP_ORIGIN, { lat: g.lat, lng: g.lng }).then(function (rt) {
          clearTimeout(to);
          if (rt && rt.miles > 0) done({ miles: v176_20RoundMiles(rt.miles), approx: !!g.approx });
          else { var dLat=(g.lat-V176_20_SHOP_ORIGIN.lat)*Math.PI/180, dLng=(g.lng-V176_20_SHOP_ORIGIN.lng)*Math.PI/180, h=Math.sin(dLat/2)*Math.sin(dLat/2)+Math.cos(V176_20_SHOP_ORIGIN.lat*Math.PI/180)*Math.cos(g.lat*Math.PI/180)*Math.sin(dLng/2)*Math.sin(dLng/2); done({ miles: v176_20RoundMiles(3958.8*2*Math.asin(Math.sqrt(h))*1.25), approx: true }); }
        }).catch(function () { clearTimeout(to); done({ error: 'no route' }); });
      }).catch(function () { clearTimeout(to); done({ error: 'not found' }); });
    });
  }
  function trim(v) { return String(v == null ? '' : v).trim(); }

  /* V176_201_PREFERRED_WINDOW_PLAIN_2026_12_21: pure check, wired
     into the service-request submit below. Both blank is fine (staff
     confirm a time with the guest); half a preference or a past day
     is not stored silently. */
  function v176_201WindowError(visitDate, arrivalWindow, todayStr) {
    var d = String(visitDate || '').trim(), w = String(arrivalWindow || '').trim();
    if (!d && !w) return null;
    if (d && !w) return { field: 'arrival_window', message: 'Pick a two-hour window for that day, or clear the day and we will confirm a time with you.' };
    if (!d && w) return { field: 'visit_date', message: 'Pick a day for that window, or clear the window and we will confirm a time with you.' };
    var today = todayStr || (function () { var t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); })();
    if (d < today) return { field: 'visit_date', message: 'That day has already passed. Pick a day coming up, or clear it and we will confirm a time with you.' };
    return null;
  }
  function field(form, name) {
    var el = form.elements[name];
    if (!el) return '';
    if (el.type === 'checkbox') return !!el.checked;
    if (el.length && el[0] && el[0].type === 'radio') {
      for (var i = 0; i < el.length; i++) if (el[i].checked) return el[i].value;
      return '';
    }
    return trim(el.value);
  }

  function joinParts(parts, sep) {
    return parts.map(trim).filter(function (p) { return p !== ''; }).join(sep);
  }

  function fullName(form, firstName, lastName) {
    return joinParts([field(form, firstName), field(form, lastName)], ' ');
  }

  function composeAddress(form, prefix) {
    var stateZip = joinParts([field(form, prefix + '_state'), field(form, prefix + '_zip')], ' ');
    return joinParts([
      field(form, prefix + '_street'),
      field(form, prefix + '_line2'),
      field(form, prefix + '_city'),
      stateZip
    ], ', ');
  }

  /* Lead source: the intake form's "How did you find us?" dropdown
   * (name="lead_source"), composed exactly like script.js's
   * window.atrLeadSource: dropdown value first, then " | ref: <hostname>"
   * for an external referrer, then " | utm: <value>" when a utm_source
   * URL parameter is present. Returns '' when nothing is present; the
   * tickets insert falls back to 'website'.
   * Format: "Google", "Yelp | ref: yelp.com", "Other | utm: fb". */
  function leadSource(form) {
    var parts = [];
    var choice = form ? field(form, 'lead_source') : '';
    if (choice) parts.push(choice);
    var refHost = '';
    try {
      if (document.referrer) refHost = new URL(document.referrer).hostname.replace(/^www\./, '');
    } catch (err) { refHost = ''; }
    if (refHost && refHost !== window.location.hostname) parts.push('ref: ' + refHost);
    var utm = '';
    try { utm = new URLSearchParams(window.location.search).get('utm_source') || ''; } catch (err) { utm = ''; }
    if (utm) parts.push('utm: ' + trim(utm));
    return parts.join(' | ');
  }

  function validEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trim(v));
  }

  function validPhone(v) {
    return String(v || '').replace(/\D/g, '').length >= 10;
  }
  /* ---------------- guest record for every ticket ----------------
   * GUEST_FOR_EVERY_TICKET_2026_11_09 (Austin, Nov 9, 2026):
   * "Everybody that has a ticket made gets a guest." Website
   * submissions used to write tickets with no customer_id at all —
   * the guest record only existed if the person had signed up for
   * an account first. ensureGuestRecord closes that at the source
   * for every form in this file that writes a ticket: given the
   * submission's name / phone / email / address it FINDS the guest
   * (email first, case-insensitive; then phone, digits only, so
   * '(937) 270-5712' and '9372705712' count as the same number) or
   * CREATES the record, and hands back its id for the ticket row.
   * A found record's stored details are never overwritten with the
   * form's. The account_number is a random unused 1-1000, the
   * table's scheme (no generator existed in code before this: the
   * account signup insert omits the column, and the owner's own
   * record fix supplies one explicitly). A guest with no email is
   * created under the standing placeholder
   * '<first-name>@no-email-on-file.invalid' (the Annie precedent —
   * customers.email carries a value on every row on file);
   * placeholders are never matched against, so two different
   * no-email guests can never be merged into one. The promise
   * NEVER rejects and resolves null on any failure: every caller
   * then inserts its ticket exactly as it did before this helper
   * existed, so the guest step can never strand a submission.
   * Only the customers table is touched, where the anon role's
   * select / insert / select-back are the account signup's proven
   * pattern — the tickets inserts stay return=minimal. Shared with
   * the guest chat in index.html as window.atrEnsureGuestRecord
   * (the window.atr* pattern the site already uses). */
  function guestPhoneDigits(p) {
    var d = String(p == null ? '' : p).replace(/\D/g, '');
    if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
    return d;
  }
  function guestPlaceholderEmail(name) {
    var slug = String(name == null ? '' : name).trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, '');
    return (slug || 'guest') + '@no-email-on-file.invalid';
  }
  function guestMatchableEmail(email) {
    var e = trim(email).toLowerCase();
    return (e && e.indexOf('@no-email-on-file.invalid') === -1) ? e : '';
  }
  function ensureGuestRecord(client, person) {
    var email = guestMatchableEmail(person && person.email);
    var phone = guestPhoneDigits(person && person.phone);
    function byEmail() {
      if (!email) return Promise.resolve(null);
      var pattern = email.replace(/([%_\\])/g, '\\$1');
      return client.from('customers').select('id').ilike('email', pattern).limit(1)
        .then(function (res) {
          return (!res.error && res.data && res.data.length) ? res.data[0].id : null;
        })
        .catch(function () { return null; });
    }
    function byPhone() {
      if (!phone || phone.length < 10) return Promise.resolve(null);
      return client.from('customers').select('id, phone').not('phone', 'is', null).limit(1000)
        .then(function (res) {
          if (res.error || !res.data) return null;
          for (var i = 0; i < res.data.length; i++) {
            if (guestPhoneDigits(res.data[i].phone) === phone) return res.data[i].id;
          }
          return null;
        })
        .catch(function () { return null; });
    }
    function pickAccountNumber(tries) {
      var n = 1 + Math.floor(Math.random() * 1000);
      return client.from('customers').select('id').eq('account_number', n).limit(1)
        .then(function (res) {
          if (!res.error && res.data && !res.data.length) return n;
          if (!res.error && res.data && res.data.length && tries < 6) return pickAccountNumber(tries + 1);
          return null;
        })
        .catch(function () { return null; });
    }
    function createGuest() {
      var row = {
        name: (person && person.name) || 'Guest',
        email: email || guestPlaceholderEmail(person && person.name)
      };
      if (person && person.phone) row.phone = person.phone;
      if (person && person.address) row.address = person.address;
      return pickAccountNumber(0).then(function (n) {
        if (n) row.account_number = n;
        return client.from('customers').insert(row).select('id').single()
          .then(function (res) {
            if (!res.error && res.data && res.data.id) return res.data.id;
            /* The record may exist anyway (a double submit raced
             * this insert, or a match the lookups could not see):
             * one more email lookup before giving up — the record
             * existing is what matters, whoever wrote it. */
            return byEmail();
          })
          .catch(function () { return byEmail(); });
      });
    }
    try {
      return byEmail()
        .then(function (id) { return id || byPhone(); })
        .then(function (id) { return id || createGuest(); })
        .then(function (id) {
          if (!id && window.console) console.warn('guest link: no guest record linked for this submission');
          return id || null;
        })
        .catch(function () { return null; });
    } catch (e) {
      if (window.console) console.warn('guest link: lookup failed', e);
      return Promise.resolve(null);
    }
  }
  if (typeof window !== 'undefined') window.atrEnsureGuestRecord = ensureGuestRecord;


  function sanitizeFilename(name) {
    var base = String(name || 'resume').toLowerCase();
    base = base.replace(/[^a-z0-9.\-_]+/g, '-').replace(/-+/g, '-').replace(/^[-.]+/, '');
    return base || 'resume';
  }

  /* ---------------- validation / UI ---------------- */
  function clearErrors(form) {
    form.querySelectorAll('[data-error-for]').forEach(function (el) { el.textContent = ''; });
    form.querySelectorAll('.atr-field-invalid').forEach(function (el) { el.classList.remove('atr-field-invalid'); });
    var box = form.querySelector('.atr-form-error');
    if (box) { box.hidden = true; box.innerHTML = ''; }
  }

  function showFieldError(form, name, msg) {
    var slot = form.querySelector('[data-error-for="' + name + '"]');
    if (slot) slot.textContent = msg;
    var el = form.elements[name];
    if (el && el.classList) el.classList.add('atr-field-invalid');
    if (el && el.length && el[0]) el[0].classList.add('atr-field-invalid');
  }

  function showFormError(form, html) {
    try { form._v17688Flight = false; } catch (e) {} /* V176_88_ESTIMATE_SUCCESS_SCREEN_2026_12_02 */
    var box = form.querySelector('.atr-form-error');
    if (!box) return;
    box.innerHTML = html;
    box.hidden = false;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function dbFailMessage() {
    return 'Something went wrong sending that. Please call or text us at ' +
      '<a href="' + BUSINESS_PHONE_TEL + '">' + BUSINESS_PHONE_DISPLAY + '</a>' +
      ' and we&rsquo;ll take it from there.';
  }

  function setBusy(form, busy) {
    var btn = form.querySelector('[type="submit"]');
    if (!btn) return;
    if (busy) {
      btn.disabled = true;
      btn.setAttribute('data-label', btn.innerHTML);
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sending&hellip;';
    } else {
      btn.disabled = false;
      var label = btn.getAttribute('data-label');
      if (label) btn.innerHTML = label;
    }
  }

  function showSuccess(form, kind, values) {
    try { form._v17688Flight = false; } catch (e) {} /* V176_88_ESTIMATE_SUCCESS_SCREEN_2026_12_02 */
    var wrap = form.closest('[data-form-wrap]') || form.parentNode;
    var success = wrap.querySelector('.atr-success');
    form.hidden = true;
    if (!success) return;
    var msg = success.querySelector('[data-success-msg]');
    if (msg) {
      var first = trim(values.first_name) || 'there';
      var text = {
        'service-request': 'Thanks ' + first + '! Your service request is in. We&rsquo;ll reach out shortly to confirm your appointment.',
        /* V165_ESTIMATE_2026_11_17: the repair branch of the service-request form is an estimate now — nothing is booked until the guest confirms it. */
        'service-estimate': 'Thanks ' + first + '! Your estimate request is in. We&rsquo;ll email your estimate shortly &mdash; nothing is booked until you confirm it.',
        'accessory-request': 'Thanks ' + first + '! We have your accessory request. We will reach out, confirm the exact item and price with you, and bring it with your visit. Nothing is ordered and nothing is charged until you say yes.', /* V176_250_ACCESSORIES_SCOPE_2026_12_26 */
        'checkin': 'Thanks ' + first + '! We have your info. We will reach out next, send your free estimate, and come to you. Nothing is booked and nothing is charged until you accept the estimate.',
        'contact': 'Thanks ' + first + '! Your message is in &mdash; we are on call, and Austin will follow up with you personally.',
        'job-application': 'Thank you for submitting your application. Austin will follow up with you personally.',
        'investors': 'Thanks ' + first + '! Your inquiry is in &mdash; Austin will follow up with you personally.',
        'feedback': 'Thanks for telling us how we did &mdash; feedback like yours helps local folks find us.',
        /* WARRANTY_FORM_2026_11_03 */
        'warranty-request': 'Thanks ' + first + '! Your warranty request is in. Your repair is covered by our 1-year warranty on the parts we supplied, and we&rsquo;ll reach out using your preferred contact method to go over the next steps.'
      }[kind];
      if (text) msg.innerHTML = text;
    }
    success.hidden = false;
    /* SITE_DEADEND_MINORS_2026_10_30: the one-shot forms (Contact, Job
     * Application, Investors, Feedback) get a "send another" action on
     * the success panel that restores a fresh blank form in place — no
     * page reload. Not the service-request panel: its success carries
     * the Square payment step instead. All four forms use native
     * controls only, so form.reset() returns them to their blank
     * load state (star radios and the resume file input included). */
    var againLabel = {
      'accessory-request': 'Send another accessory request', /* V176_250_ACCESSORIES_SCOPE_2026_12_26 */
      'contact': 'Send another message',
      'job-application': 'Submit another application',
      'investors': 'Send another inquiry',
      'feedback': 'Send more feedback',
      /* WARRANTY_FORM_2026_11_03 */
      'warranty-request': 'Submit another warranty request'
    }[kind];
    if (againLabel && !success.querySelector('[data-send-another]')) {
      var againP = document.createElement('p');
      againP.style.marginTop = '1rem';
      var againBtn = document.createElement('button');
      againBtn.type = 'button';
      againBtn.className = 'btn btn-outline';
      againBtn.setAttribute('data-send-another', '');
      againBtn.textContent = againLabel;
      againBtn.addEventListener('click', function () {
        form.reset();
        clearErrors(form);
        success.hidden = true;
        form.hidden = false;
        form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      againP.appendChild(againBtn);
      success.appendChild(againP);
    }
    success.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* V176_88_ESTIMATE_SUCCESS_SCREEN_2026_12_02 (Austin, Dec 2, 2026):
   * a guest who asked for an estimate kept seeing "something went
   * wrong, call or text" after submitting, even when the estimate
   * row had saved — and submitted again and again. Two rules fix
   * it. First, the insert result alone never gets the last word
   * on a doubtful response: v176_88EstimateSaved reads the row
   * back by its own token, so a row that exists means the estimate
   * is in, whatever the insert response looked like. Second, the
   * post-insert email and display steps are best-effort and are
   * guarded, so they can never flip a saved estimate into a
   * failure message. A genuine failure — no row on read-back —
   * still shows the truthful failure message.
   * V176_91_ESTIMATE_PORTAL_INSERT_2026_12_02: the read-back MUST
   * go through the token-gated get_estimate_by_token RPC, the same
   * call the estimate page uses — the anon role has NO select
   * grant or policy on public.estimates (v165 estimates.sql grants
   * anon nothing on the table), so the direct .select() read-back
   * could never succeed and every doubtful insert read as a
   * failure. The RPC is SECURITY DEFINER and anon holds EXECUTE,
   * so it is the only anon read path. The direct select stays
   * only as a fallback for a client without .rpc; it fails closed
   * to cb(false), exactly as before. */
  function v176_88EstimateSaved(client, estRow, cb) {
    function direct() {
      try {
        client.from('estimates').select('id').eq('public_token', estRow.public_token).maybeSingle().then(function (r) {
          cb(!!(r && !r.error && r.data && r.data.id));
        }).catch(function () { cb(false); });
      } catch (e) { cb(false); }
    }
    try {
      if (client.rpc) {
        client.rpc('get_estimate_by_token', { p_token: estRow.public_token }).then(function (r) {
          if (!r.error && r.data && r.data.id) { cb(true); return; }
          direct();
        }).catch(function () { direct(); });
      } else direct();
    } catch (e) { cb(false); }
  }
  function v176_88EstimateOk(form, summary, v) {
    /* V176_136_STAFF_REVIEW_2026_12_14 (Austin, Dec 14, 2026): website submit auto-emails a RECEIVED confirmation only — no accept link yet. Staff review in the portal; staff Confirm we will take it emails the itemized estimate + accept link; guest accepts -> Service Queue ticket + documents. One retry; receipt says honestly whether the received email sent. (Supersedes the v176.135 accept-link-at-submit email.) */
    try {
      var rows = [
        ['Email', summary.email], ['Name', summary.name],
        ['Device', summary.device],
        ["What's wrong", summary.issue]
      ];
      if (summary.guidedRange) rows.push(['Estimate range you were shown', summary.guidedRange]);
      rows.push(['Tech bench fee when confirmed', summary.feeText]);
      rows.push(['Your account', window.location.origin + '/#account']);
      rows.push(['What happens next', 'We received your request and we are reviewing it. Once we confirm we can take it on, we will email your itemized estimate with a link to accept it. Accepting puts your repair in our Service Queue automatically — nothing is booked until you accept.']);
      var send = function () { return sendAlert("We received your estimate request — Austin's Tech Repair Group", rows, 'estimate-received', summary.token); };
      send().then(function (ok) { return ok || send(); }).then(function (ok) {
        summary.emailSent = !!ok;
        try { v176_88ShowEstimate(form, summary); } catch (e4) {}
      }).catch(function () {});
    } catch (e) {}
    try { showSuccess(form, 'service-estimate', v); } catch (e2) {}
    try { v176_88ShowEstimate(form, summary); } catch (e3) {}
  }
  /* V176_112_COPY_ESTIMATE_LINK_2026_12_08: copy the estimate page link — the token
     already on the summary, no new data and no new endpoint. Clipboard write with
     a textarea/execCommand fallback; on failure the button says so plainly and
     the View-your-estimate-page link below it stays the copy path. */
  function v176_112CopyEstimateText(text, btn) {
    var label = 'Copy estimate link';
    function restore() { try { setTimeout(function () { btn.textContent = label; }, 2000); } catch (e) {} }
    function ok() { btn.textContent = 'Link Copied'; restore(); }
    function bad() { btn.textContent = 'Copy did not work — use the link below'; restore(); }
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', '');
        ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        var good = document.execCommand('copy');
        document.body.removeChild(ta);
        if (good) ok(); else bad();
      } catch (e) { bad(); }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(ok, fallback); return; }
    } catch (e) {}
    fallback();
  }
  function v176_88ShowEstimate(form, summary) {
    var wrap = form.closest('[data-form-wrap]') || form.parentNode;
    if (!wrap) return;
    var success = wrap.querySelector('.atr-success');
    if (!success) return;
    var receipt = success.querySelector('[data-estimate-receipt]');
    if (!receipt) return;
    var body = receipt.querySelector('[data-estimate-receipt-body]');
    if (body) {
      var rows = [];
      rows.push(['Device', summary.device]);
      rows.push(["What's wrong", summary.issue]);
      if (summary.guidedRange) rows.push(['Estimate range you were shown', summary.guidedRange]);
      rows.push(['Tech bench fee when confirmed', summary.feeText]);
      if (summary.visitText) rows.push(['Requested visit', summary.visitText]);
      if (summary.address) rows.push(['Service address', summary.address]);
      body.innerHTML = rows.map(function (r) {
        return '<p style="margin:0 0 0.4rem;"><strong>' + escHtml(r[0]) + ':</strong> ' + escHtml(r[1]) + '</p>';
      }).join('') + '<p class="atr-help">' + (summary.emailSent === false ? 'We could not email your confirmation just now — your request is still in, and we will review it and email your itemized estimate once we confirm we can take it on. Questions: call or text (937) 280-6243.' : 'We emailed ' + escHtml(summary.email) + ' to confirm we received your request. We review it next; once we confirm we can take it on, your itemized estimate and accept link come by email. Nothing is booked until you accept it.') + '</p>';
    }
    var link = receipt.querySelector('[data-estimate-link]');
    if (link) link.href = '#estimate/' + summary.token;
    if (!receipt._v17688Wired) {
      receipt._v17688Wired = true;
      receipt._v17688Summary = summary;
      var pdfBtn = receipt.querySelector('[data-estimate-pdf]');
      if (pdfBtn) pdfBtn.addEventListener('click', function () { v176_88PrintEstimate(receipt._v17688Summary); });
      var copyBtn = receipt.querySelector('[data-estimate-copy]');
      if (copyBtn) copyBtn.addEventListener('click', function () { var tok = receipt._v17688Summary ? receipt._v17688Summary.token : null; if (!tok) return; v176_112CopyEstimateText(window.location.origin + '/#estimate/' + tok, copyBtn); });
      var acctBtn = receipt.querySelector('[data-estimate-account]');
      if (acctBtn) acctBtn.addEventListener('click', function () {
        var tok = receipt._v17688Summary ? receipt._v17688Summary.token : null;
        try { if (tok) localStorage.setItem('atr-pending-estimate', tok); } catch (e) {}
        try { if (typeof window.atrClaimPendingEstimate === 'function') window.atrClaimPendingEstimate(); } catch (e2) {}
        window.location.hash = '#account';
      });
    } else {
      receipt._v17688Summary = summary;
    }
    /* The panel itself is unhidden here too, so the receipt stays
       visible even if the shared success routine died partway
       through on this submit. */
    success.hidden = false;
    receipt.hidden = false;
  }
  function v176_88PrintEstimate(summary) {
    if (!summary) return;
    function line(label, val) {
      if (!val) return '';
      return '<p style="margin:0 0 0.4rem;"><strong>' + escHtml(label) + ':</strong> ' + escHtml(val) + '</p>';
    }
    var doc = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
      '<title>Estimate request &mdash; Austin&rsquo;s Tech Repair Group</title></head>' +
      '<body style="font-family:Georgia,serif;color:#2C231A;margin:0;padding:2rem;">' +
      '<h1 style="font-size:1.4rem;margin:0 0 0.25rem;">Austin&rsquo;s Tech Repair Group</h1>' +
      '<p style="margin:0 0 1.5rem;">(937) 280-6243 &middot; austinstechrepairgroup.com</p>' +
      '<h2 style="font-size:1.15rem;margin:0 0 0.75rem;">Your Estimate Request</h2>' +
      line('Name', summary.name) +
      line('Device', summary.device) +
      line("What's wrong", summary.issue) +
      line('Estimate range you were shown', summary.guidedRange) +
      line('Tech bench fee when confirmed', summary.feeText) +
      line('Requested visit', summary.visitText) +
      line('Service address', summary.address) +
      '<p>Your written estimate with the exact price will be emailed to ' + escHtml(summary.email) + '.</p>' +
      '<p>Estimate page: https://austinstechrepairgroup.com/#estimate/' + escHtml(summary.token) + '</p>' +
      '<p>Nothing is booked until you confirm it.</p>' +
      '</body></html>';
    try {
      var w = window.open('', '_blank');
      if (w && w.document) {
        w.document.write(doc);
        w.document.close();
        w.focus();
        setTimeout(function () { try { w.print(); } catch (e) {} }, 300);
        return;
      }
    } catch (e) {}
    try { window.print(); } catch (e2) {}
  }

  /* SITE_PAYSTEP_2026_10_30: fill and reveal the payment-step panel
   * inside the service-request success block. Called only from the
 * real success path of handleServiceRequest (after the ticket
 * insert), never for the honeypot fake success. Display only — nothing here writes data. */
  function showPayStep(form, isOneOnOne, opts) {
    var wrap = form.closest('[data-form-wrap]') || form.parentNode;
    var panel = wrap.querySelector('[data-paystep]');
    if (!panel) return;
    /* PAY_WALL_2026_11_11 (owner, Nov 11, 2026): a virtual booking
       collects NOTHING at booking time. The first hour is paid
       at connect time, at the pay wall on the Virtual One-on-One
       page — the guest clicks their Connect link, types their code,
       and pays to connect. This panel only says that, plainly: the
       booking is saved, nothing is due now, and the first hour at
       connect is non-refundable because it pays for our time and
       effort, even if the issue is not solved. ATR One members are
       never charged (their key covers the session) — the member check
       below still swaps the panel to the covered message.
       V146_AUDIT_2026_11_13: the first hour is the audience rate —
       $24.99 guest, $49.99 business — never a flat $25. */
    var ooPayRate = (opts && opts.business) ? 49.99 : 24.99;
    var ooPayFee = (opts && opts.business) ? 34.99 : 15; /* V176_257_ONEONONE_3999_POINTS_DONE_2026_12_26 */
    if (opts && opts.virtual) {
      panel.innerHTML =
        '<h4>Your Virtual Session Is Booked</h4>' +
        '<p>There is nothing to pay now. When your session time comes, open your Virtual One-on-One page from the link in your booking email, type the code your associate gives you, and you will pay the <strong>$' + ooPayRate.toFixed(2) + '</strong> first hour there to connect. ' +
        'It is <strong>Non-Refundable</strong> &mdash; it pays for our time and effort, even if the issue is not solved. Time after the first hour is $' + ooPayRate.toFixed(2) + ' an hour, and we will always tell you the total first.</p>' +
        ((opts && opts.business)
          ? '<p class="atr-paystep-note" data-voo-join>ATR One Business members get virtual sessions covered &mdash; no payment needed. Ask us about membership when your session starts.</p>'
          : '<p class="atr-paystep-note" data-voo-join>Or get this session free with ATR One &mdash; join for $9.99 and save $15 today. Remote service is included for members. <a href="' + ATR_ONE_JOIN_LINK + '" target="_blank" rel="noopener">Join ATR One</a></p>') +
        '<p class="atr-paystep-note" data-voo-note>ATR One member? Your member key covers virtual sessions &mdash; skip the payment and use your key when your session starts.</p>';
      panel.hidden = false;
      /* CONNECT_MEMBER_KEY_2026_11_10 (owner law, Nov 10, 2026):
         a signed-in PAID ATR One member is never charged here.
         The virtual-session function answers 'mykey' only for a
         signed-in caller with an active paid membership (the free
         tier has no membership rows, so it never answers with a
         key). If the key comes back, swap the whole panel to the
         covered message — no pay step, no pay waiver boxes: the
         member starts at session time with their key, and the
         session-start waiver on the Connect page still gates the
         session itself. Signed-out bookers and non-members hear
         nothing back and keep the panel above, word for word. */
      (function checkMemberKey() {
        var client = createClient();
        function ask(token) {
          try {
            fetch(VIRTUAL_SESSION_URL, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'Authorization': 'Bearer ' + token,
                'apikey': SUPABASE_ANON_KEY
              },
              body: JSON.stringify({ action: 'mykey' })
            }).then(function (r) { return r.json().catch(function () { return null; }); })
              .then(function (j) {
                if (!j || !j.ok || !j.key) return;
                panel.innerHTML =
                  '<h4>You are covered &mdash; no payment needed</h4>' +
                  '<p>Your ATR One membership covers virtual sessions, so there is nothing to pay for this booking. ' +
                  'When your session time comes, open ATRG Connect at the top of your account and use your member key &mdash; it is shown there when you are signed in.</p>' +
                  '<p class="atr-paystep-note">Your booking is saved.</p>';
                panel.hidden = false;
              })
              .catch(function () { /* not a signed-in member: the pay panel stands */ });
          } catch (e) { /* same */ }
        }
        if (client && client.auth && client.auth.getSession) {
          try {
            client.auth.getSession().then(function (res) {
              var t = res && res.data && res.data.session && res.data.session.access_token;
              ask(t || SUPABASE_ANON_KEY);
            }).catch(function () { ask(SUPABASE_ANON_KEY); });
          } catch (e) { ask(SUPABASE_ANON_KEY); }
        } else { ask(SUPABASE_ANON_KEY); }
      })();
      return;
    }
    /* SUPPORT_BOOKING_2026_11_06: a one-on-one booking is always the
       visit-fee tier (no diagnostics) — its panel is the visit-fee
       pattern only: confirm the booking and text the payment link.
       The booked time is settled at the visit.
       V146_AUDIT_2026_11_13: the fee and the hourly rate are the
       audience rates — guest $14.99 + $24.99/hr, business $34.99 +
       $49.99/hr — never a flat $15 / $25. */
    if (isOneOnOne) {
      panel.innerHTML =
        '<h4>One Last Step To Fully Book Your Visit</h4>' +
        '<p>Your visit is fully booked once your $' + ooPayFee.toFixed(2) + ' trip fee is paid. It covers the trip to you, is due at scheduling, and is non-refundable. ' +
        'We will confirm your booking and text you the payment link for that amount &mdash; your one-on-one teaching time ($' + ooPayRate.toFixed(2) + ' an hour) is settled at the visit, so the first hour is $' + (ooPayRate + ooPayFee).toFixed(2) + ' all in and extra hours are $' + ooPayRate.toFixed(2) + '.</p>' +
        '<p class="atr-paystep-note">If you close this page first, your booking is still saved and we will text you the payment link.</p>';
      panel.hidden = false;
      return;
    }
    panel.innerHTML =
      '<h4>One Last Step To Fully Book Your Appointment</h4>' +
      '<p>Your appointment is fully booked once your tech bench fee is paid. ' +
        'The tech bench fee is $49.99 for guests, $99.99 for business &mdash; one fee covers travel to you and checking your device, is due at scheduling, and is non-refundable. ATR One members pay no tech bench fee on covered devices. ' +
        'Repair is quoted up front, part plus labor, before any work starts. '
      'We will confirm your booking and text you the payment link for the amount that applies.</p>' +
      '<p class="atr-paystep-note">If you close this page before paying, your request is still saved ' +
      'and we will text you this payment link &mdash; your appointment is fully booked once the fee is paid.</p>';
    panel.hidden = false;
  }

  /* Honeypot: a hidden field real people never fill.
   * HONEYPOT_FAKESUCCESS_REMOVED_2026_11_04: the old trap faked a
   * success and wrote nothing when the field had any value, but
   * browser autofill can fill it for real people, and on Nov 4, 2026
   * it silently ate the owner's own warranty test submission
   * (success screen, no database row, no alert email). The trap was
   * retired while the Cloudflare human check gated every form.
   * V176_42_NO_HUMAN_CHECKS_2026_11_26 (owner, Nov 26, 2026): the
   * human check is gone outright, so the trap is the only invisible
   * backstop left in this file, reinstated. The field stays
   * off-screen (atr-forms.css .atr-honeypot), tabindex -1,
   * autocomplete off, named "_honey" (no autofill token matches
   * it). A filled field still fakes success and writes nothing;
   * the Nov 4 autofill risk is unchanged and stays recorded here.
   * Server-side rate limiting is staged separately (see the
   * v176.42 report) and is not live in this file. */
  function isSpam(form) {
    try {
      var el = form.elements ? form.elements['_honey'] : null;
      var v = el ? String(el.value || '') : '';
      return v.trim() !== '';
    } catch (e) { return false; }
  }

  /* ---------------- email alert (fire-and-forget) ----------------
   * FORM_ALERTS_INHOUSE_2026_11_05 (Austin, Nov 5, 2026: form email
   * leaves every outside form service - our own forms, our own
   * server, our own backend): the alert is sent by the form-alert
   * Edge Function on the project's own Supabase backend, which
   * mails it through the business's own Zoho SMTP (From the
   * no-reply system mailbox, Reply-To service@). The function
   * picks the recipient from the form key server-side - the
   * browser never names an address. The call carries the project's
   * public anon key as the bearer, the same key the Supabase
   * client above already uses. Runs in parallel with the database
   * insert and is never awaited: the database insert alone decides
   * success or failure. */
  function sendAlert(subject, rows, formKey, token) {
    var clean = rows.map(function (r) {
      return [String(r[0]), r[1] === '' || r[1] == null ? '(not provided)' : String(r[1])];
    });
    var body = { kind: formKey, subject: subject, rows: clean };
    if (token) body.token = token;
    /* V176_135_ESTIMATE_AUTO_FLOW_2026_12_14: return the real result — a swallowed failure left Austin thinking he had to send the link by hand. */
    try {
      return fetch(FORM_ALERT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'Authorization': 'Bearer ' + SUPABASE_ANON_KEY,
          'apikey': SUPABASE_ANON_KEY
        },
        body: JSON.stringify(body)
      }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return !!(r.ok && j && j.ok !== false); }); })
        .catch(function () { return false; });
    } catch (e) { return Promise.resolve(false); }
  }

  function firstInvalid(form, errors) {
    for (var name in errors) {
      if (Object.prototype.hasOwnProperty.call(errors, name)) {
        var el = form.elements[name];
        if (el && el.focus) { el.focus(); return; }
        if (el && el.length && el[0] && el[0].focus) { el[0].focus(); return; }
      }
    }
  }

  function applyErrors(form, errors) {
    var any = false;
    for (var name in errors) {
      if (Object.prototype.hasOwnProperty.call(errors, name)) {
        showFieldError(form, name, errors[name]);
        any = true;
      }
    }
    if (any) firstInvalid(form, errors);
    return any;
  }

  /* V176_109_AUTH_ON_ACCOUNT_2026_12_07 (Austin, Dec 7, 2026): the web-signature collection on the estimate form is removed outright — authorization lives on the account under Documents, never on the estimate. wireSignature / openSignPopup / buildWebSignedAuthorizationHtml / fileWebSignature / dataUrlToBlob and the webSignature state are deleted, not disabled; the submit gates and the storage-upload filing path are gone with them. Nothing in this file writes a signature row. */

  function newEstimateId() { return newTicketId(); }
  function newTicketId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    var d = new Date().getTime();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = (d + Math.random() * 16) % 16 | 0;
      d = Math.floor(d / 16);
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }

    function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* SITE_SIGNEDDOC_2026_10_30: compose the complete signed Repair
   * Authorization as one self-contained HTML document — ATRG header,
   * the customer / phone / device and signing date, the site's own
   * published authorization text (the same #service-agreement
   * .legal-doc markup the signature popup clones at runtime, never a
   * second hand-kept copy), and the signature image affixed in a
   * signature block with the printed name and date. Returns null when
   * the published text cannot be found, so the caller can fall back
   * to the bare signature PNG instead of losing the signing. */
          /* ================= SERVICE REQUEST =================
   * Replicates JotForm "Service Request" 261955946010055 (22 cataloged
   * fields). Writes to public.tickets; source is the composed lead
   * source (see leadSource above), falling back to 'website'.
   * Mapping notes / exceptions (see README.md for the full table):
   *  - Email maps to tickets.customer_email (column added 2026-10-20).
   *  - The JotForm form's built-in "how was your experience" rating
   *    has no tickets column — alert payload only (superseded by the
   *    dedicated feedback table / "How Did We Do" form).
   *  - The "(Dispatch Use Only)" staff checkbox is intentionally NOT
   *    reproduced on the public form.
   *  - JotForm's CAPTCHA is replaced by the honeypot above. */
  function handleServiceRequest(form) {
    /* V176_109_AUTH_ON_ACCOUNT_2026_12_07: no signature wiring — the authorization block is gone from the form. */
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      /* V176_88_ESTIMATE_SUCCESS_SCREEN_2026_12_02: one submit in
         flight at a time — a repeat tap while the first request is
         still out can never stack a second estimate row. */
      if (form._v17688Flight) return;
      clearErrors(form);
      if (isSpam(form)) { showSuccess(form, 'service-request', { first_name: field(form, 'first_name') }); return; }

      var v = {
        first_name: field(form, 'first_name'),
        last_name: field(form, 'last_name'),
        phone: field(form, 'phone'),
        email: field(form, 'email'),
        device_type: field(form, 'device_type'),
        device_info: field(form, 'device_info'),
        repair_needed: field(form, 'repair_needed'),
        problem: field(form, 'problem')
      };

      /* SUPPORT_BOOKING_2026_11_06 (design pivot): the same form, the
         same submit — when the wizard is in One-on-One mode the guided
         selection says so, and this handler writes the [SERVICE]
         ticket instead of a repair ticket. */
      var guidedEarly = window.atrGuidedSelection || null;
      /* V176_147_ESTIMATE_SKIP_PICKING_2026_12_18 */
      var isSkip = !!(guidedEarly && guidedEarly.skipPicking);
      if (isSkip) {
        var skipEl = document.getElementById('sr-skip-describe');
        var skipWords = skipEl ? String(skipEl.value || '').trim() : String(guidedEarly.skipDescribe || '').trim();
        if (skipWords) v.problem = skipWords;
        v.device_type = 'Not sure \u2014 guest skipped picking';
        v.device_info = '';
        v.repair_needed = 'Other / not sure';
      }
      var isOO = !!(guidedEarly && guidedEarly.mode === 'oneonone');
      /* VIRTUAL_ONE_ON_ONE_2026_11_10: the How will we meet? pick,
         carried from the wizard/pane through atrGuidedSelection. */
      var isVirtual = !!(isOO && guidedEarly.ooPlace === 'virtual');

      var errors = {};
      if (!v.first_name) errors.first_name = 'Please enter your first name.';
      if (!v.last_name) errors.last_name = 'Please enter your last name.';
      if (!validPhone(v.phone)) errors.phone = 'Please enter a valid phone number.';
      if (!validEmail(v.email)) errors.email = 'Please enter a valid email address.';
      if (!v.device_type) errors.device_type = 'Please choose a device category.';
      if (isSkip && !v.problem) errors.problem = 'Tell us in your own words what device you have and what is wrong.';
      if (!isOO && !v.repair_needed && !v.problem) errors.problem = 'Tell us what repair you need, or describe the problem.';
      if (isOO && !guidedEarly.serviceKind) errors.problem = 'Please go back to step 2 and pick the kind of one-on-one help you need.';
      /* V176_109_NO_AGREEMENT_BEFORE_AGREE_2026_12_07: the terms and dispatch-acknowledgment gates are gone too — they blocked every mode, one-on-one included. The fee facts are stated in the plain notice on the form; agreement to terms and work authorization are settled at Confirm and in Documents. */
      /* V176_109_NO_AGREEMENT_BEFORE_AGREE_2026_12_07: no agreement gates on the request form — the work-authorization checkbox and the signature requirement are gone. The estimate comes first; terms and work authorization are settled at Confirm and in Documents. */
      /* V176_201_PREFERRED_WINDOW_PLAIN_2026_12_21 (Austin, Dec 21,
         2026): the form asks plainly what day and two-hour window
         works. It stays a preference — staff confirm before anything
         is booked — so leaving both blank never blocks the estimate.
         Picking one without the other, or a day already past, gets a
         plain error instead of silently storing half a preference. */
      var v201WinErr = v176_201WindowError(field(form, 'visit_date'), field(form, 'arrival_window'));
      if (v201WinErr) errors[v201WinErr.field] = v201WinErr.message;
      if (applyErrors(form, errors)) return;

      var address = composeAddress(form, 'address');
      /* REPAIR_FLOW_UPDATE_2026_11_05: the form now collects a visit date + 2-hour arrival window
         instead of an exact time. The stored appointment_at is the window
         START on that date, so the portal timeline keeps working; the
         window itself rides the alert below. The legacy appointment_at
         field is still honored if a cached page submits it. */
      var appointmentRaw = field(form, 'appointment_at');
      var appointmentAt = null;
      if (appointmentRaw) {
        var d = new Date(appointmentRaw);
        if (!isNaN(d.getTime())) appointmentAt = d.toISOString();
      }
      var visitDate = field(form, 'visit_date');
      var arrivalWindow = field(form, 'arrival_window');
      if (!appointmentAt && visitDate) {
        var startHour = { '8:00 AM \u2013 10:00 AM': 8, '10:00 AM \u2013 12:00 PM': 10, '12:00 PM \u2013 2:00 PM': 12, '2:00 PM \u2013 4:00 PM': 14, '4:00 PM \u2013 6:00 PM': 16, '6:00 PM \u2013 8:00 PM': 18 }[arrivalWindow];
        var vd = new Date(visitDate + 'T' + (typeof startHour === 'number' ? String(startHour).padStart(2, '0') : '09') + ':00:00');
        if (!isNaN(vd.getTime())) appointmentAt = vd.toISOString();
      }
      var atrOneCovered = field(form, 'atr_one_covered');
      var issue = v.repair_needed
        ? (v.problem ? v.repair_needed + ' — ' + v.problem : v.repair_needed)
        : v.problem;

      /* SITE_AUDIT_FIXES_2026_10_30: when the customer arrived through
         the guided wizard (steps 1–3), merge their selections in —
         the guided issue and the estimate they were shown lead the
         ticket's issue text, exactly like the retired mini contact
         form did. The ticket id is generated here so the signed
         authorization can be filed against the ticket afterwards
         (the anon role cannot read the row back). */
      var guided = window.atrGuidedSelection || null;
      if (isOO) {
        /* SUPPORT_BOOKING_2026_11_06 ticket contract: the issue leads
           with the [SERVICE] marker the portal and the account split
           read, issue_reason carries the service kind (set on the row
           below), and the composed line carries device/brand/model +
           kind + hours at the pure price, with the visit fee as its
           own segment. The goal text (the form's describe field, fed
           by step 2's "What do you want to get done?") rides along. */
        var brandModel = [guidedEarly.brand, guidedEarly.model].filter(Boolean).join(' ');
        var ooHours = guidedEarly.ooHours || 1;
        /* V146_AUDIT_2026_11_13: the one-on-one price is the audience
           rate, not a hardcoded $25 — guest $24.99/hr + $14.99 visit
           fee, business $49.99/hr + $34.99 visit fee (settled Nov 13,
           2026). guidedEarly.business rides the booking contract from
           script.js (v145), so the ticket text and the staff alert
           carry the same rates the guest was shown. Amounts print with
           two decimals so 3 hours reads $74.97, never $74.7. */
        var ooRate = guidedEarly.business ? 49.99 : 24.99;
        var ooFee = guidedEarly.business ? 34.99 : 15; /* V176_257_ONEONONE_3999_POINTS_DONE_2026_12_26 */
        var ooTime = ooHours * ooRate;
        if (isVirtual) {
          /* VIRTUAL_ONE_ON_ONE_2026_11_10: VIRTUAL leads the service
             segment, plainly, so the portal ticket shows it at a
             glance. No visit-fee segment — the switch is off. The
             ticket still carries the full service address (owner:
             the address stays, in case the session switches to in
             person halfway). */
          issue = '[SERVICE] ' + guidedEarly.serviceKind + ' \u2014 ' + (brandModel || guidedEarly.device || v.device_type) +
            ' \u00b7 VIRTUAL session \u00b7 ' + ooHours + (ooHours === 1 ? ' hour' : ' hours') + ' one-on-one ($' + ooTime.toFixed(2) + ')';
        } else {
          issue = '[SERVICE] ' + guidedEarly.serviceKind + ' \u2014 ' + (brandModel || guidedEarly.device || v.device_type) +
            ' \u00b7 ' + ooHours + (ooHours === 1 ? ' hour' : ' hours') + ' one-on-one ($' + ooTime.toFixed(2) + ' teaching) | Trip fee: $' + ooFee.toFixed(2) + ' | Total all in: $' + (ooTime + ooFee).toFixed(2);
        }
        if (v.problem) issue += ' \u00b7 ' + v.problem;
      } else if (isSkip) {
        issue = 'Guest skipped picking \u2014 tell us in your own words: ' + v.problem;
      } else if (guided && guided.issue) {
        var guidedIssues = (guided.issues && guided.issues.length) ? guided.issues.join(', ') : guided.issue;
        issue = guidedIssues + ' \u2014 ' + issue + ' (Estimate shown: ' + guided.priceRange + ')';
      }
      /* REPAIR_FLOW_UPDATE_2026_11_05: no atr_one column exists on tickets and none is invented —
         the answer (form field first, guided flow as fallback) is recorded
         in the ticket's issue text, where staff see it on the ticket. */
      if (!atrOneCovered && guided && guided.atrOne) atrOneCovered = guided.atrOne;
      if (atrOneCovered) issue = issue + ' (ATR One covered: ' + atrOneCovered + ')';
      /* SERVICES_TWO_PAGES_2026_11_12 (owner, Nov 12, 2026): no ein column exists on tickets and none is invented —
         a business booking's EIN is recorded in the ticket's issue text, where staff see it on the ticket,
         mirroring the ATR One pattern directly above. */
      if (guided && guided.ein) issue = issue + ' (Business EIN: ' + guided.ein + ')';
      var ticketId = newTicketId();

      var row = {
        id: ticketId,
        customer_name: fullName(form, 'first_name', 'last_name'),
        customer_phone: v.phone,
        customer_email: v.email,
        device_type: v.device_type,
        brand: isSkip ? null : (guided && guided.brand ? guided.brand : null),
        model: isSkip ? null : (v.device_info || null),
        issue: issue,
        service_address: address || null,
        contact_method: field(form, 'contact_method') || null,
        appointment_at: appointmentAt,
        serial_imei: field(form, 'serial_imei') || null,
        power_on: field(form, 'power_on') || null,
        backed_up: field(form, 'backed_up') || null,
        prior_repair: field(form, 'prior_repair') || null,
        warranty_status: field(form, 'warranty_status') || null,
        terms_accepted: !!field(form, 'terms_accepted'),
        dispatch_acknowledged: !!field(form, 'dispatch_acknowledged'),
        work_auth_accepted: !!field(form, 'work_auth_accepted'), // V176_109_NO_AGREEMENT_BEFORE_AGREE_2026_12_07: false at request time (no checkbox, no signature); settled later at Confirm / Documents / conversion — never faked true here.
        marketing_opt_in: !!field(form, 'marketing_opt_in'),
        source: leadSource(form) || 'website',
        status: 'New Request / Estimate' /* V176_52: tickets constraint has no 'Awaiting Estimate' (estimates-table value only) */
        // customer_id intentionally omitted: anonymous web submission.
      };

      /* SUPPORT_BOOKING_2026_11_06: the [SERVICE] ticket's status and
         reason. issue_reason is the service kind, verbatim. */
      if (isOO) {
        row.status = 'Support Requested';
        row.issue_reason = guidedEarly.serviceKind;
      }

      setBusy(form, true);
      form._v17688Flight = true; /* V176_88_ESTIMATE_SUCCESS_SCREEN_2026_12_02 */
      if (isOO && isVirtual) {
        /* VIRTUAL_ONE_ON_ONE_2026_11_10: the internal alert keeps the
           same 'service-request' kind (service@), with the trip rows
           swapped for the session rows — How first, so nobody reads
           this as a trip to dispatch. The full service address still
           rides along (owner: it stays). */
        sendAlert('New VIRTUAL one-on-one booking: ' + guidedEarly.serviceKind, [
          ['Name', row.customer_name],
          ['Phone', v.phone],
          ['Email', v.email],
          ['Preferred contact method', row.contact_method],
          ['How', 'Virtual \u2014 on the guest\u2019s screen'],
          ['Service address (on file)', address],
          ['Session date', visitDate],
          ['Session start window (2-hour)', arrivalWindow],
          ['Covered by ATR One', atrOneCovered],
          ['Device', [guidedEarly.device, guidedEarly.brand, guidedEarly.model].filter(Boolean).join(' ')],
          ['Service kind', guidedEarly.serviceKind],
          ['What they want to get done', v.problem],
          ['One-on-one time', ooHours + (ooHours === 1 ? ' hour' : ' hours') + ' \u2014 $' + ooTime.toFixed(2)],
          ['Trip fee', 'None \u2014 virtual session'],
          ['Heard about us', row.source],
          ['Marketing emails opt-in', row.marketing_opt_in ? 'Yes' : 'No']
        ], 'service-request');
        /* VIRTUAL_ONE_ON_ONE_2026_11_10: the guest's own confirmation
           email — a NEW form-alert kind, 'virtual-booking', spec'd
           in the build report as a deploy companion (recipient: the
           guest, from the Email row; From no-reply@, Reply-To
           service@). Fire-and-forget like every alert: until the
           kind is deployed the booking stands on the ticket alone,
           and the pay step tells the guest to keep "the email we
           sent" only after Square opens — the report flags this
           dependency for the publisher. */
        sendAlert('Your Virtual One-on-One is booked', [
          ['Email', v.email],
          ['Name', row.customer_name],
          ['Session date', visitDate],
          ['Session start window', arrivalWindow],
          ['Your Virtual One-on-One page', 'https://austinstechrepairgroup.com/#virtual-oneonone'],
          ['Your code', 'Your associate will give you your code when your session starts.']
        ], 'virtual-booking');
      } else if (isOO) {
        /* SUPPORT_BOOKING_2026_11_06: same form-alert, same existing
           'service-request' kind (routes to service@) — rows carry the
           one-on-one contract with the fee on its own line. */
        sendAlert('New one-on-one booking: ' + guidedEarly.serviceKind, [
          ['Name', row.customer_name],
          ['Phone', v.phone],
          ['Email', v.email],
          ['Preferred contact method', row.contact_method],
          ['Service address', address],
          ['Appointment requested', appointmentAt ? new Date(appointmentAt).toLocaleString() : ''],
          ['Preferred visit date', visitDate],
          ['Arrival window (2-hour)', arrivalWindow],
          ['Covered by ATR One', atrOneCovered],
          ['Device', [guidedEarly.device, guidedEarly.brand, guidedEarly.model].filter(Boolean).join(' ')],
          ['Service kind', guidedEarly.serviceKind],
          ['What they want to get done', v.problem],
          ['One-on-one time', ooHours + (ooHours === 1 ? ' hour' : ' hours') + ' \u2014 $' + ooTime.toFixed(2)],
          ['Trip fee', '$' + ooFee.toFixed(2)],
          ['Total all in', '$' + (ooTime + ooFee).toFixed(2) + ' (first hour $' + (ooRate + ooFee).toFixed(2) + ', extra hours $' + ooRate.toFixed(2) + ')'],
          ['Heard about us', row.source],
          ['Marketing emails opt-in', row.marketing_opt_in ? 'Yes' : 'No']
        ], 'service-request');
      } else {
      sendAlert('New service estimate request: ' + v.device_type + ' – ' + (v.repair_needed || 'Service estimate'), [
          ['Name', row.customer_name],
          ['Phone', v.phone],
          ['Email', v.email],
          ['Preferred contact method', row.contact_method],
          ['Service address', address],
          ['Status', 'Estimate requested — no appointment booked, no fee charged yet'],
          ['Preferred visit date', visitDate],
          ['Arrival window (2-hour)', arrivalWindow],
          ['Covered by ATR One', atrOneCovered],
          ['Device category', v.device_type],
          ['Device information', v.device_info],
          ['Repair needed', v.repair_needed],
          ['Describe the problem', v.problem],
          ['Serial Number / IMEI', row.serial_imei],
          ['Does it power on?', row.power_on],
          ['Is it backed up?', row.backed_up],
          ['Has it been repaired before?', row.prior_repair],
          ['Under manufacturer warranty?', row.warranty_status],
          ['Heard about us', row.source],
          ['Marketing emails opt-in', row.marketing_opt_in ? 'Yes' : 'No'],
          ['Guided estimate shown', isSkip ? 'None \u2014 guest skipped picking, send estimate after reading' : (guided ? guided.priceRange : '')]
        ], 'service-request');
      }

      withClient(function (client) {
        if (!client) { setBusy(form, false); showFormError(form, dbFailMessage()); return; }
        // No .select() — see the return=minimal note at the top of this file.
        /* GUEST_FOR_EVERY_TICKET_2026_11_09: find-or-create the
         * guest record first and link it on the row; on any
         * guest-step failure the ticket inserts exactly as it did
         * before (no customer_id), so a booking can never be
         * stranded by the guest step. */
        var doInsert = function () {
        if (!isOO) {
          /* V165_ESTIMATE_2026_11_17 (Austin, Nov 17, 2026): estimate-first — a repair request from the website becomes an ESTIMATE, never a ticket and never a queue entry. No appointment is booked, no visit fee is charged, no account is made or offered here: the guest gets the estimate by email, and the account is made only when they tap the link in it. No signature is collected on the form; authorization lives on the account under Documents (v176.109). */
          var estAudience = (guidedEarly && guidedEarly.business) ? 'business' : 'guest';
          /* V176_92_ITEMIZED_ESTIMATE_2026_12_02 (live test, Dec 2, 2026): a signed-out guest submission stored audience 'business' with the $34.99 fee, because the wizard flag rides a session flag a much earlier business tap can leave set, and the Request-an-estimate bar bypasses the Services chooser. The stored audience follows the signed-in account first, then the remembered chooser pick, then the wizard flag — a stale flag never overrides a guest account or a guest pick. Default is guest. */
          try {
            var v176_92acct = (typeof window.atrAccountType === 'string') ? window.atrAccountType : null;
            var v176_92rem = null; try { v176_92rem = localStorage.getItem('atrAudience'); } catch (e92a) {}
            if (v176_92acct === 'business') estAudience = 'business';
            else if (v176_92acct === 'guest') estAudience = 'guest';
            else if (v176_92rem === 'guest' || v176_92rem === 'business') estAudience = v176_92rem;
          } catch (e92b) {}
          var estNoteBase = isSkip ? 'Guest skipped picking. We will read this and send your estimate. No instant price shown.' : (guided && guided.priceRange ? ('Guided estimate shown: ' + guided.priceRange) : null);
          /* V176_112_VERIFIED_MEMBER_FEE_2026_12_08: the fee text and mileage note below
             take the VERIFIED membership (v176_112ResolveEstimateMember), not the
             self-declared Yes/No/Not sure coverage answer on the form and not a
             hardcoded non-member. The stored atr_one value keeps the guest's
             answer; the verified read governs only what this success screen
             quotes. Supersedes the v176.20 note that treated every website
             estimate as a non-member. */
          /* V176_30_ONE_BUTTON_ESTIMATE_2026_11_23: the website estimate
             carries the triage answers as v176_30 segments (composer-only
             mirror of portal.js v176_30IntakeNote — the portal parser
             reads them back at conversion). The window already rides
             preferred_date / preferred_window. */
          function v176_30WebsiteTriage(r) {
            var parts = [];
            function add(key, v) { if (v != null && String(v).trim() !== '') parts.push(key + ': ' + String(v).trim()); }
            add('powers-on', r.power_on);
            add('backed-up', r.backed_up);
            add('prior', r.prior_repair);
            add('warranty', r.warranty_status);
            add('serial', r.serial_imei);
            return parts.join('; ');
          }
          function v176_20GoEstimate(note, miles, failed, approx, member) {
            var estRow = {
              id: newEstimateId(), public_token: newEstimateId(),
              customer_id: null, ticket_id: null,
              audience: estAudience,
              name: row.customer_name, contact_name: null,
              phone: v.phone, email: v.email, service_address: address || null,
              device_type: v.device_type, brand: isSkip ? null : (guided && guided.brand ? guided.brand : null), model: isSkip ? null : (v.device_info || null),
              issue: issue, estimate_amount: (!isSkip && guided && typeof guided.price === 'number' && isFinite(guided.price) && guided.price > 0) ? Math.round(guided.price * 100) / 100 : null, /* V176_92_ITEMIZED_ESTIMATE_2026_12_02 (live test, Dec 2, 2026): the guided single price the guest was shown (guided.price, set only when the combined estimate is one number) is stored, so the estimate page shows it instead of $0.00. A range-only guided estimate keeps null — the page shows the range text from the note instead of inventing a figure. */
              estimate_note: [estNoteBase, note, v176_30WebsiteTriage(row), '[[ATRG-REVIEW pending]]'].filter(Boolean).join(' '), /* V176_136_STAFF_REVIEW_2026_12_14 (Austin, Dec 14, 2026): website estimate waits for staff review before the guest gets the accept link. Marker rides estimate_note (status constraint allows only Awaiting Estimate/Accepted/Declined); staff Confirm flips it to confirmed and only then emails the itemized accept link. */
              atr_one: atrOneCovered || '',
              status: 'Awaiting Estimate', source: leadSource(form) || 'website',
              terms_accepted: !!field(form, 'terms_accepted'),
              work_auth_accepted: !!field(form, 'work_auth_accepted'),
              preferred_date: visitDate || null, preferred_window: arrivalWindow || null
            };
            /* V176_88_ESTIMATE_SUCCESS_SCREEN_2026_12_02: success is
               decided by the insert result AND, on any doubt, by a
               read-back of the row itself (see v176_88EstimateSaved).
               Post-insert display and email steps are best-effort and
               can never turn a saved estimate into a failure message. */
            var v176_88Summary = {
              name: row.customer_name, email: v.email, phone: v.phone,
              device: [estRow.device_type, estRow.brand, estRow.model].filter(Boolean).join(' '),
              issue: issue, guidedRange: isSkip ? '' : ((guided && guided.priceRange) || ''),
              feeText: v176_20FeeTextForDisplay(estAudience, !!member, miles, failed, approx),
              visitText: [visitDate, arrivalWindow].filter(Boolean).join(' · '),
              address: address || '', token: estRow.public_token
            };
            function v176_88Finish(saved) {
              setBusy(form, false);
              if (saved) v176_88EstimateOk(form, v176_88Summary, v);
              else showFormError(form, dbFailMessage());
            }
            client.from('estimates').insert(estRow).then(function (res) {
              if (res && !res.error) { v176_88Finish(true); return; }
              v176_88EstimateSaved(client, estRow, v176_88Finish);
            }).catch(function () { v176_88EstimateSaved(client, estRow, v176_88Finish); });
          }
          v176_112ResolveEstimateMember(client, v.email, function (v176_112isMember) {
            v176_20ComputeMiles(address || '').then(function (r) {
              if (r && r.miles > 0) v176_20GoEstimate(v176_20MileageNote(r.miles, estAudience, v176_112isMember, r.approx), r.miles, false, r.approx, v176_112isMember);
              else v176_20GoEstimate(v176_20MileageNote(null, estAudience, v176_112isMember), null, true, false, v176_112isMember);
            });
          });
          return;
        }
        client.from('tickets').insert(row).then(function (res) {
          setBusy(form, false);
          if (res.error) { showFormError(form, dbFailMessage()); return; }
          /* V176_109_AUTH_ON_ACCOUNT_2026_12_07: no signature filing — show success. The ticket insert above is the record that decides success. */
          var afterInsert = function () {
            showSuccess(form, 'service-request', v);
            /* SITE_PAYSTEP_2026_10_30: route the customer to Square
               to pay the visit fee. The ticket insert already
               decided success.
               SUPPORT_BOOKING_2026_11_06: one-on-one bookings get the
               $15-tier panel (no Square link for that tier). */
            /* VIRTUAL_ONE_ON_ONE_2026_11_10: a virtual booking's pay
               step needs the ticket + guest for the Square hand-off. */
            /* V146_AUDIT_2026_11_13: the pay-step panel is audience-aware —
               a business one-on-one pays the business rate, not the guest
               one. guidedEarly.business rides the booking contract from
               script.js (v145). The repair branch takes no opts and is
               V162_PRICE_WORDING_2026_11_17: the repair branch now states the settled fees and texts
               the payment link — the $36.32 Square button is retired
               (see showPayStep). */
            showPayStep(form, isOO, { virtual: !!isVirtual, ticketId: ticketId, email: v.email, name: row.customer_name, business: !!(guidedEarly && guidedEarly.business) });
            /* ATRONE_QR_2026_11_05: one-time create-a-password offer for
               guests, so this repair lands in an account they can track.
               The account module in index.html owns the offer and
               decides who sees it — signed-in customers never do.
               Best-effort like the alert email: the ticket insert above
               already decided success. SUPPORT_BOOKING_2026_11_06: routed
               through the one shared helper so every booking path offers
               it the same way. */
            offerSignupAfterSubmit(v, row);
          };
          /* V176_109_AUTH_ON_ACCOUNT_2026_12_07: no signature is collected or filed from the form anywhere — authorization lives on the account under Documents. The old fileWebSignature filing path (storage upload + ticket_documents row) is removed outright; every submission goes straight to the success path. */
          afterInsert();
        }).catch(function () {
          setBusy(form, false);
          showFormError(form, dbFailMessage());
        });
        };
        if (!isOO) { doInsert(); /* V165_ESTIMATE_2026_11_17: no guest record at estimate creation — the account is made only when the guest taps the link in their estimate email. */ }
        else ensureGuestRecord(client, { name: row.customer_name, email: v.email, phone: v.phone, address: address }).then(function (guestId) {
          if (guestId) row.customer_id = guestId;
          doInsert();
        }, doInsert);
      });
    });
  }

  /* One shared post-submit account offer for every booking path
   * (repair + support) — a single call site by design. */
  function offerSignupAfterSubmit(v, row) {
    if (window.atrOfferAccountSignup) {
      try { window.atrOfferAccountSignup({ email: v.email, name: row.customer_name, phone: v.phone }); } catch (e) {}
    }
  }


  /* ================= SIMPLE INTAKE (v176.230) =================
   * Austin, Dec 24, 2026: site simple, take their info, done.
   * Initial intake only — ATRG comes to the guest (house calls).
   * Name, phone, email optional, device, what is wrong, preferred
   * contact. With an email it lands as an estimate awaiting staff
   * review (Jobs > Estimates, same marker/route as the detailed
   * builder, received-email confirmation). Without an email it
   * lands as a lead (Jobs > Leads; leads has no email column).
   * Staff alert either way on the existing service-request kind.
   * No account, no address, no documents, no payment here. */
  function handleCheckin(form) {
    /* V176_233_FAMILY_INTAKE_2026_12_26: show the optional
     * their-name field only when arranging for someone else. */
    try {
      var forWrap = form.querySelector('#ci-for-name-wrap');
      var forRadios = form.elements['for_who'];
      var syncForWho = function () {
        if (!forWrap) return;
        forWrap.hidden = field(form, 'for_who') !== 'For a family member or someone I help';
      };
      if (forRadios && forRadios.length) {
        for (var fi = 0; fi < forRadios.length; fi++) forRadios[fi].addEventListener('change', syncForWho);
      }
      syncForWho();
    } catch (eFor) {}
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form._v230Flight) return;
      clearErrors(form);
      var v = {
        name: field(form, 'name'),
        first_name: field(form, 'name').split(/\s+/)[0],
        phone: field(form, 'phone'),
        email: field(form, 'email'),
        device: field(form, 'device'),
        problem: field(form, 'problem'),
        contact_method: field(form, 'contact_method') || 'Text message',
        for_who: field(form, 'for_who') || 'For me',
        for_name: field(form, 'for_name')
      };
      if (isSpam(form)) { showSuccess(form, 'checkin', v); return; }
      var errors = {};
      if (!v.name) errors.name = 'Please enter your name.';
      if (!validPhone(v.phone)) errors.phone = 'Please enter a valid phone number.';
      if (v.email && !validEmail(v.email)) errors.email = 'That email address does not look right. Fix it, or leave it blank.';
      if (!v.device) errors.device = 'Tell us what device it is. Example: iPhone 13, PS5, Dell laptop.';
      if (!v.problem) errors.problem = 'Tell us in your own words what is wrong.';
      if (v.contact_method === 'Email' && !v.email) errors.email = 'You picked Email Me, so we need your email. Or pick Text Me or Call Me.';
      if (applyErrors(form, errors)) return;

      var forFamily = v.for_who === 'For a family member or someone I help';
      var familyLine = forFamily
        ? 'Arranged by ' + v.name + ' for ' + (v.for_name || 'a family member or someone they help') + '. Reach out to ' + v.name + ' first and keep them in the loop.'
        : '';
      var issue = (familyLine ? familyLine + ' ' : '') + v.device + ' — ' + v.problem;
      setBusy(form, true);
      form._v230Flight = true;
      sendAlert('New visit request (simple intake): ' + v.device, [
        ['Name', v.name],
        ['Phone', v.phone],
        ['Email', v.email],
        ['Preferred contact method', v.contact_method],
        ['Device', v.device],
        ['What is wrong', v.problem],
        ['Who this is for', forFamily ? (v.for_name ? v.for_who + ' — ' + v.for_name : v.for_who) : 'For me'],
        ['Status', 'Simple intake — no appointment booked, no fee charged yet. We come to the guest.']
      ], 'service-request');

      withClient(function (client) {
        if (!client) { form._v230Flight = false; setBusy(form, false); showFormError(form, dbFailMessage()); return; }
        function done(ok) {
          form._v230Flight = false; setBusy(form, false);
          if (ok) showSuccess(form, 'checkin', v);
          else showFormError(form, dbFailMessage());
        }
        if (v.email) {
          var audience = 'guest';
          try {
            if (window.atrAccountType === 'business') audience = 'business';
            else if (localStorage.getItem('atrAudience') === 'business' && window.atrAccountType !== 'guest') audience = 'business';
          } catch (e2) {}
          var estRow = {
            id: newEstimateId(), public_token: newEstimateId(),
            customer_id: null, ticket_id: null,
            audience: audience,
            name: v.name, contact_name: null,
            phone: v.phone, email: v.email, service_address: null,
            device_type: v.device, brand: null, model: null,
            issue: issue, estimate_amount: null,
            estimate_note: 'Simple intake (Request a Visit). Preferred contact: ' + v.contact_method + '.' + (familyLine ? ' ' + familyLine : '') + ' No instant price shown — staff review and send the estimate. [[ATRG-REVIEW pending]]',
            atr_one: '',
            status: 'Awaiting Estimate', source: 'website',
            terms_accepted: false, work_auth_accepted: false,
            preferred_date: null, preferred_window: null
          };
          client.from('estimates').insert(estRow).then(function (res) {
            if (res && !res.error) {
              var rows = [
                ['Email', v.email], ['Name', v.name],
                ['Device', v.device], ["What's wrong", v.problem],
                ['What happens next', 'We received your request and we are reviewing it. We will reach out, send your itemized estimate with a link to accept it, and come to you. Nothing is booked until you accept.']
              ];
              var send = function () { return sendAlert("We received your request — Austin's Tech Repair Group", rows, 'estimate-received', estRow.public_token); };
              send().then(function (ok) { return ok || send(); }).catch(function () {});
              done(true); return;
            }
            v176_88EstimateSaved(client, estRow, done);
          }).catch(function () { v176_88EstimateSaved(client, estRow, done); });
        } else {
          var leadRow = {
            name: v.name,
            phone: v.phone,
            need: 'Visit request — ' + issue + ' (Preferred contact: ' + v.contact_method + ')',
            source: 'Website',
            notes: 'Simple intake (Request a Visit), no email given. Preferred contact: ' + v.contact_method + '.' + (familyLine ? ' ' + familyLine : ''),
            status: 'New'
          };
          client.from('leads').insert(leadRow).then(function (res) {
            done(!(res && res.error));
          }).catch(function () { done(false); });
        }
      });
    });
  }

  /* ================= CONTACT =================
   * Simple "send us a message" form. Lands in public.leads
   * (V176_54, Austin Nov 27, 2026: contact messages go to Leads
   * and must NEVER auto-enter the Service Queue — the queue
   * renders every tickets row, so no tickets status literal can
   * keep a contact message out of it; carried into v176.56).
   * Leads columns: name, phone, need = the message body,
   * source 'Website' (the Leads panel's source vocabulary),
   * notes carries the reply email (leads has no email column),
   * status 'New'. No guest record is made or linked here: leads
   * are people who reached out but are not guests yet. */
  function handleContact(form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearErrors(form);
      if (isSpam(form)) { showSuccess(form, 'contact', { first_name: field(form, 'name') }); return; }

      var v = {
        name: field(form, 'name'),
        first_name: field(form, 'name').split(/\s+/)[0],
        phone: field(form, 'phone'),
        email: field(form, 'email'),
        message: field(form, 'message')
      };

      var errors = {};
      if (!v.name) errors.name = 'Please enter your name.';
      if (!v.message) errors.message = 'Please write a short message.';
      if (v.email && !validEmail(v.email)) errors.email = 'That email address doesn&rsquo;t look right.';
      if (v.phone && !validPhone(v.phone)) errors.phone = 'Please enter a valid phone number.';
      if (!v.email && !v.phone) errors.email = 'Give us an email or a phone number so we can reply.';
      if (applyErrors(form, errors)) return;

      /* V176_54: the row is a leads row, not a tickets row. The
       * Service Queue renders every tickets row, so a tickets
       * insert auto-enters the queue. phone is '' when only an
       * email was given (leads.phone is NOT NULL; the panel
       * hides a blank phone). notes carries the reply email. */
      var row = {
        name: v.name,
        phone: v.phone || '',
        need: v.message,
        source: 'Website',
        notes: v.email ? 'Email: ' + v.email : null,
        status: 'New'
      };

      setBusy(form, true);
      sendAlert('New contact message from the website', [
        ['Name', v.name],
        ['Phone', v.phone],
        ['Email', v.email],
        ['Message', v.message]
      ], 'contact');

      withClient(function (client) {
        if (!client) { setBusy(form, false); showFormError(form, dbFailMessage()); return; }
        // No .select() — see the return=minimal note at the top of this file.
        client.from('leads').insert(row).then(function (res) {
          setBusy(form, false);
          if (res.error) { showFormError(form, dbFailMessage()); return; }
          showSuccess(form, 'contact', v);
        }).catch(function () {
          setBusy(form, false);
          showFormError(form, dbFailMessage());
        });
      });
    });
  }

  /* ================= JOB APPLICATION =================
   * Replicates JotForm "Job Application" 262347488023056 (15 cataloged
   * fields). Resume uploads FIRST to the private 'resumes' storage
   * bucket, then the application row is inserted into
   * public.job_applications with resume_url = the storage path.
   * Mapping exceptions (see README.md):
   *  - Current Address maps to job_applications.address (added 2026-10-20).
   *  - Education column combines level + field of study.
   *  - Recent employer column combines employer + job title.
   *  - cover_notes combines relevant experience + cover letter. */
  function handleJobApplication(form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearErrors(form);
      if (isSpam(form)) { showSuccess(form, 'job-application', { first_name: field(form, 'first_name') }); return; }

      var v = {
        first_name: field(form, 'first_name'),
        last_name: field(form, 'last_name'),
        email: field(form, 'email'),
        phone: field(form, 'phone'),
        position: field(form, 'position'),
        education: field(form, 'education'),
        field_of_study: field(form, 'field_of_study'),
        recent_employer: field(form, 'recent_employer'),
        job_title: field(form, 'job_title'),
        employment_dates: field(form, 'employment_dates'),
        experience: field(form, 'experience'),
        reference_name: field(form, 'reference_name'),
        reference_contact: field(form, 'reference_contact'),
        cover_notes: field(form, 'cover_notes')
      };

      var errors = {};
      if (!v.first_name) errors.first_name = 'Please enter your first name.';
      if (!v.last_name) errors.last_name = 'Please enter your last name.';
      if (!validEmail(v.email)) errors.email = 'Please enter a valid email address.';
      if (v.phone && !validPhone(v.phone)) errors.phone = 'Please enter a valid phone number.';
      if (!v.position) errors.position = 'Please choose the position you are applying for.';

      var fileInput = form.querySelector('input[type="file"][name="resume"]');
      var file = fileInput && fileInput.files && fileInput.files.length ? fileInput.files[0] : null;
      if (file && file.size > MAX_RESUME_BYTES) {
        errors.resume = 'That file is over 10 MB. Please upload a smaller resume.';
      }
      if (applyErrors(form, errors)) return;

      var address = composeAddress(form, 'address');
      var educationFull = joinParts([v.education, v.field_of_study], ' — ');
      var employerFull = joinParts([v.recent_employer, v.job_title], ' — ');
      var notesParts = [];
      if (v.experience) notesParts.push('Relevant experience:\n' + v.experience);
      if (v.cover_notes) notesParts.push('Cover letter / additional information:\n' + v.cover_notes);

      setBusy(form, true);
      withClient(function (client) {
        if (!client) { setBusy(form, false); showFormError(form, dbFailMessage()); return; }

        var finish = function (resumePath) {
          var row = {
            full_name: fullName(form, 'first_name', 'last_name'),
            email: v.email,
            phone: v.phone || null,
            position: v.position,
            education: educationFull || null,
            recent_employer: employerFull || null,
            employment_dates: v.employment_dates || null,
            reference_name: v.reference_name || null,
            reference_contact: v.reference_contact || null,
            address: address || null,
            resume_url: resumePath || null,
            cover_notes: notesParts.length ? notesParts.join('\n\n') : null
            // status intentionally omitted: DB default 'New' applies.
          };

          sendAlert('New job application: ' + v.position, [
            ['Name', row.full_name],
            ['Email', v.email],
            ['Phone', v.phone],
            ['Current address', address],
            ['Position applying for', v.position],
            ['Highest level of education', educationFull],
            ['Most recent employer', employerFull],
            ['Employment dates', v.employment_dates],
            ['Relevant experience', v.experience],
            ['Reference name', v.reference_name],
            ['Reference contact', v.reference_contact],
            ['Resume', resumePath ? 'Uploaded (storage path: ' + resumePath + ')' : 'Not provided'],
            ['Cover letter / additional info', v.cover_notes]
          ], 'job-application');

          // No .select() — see the return=minimal note at the top of this file.
          client.from('job_applications').insert(row).then(function (res) {
            setBusy(form, false);
            if (res.error) { showFormError(form, dbFailMessage()); return; }
            showSuccess(form, 'job-application', v);
          }).catch(function () {
            setBusy(form, false);
            showFormError(form, dbFailMessage());
          });
        };

        if (file) {
          var path = 'applications/' + Date.now() + '-' + sanitizeFilename(file.name);
          client.storage.from('resumes').upload(path, file, { cacheControl: '3600', upsert: false })
            .then(function (res) {
              if (res.error) {
                setBusy(form, false);
                showFieldError(form, 'resume', 'We couldn&rsquo;t upload that file. Try a PDF under 10 MB, or apply without it.');
                showFormError(form, dbFailMessage());
                return;
              }
              finish(path);
            })
            .catch(function () {
              setBusy(form, false);
              showFormError(form, dbFailMessage());
            });
        } else {
          finish(null);
        }
      });
    });
  }

  /* ================= INVESTORS =================
   * Replicates JotForm "Investors connect" 262354967610058 (8 cataloged
   * fields). Writes to public.investor_inquiries.
   * Mapping exceptions (see README.md): Company Name maps to
   * company_name and the "Connect me" consent checkbox maps to
   * consent_contact (both columns added 2026-10-20).
   * The JotForm form collects no phone number, so phone stays null. */
  function handleInvestors(form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearErrors(form);
      if (isSpam(form)) { showSuccess(form, 'investors', { first_name: field(form, 'first_name') }); return; }

      var v = {
        first_name: field(form, 'first_name'),
        last_name: field(form, 'last_name'),
        company: field(form, 'company'),
        investor_type: field(form, 'investor_type'),
        amount: field(form, 'amount_usd'),
        email: field(form, 'email'),
        focus: field(form, 'focus'),
        message: field(form, 'message')
      };

      var errors = {};
      if (!v.first_name) errors.first_name = 'Please enter your first name.';
      if (!v.last_name) errors.last_name = 'Please enter your last name.';
      if (!validEmail(v.email)) errors.email = 'Please enter a valid email address.';
      if (!field(form, 'connect_opt_in')) errors.connect_opt_in = 'Please check the box so we can connect with you.';
      if (applyErrors(form, errors)) return;

      var amount = v.amount === '' ? null : parseFloat(v.amount);
      if (amount !== null && (isNaN(amount) || amount < 0)) amount = null;

      var row = {
        full_name: fullName(form, 'first_name', 'last_name'),
        email: v.email,
        phone: null,
        company_name: v.company || null,
        consent_contact: !!field(form, 'connect_opt_in'),
        investor_type: v.investor_type || null,
        amount_usd: amount,
        focus: v.focus || null,
        message: v.message || null
        // status intentionally omitted: DB default 'New' applies.
      };

      setBusy(form, true);
      sendAlert('New investor inquiry from the website', [
        ['Name', row.full_name],
        ['Company', v.company],
        ['Investor type', v.investor_type],
        ['Amount willing to invest (USD)', v.amount],
        ['Email', v.email],
        ['Investment focus / interest', v.focus],
        ['Message / background', v.message]
      ], 'investors');

      withClient(function (client) {
        if (!client) { setBusy(form, false); showFormError(form, dbFailMessage()); return; }
        // No .select() — see the return=minimal note at the top of this file.
        client.from('investor_inquiries').insert(row).then(function (res) {
          setBusy(form, false);
          if (res.error) { showFormError(form, dbFailMessage()); return; }
          showSuccess(form, 'investors', v);
        }).catch(function () {
          setBusy(form, false);
          showFormError(form, dbFailMessage());
        });
      });
    });
  }

  /* ================= FEEDBACK — "HOW DID WE DO" =================
   * Native replacement for the JotForm "How Did We Do Today?" form
   * (its field list was never cataloged — see inventory §2.4). Writes
   * to public.feedback: 1–5 rating, overall experience, would-recommend,
   * comments. Designed to be the link target of the Google-review
   * request email; the success panel also carries the Google review
   * link used elsewhere on the site. */
  function handleFeedback(form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearErrors(form);
      if (isSpam(form)) { showSuccess(form, 'feedback', {}); return; }

      var v = {
        customer_name: field(form, 'customer_name'),
        customer_email: field(form, 'customer_email'),
        rating: field(form, 'rating'),
        experience: field(form, 'experience'),
        would_recommend: field(form, 'would_recommend'),
        comments: field(form, 'comments')
      };

      /* V176_70_HUB_WEBSITE_FEEDBACK_2026_11_29 (Austin, Nov 29, 2026):
       * the Guest/Business Hub feedback spot asks about the WEBSITE,
       * not the repair: three Yes/No questions (easy to use, found
       * everything needed, good experience) on fields the public
       * #review form does not carry (website_easy / website_found /
       * website_good). They are read ONLY when present in the form, so
       * the public form behaves exactly as before. public.feedback has
       * no columns for the three answers, so they are stored as a
       * labelled prefix on comments — the one field that already
       * carries free text — and experience / would_recommend stay null
       * for website rows instead of being misused: reusing
       * would_recommend would paint a false "Recommends: Yes" badge on
       * the staff Feedback panel. Structured per-question columns
       * would need a schema addition; see VERIFICATION.md gap note. */
      var hasWebsiteQs = !!(form.elements['website_easy'] || form.elements['website_found'] || form.elements['website_good']);
      var w = {
        easy: field(form, 'website_easy'),
        found: field(form, 'website_found'),
        good: field(form, 'website_good')
      };

      var errors = {};
      if (!v.rating) errors.rating = 'Please tap a star rating.';
      if (v.customer_email && !validEmail(v.customer_email)) errors.customer_email = 'That email address doesn&rsquo;t look right.';
      if (hasWebsiteQs) {
        if (!w.easy) errors.website_easy = 'Please tell us if the website was easy to use.';
        if (!w.found) errors.website_found = 'Please tell us if you found everything you needed.';
        if (!w.good) errors.website_good = 'Please tell us if you had a good experience.';
      } else {
        if (!v.would_recommend) errors.would_recommend = 'Please tell us if you&rsquo;d recommend us.';
      }
      if (applyErrors(form, errors)) return;

      var ratingNum = parseInt(v.rating, 10);
      var commentsText = v.comments || null;
      if (hasWebsiteQs) {
        var prefix = 'Website feedback \u2014 Easy to use: ' + (w.easy || 'not answered') + '. Found everything you needed: ' + (w.found || 'not answered') + '. Good experience: ' + (w.good || 'not answered') + '.';
        commentsText = commentsText ? prefix + '\n\n' + commentsText : prefix;
      }
      var row = {
        customer_name: v.customer_name || null,
        customer_email: v.customer_email || null,
        rating: isNaN(ratingNum) ? null : ratingNum,
        experience: hasWebsiteQs ? null : (v.experience || null),
        would_recommend: hasWebsiteQs ? null : (v.would_recommend || null),
        comments: commentsText
      };

      setBusy(form, true);
      var alertRows = [
        ['Name', v.customer_name],
        ['Email', v.customer_email],
        ['Rating', row.rating ? row.rating + ' / 5' : '']
      ];
      if (hasWebsiteQs) {
        alertRows.push(['Website easy to use?', w.easy]);
        alertRows.push(['Found everything needed?', w.found]);
        alertRows.push(['Good experience?', w.good]);
      } else {
        alertRows.push(['Overall experience', v.experience]);
        alertRows.push(['Would recommend us?', v.would_recommend]);
      }
      alertRows.push(['Comments', v.comments]);
      sendAlert(hasWebsiteQs ? 'New website feedback: ' + (row.rating ? row.rating + ' / 5' : 'no rating') : 'New "How Did We Do" feedback: ' + (row.rating ? row.rating + ' / 5' : 'no rating'), alertRows, 'feedback');

      withClient(function (client) {
        if (!client) { setBusy(form, false); showFormError(form, dbFailMessage()); return; }
        // No .select() — see the return=minimal note at the top of this file.
        client.from('feedback').insert(row).then(function (res) {
          setBusy(form, false);
          if (res.error) { showFormError(form, dbFailMessage()); return; }
          showSuccess(form, 'feedback', v);
        }).catch(function () {
          setBusy(form, false);
          showFormError(form, dbFailMessage());
        });
      });
    });
  }

  /* ================= WARRANTY REQUEST — WARRANTY_FORM_2026_11_03 =================
   * Customer warranty replacement requests from the site's Warranty
   * Request page (#warranty-request). Writes to public.warranty_requests;
   * that table is the system of record (staff work the requests from
   * the portal). Addressed to the business's warranty mailbox
   * (warranty@austinstechrepairgroup.com) — see the
   * REPORT in website-warranty-form-2026-11-03 for the gated email leg;
   * the in-house form-alert call below follows the same pattern as every other
   * form here and is best-effort only. The ticket number from the
   * customer's receipt is optional on purpose: a customer who lost the
   * receipt can still file, and staff can look them up. */
  /* V174_REWORK_TICKET_2026_11_18 (Austin, Nov 18, 2026): a warranty request from a signed-in guest also opens a rework ticket saying inspection needed — the guest's ticket stays viewable for the whole repair cycle including after completion, and this is how they ask for the warranty repair. Signed-out submissions keep today's behaviour (the request alone; staff press Start rework in the portal). Best-effort: a failed rework insert never fails the warranty request itself. */
  function v174WarrantyDeviceType(device) {
    var d = String(device || '').toLowerCase();
    if (/iphone|galaxy/.test(d)) return 'Phone';
    if (/ipad/.test(d)) return 'Tablet';
    if (/watch/.test(d)) return 'Smartwatch';
    if (/playstation|ps5|ps4|xbox/.test(d)) return 'Game Console';
    if (/laptop|macbook|notebook|computer/.test(d)) return 'Computer';
    return null;
  }
  function v174CreateReworkTicket(client, v) {
    try {
      client.auth.getSession().then(function (sres) {
        var u = sres && sres.data && sres.data.session && sres.data.session.user;
        if (!u || !u.email) return;
        return client.from('customers').select('id').ilike('email', u.email).maybeSingle().then(function (r) {
          var custId = (r && r.data && r.data.id) || null;
          if (!custId) return;
          var issue = 'Warranty rework — inspection needed: ' + (v.device || '') + ' — ' + (v.part_service || '');
          if (v.ticket_ref) issue += ' — original ticket #' + String(v.ticket_ref).trim().toUpperCase();
          return client.from('tickets').insert({
            customer_id: custId,
            customer_name: v.customer_name || '',
            customer_phone: v.phone || '',
            customer_email: v.email || '',
            device_type: v174WarrantyDeviceType(v.device),
            brand: null,
            model: v.device || null,
            issue: issue,
            status: 'Warranty Claim', /* V176_56: 'Rework / Warranty' is NOT in tickets_status_check (portal.js:99, exactly 20 values) so the insert was rejected; the portal's own rework paths use 'Warranty Claim' (portal.js:11506, 11657). */
            source: 'warranty-request'
          });
        });
      }).catch(function () {});
    } catch (e) {}
  }
  function handleWarrantyRequest(form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearErrors(form);
      if (isSpam(form)) { showSuccess(form, 'warranty-request', {}); return; }

      var v = {
        customer_name: field(form, 'customer_name'),
        phone: field(form, 'phone'),
        email: field(form, 'email'),
        device: field(form, 'device'),
        ticket_ref: field(form, 'ticket_ref'),
        repair_date: field(form, 'repair_date'),
        part_service: field(form, 'part_service'),
        problem: field(form, 'problem'),
        contact_pref: field(form, 'contact_pref')
      };
      v.first_name = v.customer_name ? v.customer_name.split(' ')[0] : '';

      var errors = {};
      if (!v.customer_name) errors.customer_name = 'Please tell us your name.';
      if (!v.phone) errors.phone = 'Please add a phone number so we can reach you.';
      else if (!validPhone(v.phone)) errors.phone = 'That phone number doesn&rsquo;t look right.';
      if (!v.email) errors.email = 'Please add your email address.';
      else if (!validEmail(v.email)) errors.email = 'That email address doesn&rsquo;t look right.';
      if (!v.device) errors.device = 'Please tell us the device brand and model.';
      if (!v.repair_date) errors.repair_date = 'Please pick the closest date you can.';
      if (!v.part_service) errors.part_service = 'Please tell us which part or service this is about.';
      if (!v.problem) errors.problem = 'Please describe what is happening with the device.';
      if (!v.contact_pref) errors.contact_pref = 'Please choose how you would like us to reach you.';
      if (applyErrors(form, errors)) return;

      var row = {
        customer_name: v.customer_name,
        phone: v.phone,
        email: v.email,
        device: v.device,
        repair_date: v.repair_date || null,
        ticket_ref: v.ticket_ref || null,
        part_service: v.part_service,
        problem: v.problem,
        contact_pref: v.contact_pref
      };

      setBusy(form, true);
      sendAlert('New warranty request: ' + v.device, [
        ['Name', v.customer_name],
        ['Phone', v.phone],
        ['Email', v.email],
        ['Device', v.device],
        ['Ticket number (on your receipt)', v.ticket_ref],
        ['Date of original repair (approx.)', v.repair_date],
        ['Part or service under warranty', v.part_service],
        ['Problem', v.problem],
        ['Preferred contact method', v.contact_pref]
      ], 'warranty-request');

      withClient(function (client) {
        if (!client) { setBusy(form, false); showFormError(form, dbFailMessage()); return; }
        // No .select() — see the return=minimal note at the top of this file.
        client.from('warranty_requests').insert(row).then(function (res) {
          setBusy(form, false);
          if (res.error) { showFormError(form, dbFailMessage()); return; }
          v174CreateReworkTicket(client, v); /* V174_REWORK_TICKET_2026_11_18: signed-in guests get the rework ticket; signed-out submissions skip it silently. */
          showSuccess(form, 'warranty-request', v);
        }).catch(function () {
          setBusy(form, false);
          showFormError(form, dbFailMessage());
        });
      });
    });
  }

  /* ================= ACCESSORY REQUEST (v176.250) =================
   * Austin, Dec 26, 2026: accessories instead of a shop. Guests
   * ask us to bring a case, screen protector, cable or adapter,
   * or request the thing they cannot find. Ordered for the
   * guest like parts and brought with the visit; brand new,
   * 14-day returns, manufacturer warranty plus ATRG 90 days.
   * Lands as a lead (Jobs > Leads), same columns and source
   * vocabulary as contact/checkin leads. No price is quoted
   * here and nothing is ordered or charged from this form:
   * staff confirm the exact item and price with the guest
   * first. Alert rides the existing 'contact' form-alert kind
   * so the server-side recipient routing is unchanged. */
  function v176_250AccessoryErrors(v) {
    var errors = {};
    if (!v.name) errors.name = 'Please enter your name.';
    if (!validPhone(v.phone)) errors.phone = 'Please enter a valid phone number.';
    if (v.email && !validEmail(v.email)) errors.email = 'That email address does not look right. Fix it, or leave it blank.';
    if (!v.item) errors.item = 'Tell us what accessory to bring. Example: screen protector, case, cable, adapter.';
    if (v.contact_method === 'Email' && !v.email) errors.email = 'You picked Email Me, so we need your email. Or pick Text Me or Call Me.';
    return errors;
  }
  function v176_250AccessoryLeadRow(v) {
    var need = 'Accessory request — bring: ' + v.item;
    if (v.device) need += ' (for: ' + v.device + ')';
    if (v.details) need += ' — ' + v.details;
    need += ' (Preferred contact: ' + v.contact_method + ')';
    var notes = 'Accessory request (Accessories page). Ordered for the guest like parts and brought with the visit; confirm exact item and price with the guest before ordering. Preferred contact: ' + v.contact_method + '.';
    if (v.email) notes += ' Email: ' + v.email;
    return { name: v.name, phone: v.phone, need: need, source: 'Website', notes: notes, status: 'New' };
  }
  if (typeof window !== 'undefined') {
    window.__atrV250Accessory = { errors: v176_250AccessoryErrors, leadRow: v176_250AccessoryLeadRow };
  }
  function handleAccessoryRequest(form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form._v250Flight) return;
      clearErrors(form);
      var v = {
        name: field(form, 'name'),
        first_name: field(form, 'name').split(/\s+/)[0],
        phone: field(form, 'phone'),
        email: field(form, 'email'),
        item: field(form, 'item'),
        device: field(form, 'device'),
        details: field(form, 'details'),
        contact_method: field(form, 'contact_method') || 'Text message'
      };
      if (isSpam(form)) { showSuccess(form, 'accessory-request', v); return; }
      if (applyErrors(form, v176_250AccessoryErrors(v))) return;
      setBusy(form, true);
      form._v250Flight = true;
      sendAlert('New accessory request: ' + v.item, [
        ['Name', v.name],
        ['Phone', v.phone],
        ['Email', v.email],
        ['Accessory to bring', v.item],
        ['Device it is for', v.device],
        ['Details', v.details],
        ['Preferred contact method', v.contact_method],
        ['Status', 'Accessory request — confirm exact item and price with the guest before ordering. Brought with the visit.']
      ], 'contact');
      withClient(function (client) {
        function done(ok) {
          form._v250Flight = false; setBusy(form, false);
          if (ok) showSuccess(form, 'accessory-request', v);
          else showFormError(form, dbFailMessage());
        }
        if (!client) { done(false); return; }
        client.from('leads').insert(v176_250AccessoryLeadRow(v)).then(function (res) {
          done(!(res && res.error));
        }).catch(function () { done(false); });
      });
    });
  }

  /* ---------------- binding ---------------- */
  var HANDLERS = {
    'service-request': handleServiceRequest,
    'checkin': handleCheckin,
    'accessory-request': handleAccessoryRequest, /* V176_250_ACCESSORIES_SCOPE_2026_12_26 */
    'contact': handleContact,
    'job-application': handleJobApplication,
    'investors': handleInvestors,
    'feedback': handleFeedback,
    /* WARRANTY_FORM_2026_11_03 */
    'warranty-request': handleWarrantyRequest
  };

  function init() {
    document.querySelectorAll('form[data-form]').forEach(function (form) {
      var kind = form.getAttribute('data-form');
      if (!HANDLERS[kind]) return;
      /* V176_42_NO_HUMAN_CHECKS_2026_11_26 (owner, Nov 26, 2026):
       * no human check on any form — the Turnstile slot injection
       * and submit gate are gone outright (the service-request
       * form is also the repair wizard's step 4, so the wizard
       * intake submits with no check either). The real handler
       * below runs on every submit; the honeypot (isSpam) is the
       * only invisible backstop in this file. */
      HANDLERS[kind](form);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
