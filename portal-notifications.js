/* V176_213_ALERTS_STAY_CLEARED_2026_12_22 (Austin, Dec 22, 2026): cleared alerts kept coming back. Root cause: waiting/parts-received/status alert ids carried the ticket updated_at timestamp, so any ticket edit minted a brand-new alert id that the cleared list had never seen. Alert ids are now stable per ticket and status, old timestamped cleared/read ids are normalized on load so already-cleared alerts stay cleared, and Clear All clears every derived alert, not only the first 60 shown, so the next batch cannot surface as returning alerts. */
/* V176_210_OWNER_SECONDARY_CONTACT_2026_12_22 (Austin, Dec 22, 2026): Owner and Secondary Contact in one list, same form for both; visible wording is Secondary Contact instead of Co-Owner (guest_co_owners table and code names stay). Save is verified: insert/update returns the row and a select-back must find it, else a plain error - never a success message on a save that did not land (the Dec 18 Sonya bug). */
/* V176_203_NOTIFICATIONS_TOGGLE_2026_12_21 */
/* V176_171_NOTIFICATIONS_ALERTS_WORDING_2026_12_21: visible wording only. */
/* V176_167_TICKET_DRAWER_CLEANUP_2026_12_21 (Austin, Dec 21, 2026):
   the old top-of-drawer card is gone. Call when parts are in is now a
   drop-down under Parts on this ticket holding the same checkbox and
   saved marker state; co-owners and backup contacts live under
   Ticket details. Same ids, same save paths, guest view unchanged. */
/* V176_153_COOWNER_LIST_2026_12_18 (Austin, Dec 18, 2026): co-owner
   add said success but list stayed empty. Root chain: table insert
   could fail (customer_id/FK/RLS) and silently fall back to a
   ticket_notes marker, while loadCoOwners rendered the table result
   alone whenever the query succeeded — even empty — ignoring markers.
   Fix: save always writes the marker AND tries the table, list always
   merges table rows + markers (OFF markers hide removed rows), and
   the saved person renders immediately. */
/* V176_152_COOWNER_PHONE_ONLY_2026_12_18 (Austin, Dec 18, 2026): backup
   contact Sonya is phone-only; form refused name+phone with blank email.
   Backup phone OR backup email now works: email optional and gives
   sign-in access, phone-only is a backup contact with no sign-in.
   Needs coowner-phone-only.sql (email nullable) for the table row;
   before SQL the ticket_notes marker carries it, nothing lost. */
/* V176_149_PUSH_NOTIFICATIONS_COOWNERS_2026_12_18 (Austin, Dec 18, 2026):
   "We need the ability to have push notifications to us to let us know
   hey, the guest would like a call to let us know when things are in."
   v176.157 clear alerts (swipe left / Clear / Clear all). Staff bell + notification center in Associate Hub, derived live from
   real rows (estimates, messages, tickets, part_orders, ticket_notes)
   so the bell works with no backend and even if phone push is denied.
   Ticket drawer: "Guest wants a call when parts are in" toggle, stored
   as a ticket_notes marker (latest marker wins) and, once the staged
   SQL runs, mirrored to tickets.call_when_parts_in fail-soft.
   Co-owners: staff add a second person (name/email/phone) to the guest
   account + ticket; stored in guest_co_owners when that table exists,
   else as ticket_notes markers so nothing is lost before SQL runs.
   Phone push: subscribe button; needs VAPID public key below + staged
   SQL + send-push Edge Function before any push can arrive. The bell
   never depends on push. Guest language law: guest, never the c-word. */
(function () {
  'use strict';
  var MARKER = '[CALL-WHEN-PARTS-IN]';
  var MARKER_OFF = '[CALL-WHEN-PARTS-IN OFF]';
  var CO_MARKER = '[CO-OWNER] ';
  var CO_OFF = '[CO-OWNER OFF] ';
  /* Fill after generating VAPID keys (see VERIFICATION.md). Public key
     only; the private key lives in Supabase secrets, never in code. */
  var VAPID_PUBLIC_KEY = (typeof window !== 'undefined' && window.ATRG_VAPID_PUBLIC_KEY) || 'BHZIIECGT7ELVGui7Mt3xdiGIL5Xpd3tlil0IO_Zxjx1TLy2t5Yz0RHlkEBt-WAnZSgcKmNbxNJzEAQ3cXU0mFQ'; /* V176_154_PUSH_FINISH_2026_12_18 public key only; private key is in Supabase secrets */

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nameOf(r) { return (r && (r.customer_name || r.guest_name || r.name || r.email)) || 'Guest'; }
  function ts(r, f) { var v = r && (r[f] || r.created_at); var n = v ? Date.parse(v) : 0; return isNaN(n) ? 0 : n; }

  /* Latest call-when-in marker per ticket wins. */
  function callWhenInState(notes) {
    var state = {};
    (notes || []).slice().sort(function (a, b) { return ts(a) - ts(b); }).forEach(function (n) {
      var body = String((n && n.note) || '');
      if (body.indexOf(MARKER_OFF) === 0) state[n.ticket_id] = false;
      else if (body.indexOf(MARKER) === 0) state[n.ticket_id] = true;
    });
    return state;
  }
  function phoneDigits(v) {
    var d = String(v == null ? '' : v).replace(/\D/g, '');
    if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
    return d;
  }
  function formatPhone(v) {
    var d = phoneDigits(v);
    if (d.length !== 10) return '';
    return '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6);
  }
  /* Backup phone OR backup email. Email optional; when given it must be
     real and it is what gives sign-in access. Phone-only = backup
     contact, no sign-in. Pure — harness-tested. */
  function validateCoOwner(name, email, phone) {
    name = String(name || '').trim();
    email = String(email || '').trim().toLowerCase();
    phone = String(phone || '').trim();
    if (!name) return { ok: false, error: 'Add the Secondary Contact name.' };
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return { ok: false, error: 'That Secondary Contact email does not look real. Fix it, or clear it and use a phone number instead.' };
    }
    var formatted = '';
    if (phone) {
      formatted = formatPhone(phone);
      if (!formatted) return { ok: false, error: 'That Secondary Contact phone number needs 10 digits.' };
    }
    if (!email && !formatted) {
      return { ok: false, error: 'Add a Secondary Contact phone number or email — either one works.' };
    }
    return { ok: true, name: name, email: email || null, phone: formatted || null,
             kind: email ? 'signin' : 'backup' };
  }
  function coOwnerKey(o) {
    o = o || {};
    if (o.email) return String(o.email).toLowerCase();
    var d = phoneDigits(o.phone);
    return d ? 'phone:' + d : '';
  }
  function coOwnerKind(o) { return (o && o.email) ? 'signin' : 'backup'; }
  function coOwnersFromNotes(notes) {
    var byKey = {};
    (notes || []).slice().sort(function (a, b) { return ts(a) - ts(b); }).forEach(function (n) {
      var body = String((n && n.note) || '');
      try {
        if (body.indexOf(CO_MARKER) === 0) { var o = JSON.parse(body.slice(CO_MARKER.length)); o.ticket_id = n.ticket_id; var k = coOwnerKey(o); if (k) byKey[k] = o; }
        else if (body.indexOf(CO_OFF) === 0) { delete byKey[body.slice(CO_OFF.length).trim().toLowerCase()]; }
      } catch (e) {}
    });
    return Object.keys(byKey).map(function (k) { return byKey[k]; });
  }
  /* Merge table rows with ticket_notes markers. Markers are the
     fallback save path, so an empty-but-successful table query must
     never hide them (v176.153 list bug). An OFF marker newer than a
     table row hides it; a later CO-OWNER marker brings it back. */
  function mergeCoOwners(tableRows, notes) {
    var byKey = {};
    (tableRows || []).forEach(function (o) { var k = coOwnerKey(o); if (k) byKey[k] = o; });
    (notes || []).slice().sort(function (a, b) { return ts(a) - ts(b); }).forEach(function (n) {
      var body = String((n && n.note) || '');
      try {
        if (body.indexOf(CO_MARKER) === 0) {
          var o = JSON.parse(body.slice(CO_MARKER.length)); o.ticket_id = n.ticket_id;
          var k = coOwnerKey(o);
          if (k) byKey[k] = Object.assign({}, byKey[k] || {}, o, { id: (byKey[k] && byKey[k].id) || o.id || '' });
        } else if (body.indexOf(CO_OFF) === 0) {
          delete byKey[body.slice(CO_OFF.length).trim().toLowerCase()];
        }
      } catch (e) {}
    });
    return Object.keys(byKey).map(function (k) { return byKey[k]; });
  }
  /* Pure builder — harness-tested. data: {estimates,messages,tickets,parts,notes} */
  function buildNotifications(data, limit) {
    data = data || {};
    var callState = callWhenInState(data.notes);
    var ticketById = {};
    (data.tickets || []).forEach(function (t) { ticketById[t.id] = t; });
    var out = [];
    (data.estimates || []).forEach(function (e) {
      if (String(e.status || '') === 'Declined') return;
      out.push({ id: 'estimate:' + e.id, kind: 'estimate', estimateId: e.id, at: ts(e),
        title: 'New estimate — ' + nameOf(e), body: [e.device_type, e.brand, e.model].filter(Boolean).join(' ') || 'Open to review and send the estimate.' });
    });
    (data.messages || []).forEach(function (m) {
      var sender = String(m.sender || '').toLowerCase();
      if (sender === 'tech' || sender === 'staff' || sender === 'associate') return;
      var t = ticketById[m.ticket_id];
      out.push({ id: 'message:' + m.id, kind: 'message', ticketId: m.ticket_id, at: ts(m),
        title: 'Guest message' + (t ? ' — ' + nameOf(t) : ''), body: String(m.message || '').slice(0, 140) });
    });
    (data.parts || []).forEach(function (p) {
      if (String(p.status || '') !== 'Received') return;
      var t = ticketById[p.ticket_id];
      var call = !!callState[p.ticket_id];
      out.push({ id: 'part:' + p.id, kind: call ? 'call-guest' : 'parts-in', ticketId: p.ticket_id,
        at: ts(p, 'received_at'), actionable: call,
        title: call ? 'Call the guest — parts are in' : 'Parts are in',
        body: [(t ? nameOf(t) : ''), p.description || 'Part received'].filter(Boolean).join(' · ') });
    });
    (data.tickets || []).forEach(function (t) {
      if (t.status === 'Parts Ordered') {
        out.push({ id: 'waiting:' + t.id, kind: 'waiting-parts', ticketId: t.id,
          at: ts(t, 'updated_at'), title: 'Waiting on parts — ' + nameOf(t),
          body: callState[t.id] ? 'Guest wants a call when parts are in.' : 'Part ordered, not in hand yet.' });
      } else if (t.status === 'Parts Received') { /* V176_175_PARTS_RECEIVED_STATUS_2026_12_21 */
        var callR = !!callState[t.id];
        out.push({ id: 'parts-received:' + t.id, kind: callR ? 'call-guest' : 'parts-in', ticketId: t.id,
          at: ts(t, 'updated_at'), actionable: callR,
          title: callR ? 'Call the guest — parts are in' : 'Parts are in',
          body: nameOf(t) + ' · Parts received' });
      } else if (['Ready for Repair', 'Completed', 'Awaiting Payment'].indexOf(t.status) >= 0) {
        out.push({ id: 'status:' + t.id + ':' + t.status, kind: 'status', ticketId: t.id,
          at: ts(t, 'updated_at'), title: t.status + ' — ' + nameOf(t), body: [t.device_type, t.brand, t.model].filter(Boolean).join(' ') });
      }
    });
    out.sort(function (a, b) { return (b.actionable ? 1 : 0) - (a.actionable ? 1 : 0) || b.at - a.at; });
    return limit === 0 ? out : out.slice(0, limit || 60);
  }
  /* v176.213: alert ids are stable. Older builds appended the ticket
     updated_at to waiting/parts-received/status ids, so every ticket
     edit created a new id and cleared alerts returned. Normalize those
     old ids to the stable form wherever cleared/read ids are compared,
     so alerts Austin already cleared stay cleared after this update. */
  function normalizeAlertId(id) {
    return String(id == null ? '' : id).replace(/^(waiting:[^:]+|parts-received:[^:]+|status:[^:]+:[^:]+):\d+$/, '$1');
  }
  function normalizeAlertIds(ids) {
    var out = [];
    (ids || []).forEach(function (id) { var n = normalizeAlertId(id); if (n && out.indexOf(n) === -1) out.push(n); });
    return out;
  }
  function unreadCount(list, readIds, baseline) {
    var read = normalizeAlertIds(readIds);
    return (list || []).filter(function (n) {
      return read.indexOf(normalizeAlertId(n.id)) === -1 && (n.actionable || n.at > baseline);
    }).length;
  }
  /* v176.157: clear alerts. Cleared ids persist on this device; a cleared
     alert never comes back, but a genuinely new alert still shows: a
     status change, parts arriving, a new message or estimate each carry
     a different stable id. A ticket edit alone no longer resurrects it. */
  function visibleNotifications(list, clearedIds) {
    var cleared = normalizeAlertIds(clearedIds);
    return (list || []).filter(function (n) { return cleared.indexOf(normalizeAlertId(n.id)) === -1; });
  }
  function withCleared(clearedIds, ids) {
    var out = normalizeAlertIds(clearedIds);
    (ids || []).forEach(function (id) { var n = normalizeAlertId(id); if (n && out.indexOf(n) === -1) out.push(n); });
    return out.slice(-2000);
  }
  function isSwipeDelete(dx, dy) { return dx <= -70 && Math.abs(dx) > Math.abs(dy) * 1.5; }
  function alertSection(kind) {
    if (kind === 'message') return 'message';
    if (kind === 'parts-in' || kind === 'call-guest' || kind === 'waiting-parts') return 'parts';
    return 'details';
  }

  var api = { buildNotifications: buildNotifications, callWhenInState: callWhenInState,
    coOwnersFromNotes: coOwnersFromNotes, mergeCoOwners: mergeCoOwners, validateCoOwner: validateCoOwner,
    coOwnerKey: coOwnerKey, coOwnerKind: coOwnerKind, formatPhone: formatPhone, unreadCount: unreadCount, visibleNotifications: visibleNotifications, withCleared: withCleared, normalizeAlertId: normalizeAlertId, normalizeAlertIds: normalizeAlertIds, isSwipeDelete: isSwipeDelete, alertSection: alertSection, MARKER: MARKER, MARKER_OFF: MARKER_OFF };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  window.ATRG_NOTIFY = api;

  var READ_KEY = 'atrg-notify-read-v1', BASE_KEY = 'atrg-notify-baseline-v1', CLEARED_KEY = 'atrg-notify-cleared-v1';
  function readIds() { try { return normalizeAlertIds(JSON.parse(localStorage.getItem(READ_KEY) || '[]')); } catch (e) { return []; } }
  function saveRead(ids) { try { localStorage.setItem(READ_KEY, JSON.stringify(ids.slice(-300))); } catch (e) {} }
  function clearedIds() { try { return normalizeAlertIds(JSON.parse(localStorage.getItem(CLEARED_KEY) || '[]')); } catch (e) { return []; } }
  function saveCleared(ids) { try { localStorage.setItem(CLEARED_KEY, JSON.stringify(normalizeAlertIds(ids).slice(-2000))); } catch (e) {} }
  function clearAlerts(ids) { saveCleared(withCleared(clearedIds(), ids)); renderBell(); renderPanel(); }
  function baseline() {
    var b = 0; try { b = Number(localStorage.getItem(BASE_KEY) || 0); } catch (e) {}
    if (!b) { b = Date.now(); try { localStorage.setItem(BASE_KEY, String(b)); } catch (e) {} }
    return b;
  }
  var current = [], seenIds = null, clientRef = null;

  function withClient(fn) {
    if (typeof window.portalWithClient === 'function') { window.portalWithClient(function (c) { clientRef = c; fn(c); }); }
  }
  function fetchAll(client, done) {
    if (!client) { done(null); return; }
    function q(p) { return p.then(function (r) { return (r && !r.error && r.data) || []; }).catch(function () { return []; }); }
    Promise.all([
      q(client.from('estimates').select('*').order('created_at', { ascending: false }).limit(30)),
      q(client.from('messages').select('*').order('created_at', { ascending: false }).limit(30)),
      q(client.from('tickets').select('id,status,customer_name,customer_id,device_type,brand,model,created_at,updated_at').order('updated_at', { ascending: false }).limit(100)),
      q(client.from('part_orders').select('*').eq('status', 'Received').order('received_at', { ascending: false }).limit(50)),
      q(client.from('ticket_notes').select('*').ilike('note', '%CALL-WHEN-PARTS-IN%').order('created_at', { ascending: false }).limit(100))
    ]).then(function (r) {
      done({ estimates: r[0], messages: r[1], tickets: r[2], parts: r[3], notes: r[4] });
    }).catch(function () { done(null); });
  }
  function maybePhoneNotify(list) {
    var ids = readIds(), base = baseline(), cleared = clearedIds();
    var fresh = list.filter(function (n) { return cleared.indexOf(n.id) === -1 && ids.indexOf(n.id) === -1 && n.at > base && seenIds && !seenIds[n.id]; });
    seenIds = {}; list.forEach(function (n) { seenIds[n.id] = 1; });
    if (!fresh.length || !('Notification' in window) || Notification.permission !== 'granted') return;
    if (document.visibilityState === 'visible') return;
    var n = fresh[0];
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then(function (reg) {
        reg.showNotification(n.title, { body: n.body, icon: '/icon-192.png', tag: n.id, data: { url: '/portal.html' } });
      }).catch(function () {});
    }
  }
  function renderBell() {
    var badge = document.getElementById('atrg-notify-badge');
    if (!badge) return;
    var count = unreadCount(visibleNotifications(current, clearedIds()), readIds(), baseline());
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.hidden = count === 0;
    var bell = document.getElementById('atrg-notify-bell');
    if (bell) bell.setAttribute('aria-label', 'Notifications, ' + count + ' unread');
  }
  var suppressClickUntil = 0;
  function focusAlertTarget(n) {
    var section = alertSection(n.kind), tries = 0;
    var timer = setInterval(function () {
      tries++;
      var body = document.getElementById('portal-drawer-body');
      var el = body && body.querySelector('[data-acc="' + section + '"]');
      if (el) {
        clearInterval(timer);
        var head = el.querySelector('[data-acc-toggle]');
        if (head && head.getAttribute('aria-expanded') === 'false') head.click();
        setTimeout(function () {
          el.scrollIntoView({ block: 'start', behavior: 'smooth' });
          el.style.outline = '3px solid #e4572e';
          setTimeout(function () { el.style.outline = ''; }, 2500);
        }, 80);
      } else if (tries > 50) clearInterval(timer);
    }, 100);
  }
  function renderPanel() {
    var list = document.getElementById('atrg-notify-list');
    if (!list) return;
    var ids = readIds(), base = baseline();
    var visible = visibleNotifications(current, clearedIds()).slice(0, 60);
    if (!visible.length) { list.innerHTML = '<p class="atrg-notify-empty">All clear. New alerts will show here.</p>'; return; }
    list.innerHTML = '<p class="portal-muted" style="font-size:1rem;">Tap an alert to open it. Swipe left, or tap Clear, to remove it.</p>' + visible.map(function (n) {
      var unread = ids.indexOf(n.id) === -1 && (n.actionable || n.at > base);
      return '<div class="atrg-notify-row" data-notify-row="' + esc(n.id) + '">' +
        '<button type="button" class="atrg-notify-item' + (unread ? ' is-unread' : '') + '" data-notify-id="' + esc(n.id) + '">' +
        '<strong>' + esc(n.title) + '</strong><span>' + esc(n.body || '') + '</span>' +
        '<small>' + (n.at ? esc(new Date(n.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })) : '') + '</small></button>' +
        '<button type="button" class="atrg-notify-clear" data-clear-id="' + esc(n.id) + '" aria-label="Clear this alert">Clear</button></div>';
    }).join('');
    list.querySelectorAll('[data-clear-id]').forEach(function (btn) {
      btn.addEventListener('click', function () { clearAlerts([btn.getAttribute('data-clear-id')]); });
    });
    list.querySelectorAll('[data-notify-row]').forEach(function (row) {
      var startX = 0, startY = 0, dx = 0, tracking = false;
      row.addEventListener('pointerdown', function (e) { startX = e.clientX; startY = e.clientY; dx = 0; tracking = true; });
      row.addEventListener('pointermove', function (e) {
        if (!tracking) return;
        dx = e.clientX - startX;
        var dy = e.clientY - startY;
        if (dx < 0 && Math.abs(dx) > Math.abs(dy)) row.style.transform = 'translateX(' + Math.max(dx, -140) + 'px)';
      });
      function end(e) {
        if (!tracking) return;
        tracking = false;
        var dy = (e && e.clientY ? e.clientY : startY) - startY;
        row.style.transform = '';
        if (isSwipeDelete(dx, dy)) { suppressClickUntil = Date.now() + 600; clearAlerts([row.getAttribute('data-notify-row')]); }
      }
      row.addEventListener('pointerup', end);
      row.addEventListener('pointercancel', end);
    });
    list.querySelectorAll('[data-notify-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (Date.now() < suppressClickUntil) return;
        var n = current.filter(function (x) { return x.id === btn.getAttribute('data-notify-id'); })[0];
        if (!n) return;
        var r = readIds(); if (r.indexOf(n.id) === -1) { r.push(n.id); saveRead(r); }
        renderBell(); closePanel();
        var probe = document.createElement('button');
        probe.type = 'button'; probe.style.display = 'none';
        if (n.ticketId) probe.setAttribute('data-view-ticket', n.ticketId);
        else if (n.estimateId) probe.setAttribute('data-view-estimate', n.estimateId);
        else return;
        document.body.appendChild(probe); probe.click(); probe.remove();
        if (n.ticketId) focusAlertTarget(n);
      });
    });
  }
  function refresh() {
    var dash = document.getElementById('portal-dash-view');
    if (!dash || dash.hidden) return;
    withClient(function (client) {
      fetchAll(client, function (data) {
        if (!data) return;
        current = buildNotifications(data, 0); /* v176.213: keep every derived alert so Clear All clears all, not only the 60 shown */
        maybePhoneNotify(current);
        renderBell();
        var panel = document.getElementById('atrg-notify-panel');
        if (panel && !panel.hidden) renderPanel();
      });
    });
  }
  function closePanel() { var p = document.getElementById('atrg-notify-panel'); if (p) p.hidden = true; }

  function urlB64ToUint8(base64) {
    var pad = '='.repeat((4 - base64.length % 4) % 4);
    var raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    var arr = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
    return arr;
  }
  /* V176_203_NOTIFICATIONS_TOGGLE_2026_12_21 (Austin, Dec 21, 2026): the
     button must match the machine. Photo proof: status read "on for this
     device" while the button still said Turn on. Now the panel paints from
     the real push subscription: on -> "Turn Off Alerts And Notifications",
     press unsubscribes this device from system push and removes its
     push_subscriptions row, status off. Off -> "Turn On Alerts And
     Notifications", press asks permission on the machine again and
     re-subscribes. A page cannot revoke a granted permission, so the
     machine only re-prompts when permission is not already granted. */
  function pushSupported() {
    return ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window);
  }
  function currentSubscription() {
    if (!pushSupported()) return Promise.resolve(null);
    return navigator.serviceWorker.ready.then(function (reg) {
      return reg.pushManager.getSubscription();
    }).catch(function () { return null; });
  }
  function paintPushState(btn, statusEl) {
    if (!btn) return Promise.resolve(false);
    if (!pushSupported() || !VAPID_PUBLIC_KEY) {
      btn.textContent = 'Turn On Alerts And Notifications';
      btn.dataset.pushState = 'off';
      return Promise.resolve(false);
    }
    return currentSubscription().then(function (sub) {
      var on = !!(sub && Notification.permission === 'granted');
      btn.textContent = on ? 'Turn Off Alerts And Notifications' : 'Turn On Alerts And Notifications';
      btn.dataset.pushState = on ? 'on' : 'off';
      if (statusEl) statusEl.textContent = on
        ? 'Alerts and notifications are on for this device.'
        : 'Alerts and notifications are off for this device.';
      return on;
    });
  }
  function unsubscribePush(btn, statusEl) {
    function say(t) { if (statusEl) statusEl.textContent = t; }
    currentSubscription().then(function (sub) {
      if (!sub) { paintPushState(btn, statusEl); return; }
      var endpoint = sub.endpoint;
      var rowNote = '';
      var removeRow = new Promise(function (resolve) {
        var settled = false;
        function done() { if (!settled) { settled = true; resolve(); } }
        setTimeout(done, 4000); /* never let row removal block turning push off */
        if (typeof window.portalWithClient !== 'function') { rowNote = ' Sign-in was not found to remove the saved subscription.'; done(); return; }
        withClient(function (client) {
          if (!client) { rowNote = ' Sign-in was not found to remove the saved subscription.'; done(); return; }
          client.from('push_subscriptions').delete().eq('endpoint', endpoint).select('endpoint')
            .then(function (r) {
              if (r && r.error) rowNote = ' Removing the saved subscription failed.';
              done();
            }).catch(function () { rowNote = ' Removing the saved subscription failed.'; done(); });
        });
      });
      removeRow.then(function () { return sub.unsubscribe(); }).then(function () {
        if (btn) { btn.textContent = 'Turn On Alerts And Notifications'; btn.dataset.pushState = 'off'; }
        say('Alerts and notifications are off for this device.' + rowNote);
      }).catch(function () {
        say('Alerts and notifications could not be turned off here. The bell above still works.');
        paintPushState(btn, statusEl);
      });
    });
  }
  function togglePush(btn, statusEl) {
    currentSubscription().then(function (sub) {
      if (sub && Notification.permission === 'granted') unsubscribePush(btn, statusEl);
      else subscribePush(btn, statusEl);
    });
  }
  function subscribePush(btn, statusEl) {
    function say(t) { if (statusEl) statusEl.textContent = t; }
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      say('Alerts and notifications are not supported in this browser. The bell above still works.'); return;
    }
    if (!VAPID_PUBLIC_KEY) {
      say('Alerts and notifications are not turned on yet. The bell above still works.'); return;
    }
    Notification.requestPermission().then(function (perm) {
      if (perm !== 'granted') { say('Notifications were not allowed. The bell above still works.'); return null; }
      return navigator.serviceWorker.ready;
    }).then(function (reg) {
      if (!reg) return null;
      return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8(VAPID_PUBLIC_KEY) });
    }).then(function (sub) {
      if (!sub) return;
      var j = sub.toJSON();
      withClient(function (client) {
        if (!client) { if (btn) { btn.textContent = 'Turn Off Alerts And Notifications'; btn.dataset.pushState = 'on'; } say('Alerts and notifications are on for this device, but sign-in was not found to save it.'); return; }
        client.auth.getUser().then(function (u) {
          var uid = u && u.data && u.data.user && u.data.user.id;
          return client.from('push_subscriptions').upsert({
            user_id: uid, endpoint: j.endpoint,
            p256dh: j.keys && j.keys.p256dh, auth: j.keys && j.keys.auth,
            user_agent: navigator.userAgent, updated_at: new Date().toISOString()
          }, { onConflict: 'endpoint' });
        }).then(function (r) {
          if (btn) { btn.textContent = 'Turn Off Alerts And Notifications'; btn.dataset.pushState = 'on'; }
          say(r && r.error ? 'Alerts and notifications are on for this device, but saving them failed — tap again.'
                           : 'Alerts and notifications are on for this device.');
        }).catch(function () { if (btn) { btn.textContent = 'Turn Off Alerts And Notifications'; btn.dataset.pushState = 'on'; } say('Alerts and notifications are on for this device, but saving them failed — tap again.'); });
      });
    }).catch(function () { say('Alerts and notifications could not be turned on here. The bell above still works.'); paintPushState(btn, statusEl); });
  }

  /* ---- Ticket drawer: call-when-in toggle + co-owners ---- */
  function drawerCard(ticketId) {
    var body = document.getElementById('portal-drawer-body');
    if (!body || !ticketId || body.querySelector('[data-atrg-notify-card="' + ticketId + '"]')) return;
    if (!body.querySelector('.portal-card-top')) return; /* ticket drawer only */
    /* V176_168_SECOND_CONTACT_UNDER_GUEST_2026_12_21 (Austin, Dec 21, 2026): second contact sits right under guest name/phone/email, same field flow, small add button opens the form. V176_167: no top card. The call toggle drops down under Parts
       on this ticket; co-owners live under Ticket details. Both
       anchors must exist (staff ticket drawer) or nothing renders,
       so the guest view is unchanged. */
    var partsBody = body.querySelector('[data-acc="parts"] .tk-acc-body');
    var detailsBody = body.querySelector('[data-acc="details"] .tk-acc-body');
    if (!partsBody || !detailsBody) return;
    var callCard = document.createElement('details');
    callCard.className = 'atrg-call-dropdown';
    callCard.setAttribute('data-atrg-notify-card', ticketId);
    callCard.innerHTML =
      '<summary>Call when parts are in</summary>' +
      '<label class="atrg-notify-toggle"><input type="checkbox" id="atrg-call-when-in"> ' +
      '<span>Call when parts are in</span></label>' +
      '<p class="portal-muted portal-small" id="atrg-call-when-in-status">Checking\u2026</p>';
    var partsActions = partsBody.querySelector('.p2-actions');
    if (partsActions) partsBody.insertBefore(callCard, partsActions);
    else partsBody.appendChild(callCard);
    var coCard = document.createElement('div');
    coCard.className = 'atrg-owner-list';
    coCard.setAttribute('data-atrg-notify-card', ticketId);
    /* V176_210: Owner first, Secondary Contact right beside them in
       the same list and row style. The form mirrors the owner fields
       above (Guest Name, Guest Phone Number, Guest Email). */
    coCard.innerHTML =
      '<p class="portal-card-title atrg-owner-list-head">Owner And Secondary Contact</p>' +
      '<div id="atrg-coowners"><p class="portal-muted portal-small">Loading\u2026</p></div>' +
      '<button type="button" class="portal-btn portal-btn-outline portal-btn-sm" id="atrg-co-open" aria-expanded="false">Add Secondary Contact</button>' +
      '<div class="atrg-co-form" id="atrg-co-form" hidden>' +
      '<p class="portal-card-title" id="atrg-co-form-head">Add Secondary Contact</p>' +
      '<div class="portal-field"><label for="atrg-co-name">Secondary Contact Name</label><input type="text" id="atrg-co-name" autocomplete="off"></div>' +
      '<div class="p2-form-row"><div class="portal-field"><label for="atrg-co-phone">Secondary Contact Phone Number</label><input type="tel" id="atrg-co-phone" autocomplete="off"></div>' +
      '<div class="portal-field"><label for="atrg-co-email">Secondary Contact Email</label><input type="email" id="atrg-co-email" autocomplete="off"></div></div>' +
      '<p class="portal-muted portal-small">Phone number or email \u2014 either one works. An email gives them sign-in access to this account and ticket.</p>' +
      '<div class="p2-actions"><button type="button" class="portal-btn portal-btn-outline portal-btn-sm" id="atrg-co-add">Save Secondary Contact</button>' +
      '<button type="button" class="portal-btn portal-btn-outline portal-btn-sm" id="atrg-co-cancel">Cancel</button></div></div>' +
      '<p class="portal-muted portal-small" id="atrg-co-status" role="status"></p>';
    /* Right under guest name / phone / email, same flow. */
    var guestEmail = detailsBody.querySelector('#p2-edit-guest-email');
    var guestRow = guestEmail && guestEmail.closest ? guestEmail.closest('.p2-form-row') : null;
    if (guestRow && guestRow.parentNode) guestRow.parentNode.insertBefore(coCard, guestRow.nextSibling);
    else detailsBody.appendChild(coCard);
    wireDrawerCard(ticketId, callCard, coCard);
  }
  function staffName() {
    var el = document.getElementById('portal-emp-name');
    return (el && el.textContent.trim()) || 'Associate';
  }
  function wireDrawerCard(ticketId, callCard, coCard) {
    var box = callCard.querySelector('#atrg-call-when-in');
    var status = callCard.querySelector('#atrg-call-when-in-status');
    withClient(function (client) {
      if (!client) { status.textContent = 'Could not check right now.'; return; }
      client.from('ticket_notes').select('*').eq('ticket_id', ticketId)
        .ilike('note', '%CALL-WHEN-PARTS-IN%').order('created_at', { ascending: true })
        .then(function (r) {
          var on = !!callWhenInState((r && r.data) || [])[ticketId];
          box.checked = on;
          status.textContent = on ? 'On — staff get a bell and an alert to call the guest when a part is marked Received.'
                                  : 'Off — turn on if the guest asked for a call when parts land.';
        }).catch(function () { status.textContent = 'Could not check right now.'; });
      loadCoOwners(client, ticketId, coCard);
    });
    box.addEventListener('change', function () {
      var on = box.checked;
      status.textContent = 'Saving…';
      withClient(function (client) {
        if (!client) { status.textContent = 'Could not save — try again.'; box.checked = !on; return; }
        client.from('ticket_notes').insert({
          ticket_id: ticketId, author: staffName(),
          note: (on ? MARKER : MARKER_OFF) + ' Guest ' + (on ? 'wants' : 'no longer wants') + ' a call when parts are in. Set by ' + staffName() + '.'
        }).then(function (r) {
          if (r && r.error) { status.textContent = 'Could not save — try again.'; box.checked = !on; return; }
          status.textContent = on ? 'On — staff get a bell and an alert to call the guest when a part is marked Received.'
                                  : 'Off.';
          /* Mirror to the staged column when it exists; harmless before SQL. */
          client.from('tickets').update({ call_when_parts_in: on }).eq('id', ticketId).then(function () {}, function () {});
          refresh();
        }).catch(function () { status.textContent = 'Could not save — try again.'; box.checked = !on; });
      });
    });
    var openBtn = coCard.querySelector('#atrg-co-open');
    openBtn.addEventListener('click', function () {
      var form = coCard.querySelector('#atrg-co-form');
      var opening = form.hidden;
      if (opening) resetCoForm(coCard);
      form.hidden = !opening;
      openBtn.setAttribute('aria-expanded', String(opening));
      if (opening) coCard.querySelector('#atrg-co-name').focus();
    });
    coCard.querySelector('#atrg-co-cancel').addEventListener('click', function () {
      resetCoForm(coCard);
      coCard.querySelector('#atrg-co-form').hidden = true;
      openBtn.setAttribute('aria-expanded', 'false');
    });
    coCard.querySelector('#atrg-co-add').addEventListener('click', function () { addCoOwner(ticketId, coCard); });
  }
  function resetCoForm(card) {
    card.removeAttribute('data-co-edit-id');
    card.removeAttribute('data-co-edit-key');
    ['#atrg-co-name', '#atrg-co-phone', '#atrg-co-email'].forEach(function (sel) {
      var el = card.querySelector(sel); if (el) el.value = '';
    });
    var head = card.querySelector('#atrg-co-form-head');
    if (head) head.textContent = 'Add Secondary Contact';
  }
  function personRow(label, person, editable) {
    var digits = phoneDigits(person.phone);
    var phoneHtml = person.phone
      ? (digits.length === 10
          ? '<a href="tel:+1' + digits + '">' + esc(formatPhone(person.phone) || person.phone) + '</a>'
          : esc(person.phone))
      : '';
    var bits = [phoneHtml, person.email ? esc(person.email) : ''].filter(Boolean).join(' · ');
    var actions = editable
      ? ' <button type="button" class="portal-btn portal-btn-outline portal-btn-sm" data-co-edit="' + esc(coOwnerKey(person)) +
        '" data-co-id="' + esc(person.id || '') + '" data-co-name="' + esc(person.name || '') +
        '" data-co-email="' + esc(person.email || '') + '" data-co-phone="' + esc(person.phone || '') + '">Edit</button>' +
        ' <button type="button" class="portal-btn portal-btn-outline portal-btn-sm" data-co-remove="' + esc(coOwnerKey(person)) +
        '" data-co-id="' + esc(person.id || '') + '" data-co-name="' + esc(person.name || '') +
        '" data-co-email="' + esc(person.email || '') + '" data-co-phone="' + esc(person.phone || '') + '">Remove</button>'
      : '';
    return '<p class="portal-small atrg-person-row"><strong>' + esc(person.name || '') + '</strong> ' +
      '<span class="portal-badge">' + label + '</span>' + (bits ? ' ' + bits : '') + actions + '</p>';
  }
  /* V176_210: one list - Owner first, then each Secondary Contact,
     same row style. A Secondary Contact who is the owner (same email
     or phone) never duplicates. */
  function renderCoOwners(card, owners, owner) {
    var box = card.querySelector('#atrg-coowners');
    owner = owner || { name: 'Owner' };
    var ownerKey = coOwnerKey(owner);
    var seen = {};
    var rows = [personRow('Owner', owner, false)];
    (owners || []).forEach(function (o) {
      var k = coOwnerKey(o);
      if (!k || k === ownerKey || seen[k]) return;
      seen[k] = true;
      rows.push(personRow('Secondary Contact', o, true));
    });
    box.innerHTML = rows.join('');
    box.querySelectorAll('[data-co-remove]').forEach(function (btn) {
      btn.addEventListener('click', function () { removeCoOwner(card, btn); });
    });
    box.querySelectorAll('[data-co-edit]').forEach(function (btn) {
      btn.addEventListener('click', function () { editCoOwner(card, btn); });
    });
  }
  function editCoOwner(card, btn) {
    resetCoForm(card);
    card.setAttribute('data-co-edit-id', btn.getAttribute('data-co-id') || '');
    card.setAttribute('data-co-edit-key', btn.getAttribute('data-co-edit') || '');
    card.querySelector('#atrg-co-name').value = btn.getAttribute('data-co-name') || '';
    card.querySelector('#atrg-co-phone').value = btn.getAttribute('data-co-phone') || '';
    card.querySelector('#atrg-co-email').value = btn.getAttribute('data-co-email') || '';
    var head = card.querySelector('#atrg-co-form-head');
    if (head) head.textContent = 'Edit Secondary Contact';
    var form = card.querySelector('#atrg-co-form');
    form.hidden = false;
    var openBtn = card.querySelector('#atrg-co-open');
    if (openBtn) openBtn.setAttribute('aria-expanded', 'true');
    card.querySelector('#atrg-co-name').focus();
  }
  function loadCoOwners(client, ticketId, card) {
    client.from('tickets').select('id,customer_id,customer_name,customer_phone,customer_email').eq('id', ticketId).maybeSingle().then(function (tr) {
      var t = (tr && tr.data) || {};
      card.setAttribute('data-customer-id', t.customer_id || '');
      var owner = { name: t.customer_name || 'Owner', phone: t.customer_phone || '', email: t.customer_email || '' };
      var notesP = client.from('ticket_notes').select('*').eq('ticket_id', ticketId).ilike('note', '%CO-OWNER%')
        .order('created_at', { ascending: true })
        .then(function (r) { return (r && !r.error && r.data) || []; }).catch(function () { return []; });
      var tableP = t.customer_id
        ? client.from('guest_co_owners').select('*').eq('customer_id', t.customer_id)
            .then(function (r) { return (r && !r.error && r.data) || []; }).catch(function () { return []; })
        : Promise.resolve([]);
      var ticketP = client.from('guest_co_owners').select('*').eq('ticket_id', ticketId)
        .then(function (r) { return (r && !r.error && r.data) || []; }).catch(function () { return []; });
      Promise.all([tableP, ticketP, notesP]).then(function (res) {
        var rows = res[0].concat(res[1].filter(function (o) {
          return !res[0].some(function (x) { return x.id && x.id === o.id; });
        }));
        renderCoOwners(card, mergeCoOwners(rows, res[2]), owner);
      });
    }).catch(function () { renderCoOwners(card, [], { name: 'Owner' }); });
  }
  /* V176_210 verified save: the guest_co_owners row must come back
     from the insert/update AND a select-back by id must find it.
     Anything else is a plain error - the old marker fallback said
     success while no row saved (Sonya, Dec 18, 2026). */
  function addCoOwner(ticketId, card) {
    var v = validateCoOwner(card.querySelector('#atrg-co-name').value,
      card.querySelector('#atrg-co-email').value, card.querySelector('#atrg-co-phone').value);
    var status = card.querySelector('#atrg-co-status');
    if (!v.ok) { status.textContent = v.error; return; }
    var editId = card.getAttribute('data-co-edit-id') || '';
    var editKey = card.getAttribute('data-co-edit-key') || '';
    status.textContent = 'Saving…';
    withClient(function (client) {
      if (!client) { status.textContent = 'Could not save the Secondary Contact — try again.'; return; }
      var customerId = card.getAttribute('data-customer-id') || null;
      if (!customerId) {
        status.textContent = 'This ticket has no guest account yet, so the Secondary Contact cannot be saved. Save the guest details first, then try again.';
        return;
      }
      function fail() { status.textContent = 'Could not save the Secondary Contact — nothing was saved. Try again.'; }
      client.from('guest_co_owners').select('*').eq('customer_id', customerId).then(function (r) {
        if (r && r.error) { fail(); return; }
        var rows = (r && r.data) || [];
        var match = rows.filter(function (o) {
          return (editId && o.id === editId) || coOwnerKey(o) === coOwnerKey(v) ||
                 (editKey && coOwnerKey(o) === editKey);
        })[0];
        var row = { customer_id: customerId, ticket_id: ticketId, name: v.name, email: v.email, phone: v.phone };
        var write = match
          ? client.from('guest_co_owners').update(row).eq('id', match.id).select('*')
          : client.from('guest_co_owners').insert(row).select('*');
        write.then(function (r2) {
          var saved = r2 && !r2.error && r2.data && r2.data[0];
          if (!saved || !saved.id) { fail(); return; }
          client.from('guest_co_owners').select('*').eq('id', saved.id).maybeSingle().then(function (r3) {
            var back = r3 && !r3.error && r3.data;
            if (!back || back.name !== v.name) { fail(); return; }
            /* Legacy marker kept in step only after the row is proven;
               an old key is retired so an edit never duplicates. */
            var notes = [];
            if (editKey && editKey !== coOwnerKey(v)) {
              notes.push(client.from('ticket_notes').insert({ ticket_id: ticketId, author: staffName(), note: CO_OFF + editKey }));
            }
            notes.push(client.from('ticket_notes').insert({
              ticket_id: ticketId, author: staffName(),
              note: CO_MARKER + JSON.stringify({ name: v.name, email: v.email, phone: v.phone, customer_id: customerId })
            }));
            Promise.all(notes.map(function (p) { return p.then(function () {}, function () {}); })).then(function () {
              status.textContent = v.email
                ? v.name + ' saved as Secondary Contact. They sign in with ' + v.email + ' to see this account and ticket.'
                : v.name + ' saved as Secondary Contact at ' + v.phone + '. Phone only, so no sign-in — add an email later if they need access.';
              resetCoForm(card);
              var form = card.querySelector('#atrg-co-form'); if (form) form.hidden = true;
              var openBtn = card.querySelector('#atrg-co-open');
              if (openBtn) openBtn.setAttribute('aria-expanded', 'false');
              loadCoOwners(client, ticketId, card);
            });
          }).catch(fail);
        }).catch(fail);
      }).catch(fail);
    });
  }
  function removeCoOwner(card, btn) {
    var ticketId = card.getAttribute('data-atrg-notify-card');
    var customerId = card.getAttribute('data-customer-id') || null;
    var key = btn.getAttribute('data-co-remove') || '';
    var rowId = btn.getAttribute('data-co-id') || '';
    var name = btn.getAttribute('data-co-name') || 'this Secondary Contact';
    var status = card.querySelector('#atrg-co-status');
    if (typeof confirm === 'function' &&
        !confirm('Remove ' + name + ' as Secondary Contact? They will lose access to this account and ticket.')) return;
    status.textContent = 'Removing…';
    withClient(function (client) {
      if (!client) { status.textContent = 'Could not remove the Secondary Contact — try again.'; return; }
      function fail() { status.textContent = 'Could not remove the Secondary Contact — nothing was removed. Try again.'; }
      function done() {
        client.from('ticket_notes').insert({ ticket_id: ticketId, author: staffName(), note: CO_OFF + key })
          .then(function () {}, function () {})
          .then(function () {
            status.textContent = name + ' removed as Secondary Contact.';
            loadCoOwners(client, ticketId, card);
          });
      }
      if (!rowId) {
        /* Legacy marker-only person: the OFF marker is the record, and
           it must come back before success is claimed. */
        client.from('ticket_notes').insert({ ticket_id: ticketId, author: staffName(), note: CO_OFF + key }).select('*')
          .then(function (r) {
            if (r && !r.error && r.data && r.data[0]) {
              status.textContent = name + ' removed as Secondary Contact.';
              loadCoOwners(client, ticketId, card);
            } else fail();
          }).catch(fail);
        return;
      }
      client.from('guest_co_owners').delete().eq('id', rowId).select('*').then(function (r) {
        if (!r || r.error || !r.data || !r.data.length) { fail(); return; }
        client.from('guest_co_owners').select('id').eq('id', rowId).then(function (r2) {
          if (r2 && !r2.error && r2.data && r2.data.length === 0) done();
          else fail();
        }).catch(fail);
      }).catch(fail);
    });
  }

  function inject() {
    if (document.getElementById('atrg-notify-bell')) return;
    var actions = document.querySelector('.portal-topbar-actions');
    if (!actions) return;
    var style = document.createElement('style');
    style.textContent =
      '.atrg-notify-wrap{position:relative;display:inline-flex}' +
      '#atrg-notify-badge{position:absolute;top:-6px;right:-6px;background:#e4572e;color:#fff;border-radius:999px;min-width:20px;height:20px;font-size:12px;line-height:20px;text-align:center;padding:0 5px;font-weight:700}' +
      '#atrg-notify-panel{position:fixed;top:64px;right:12px;z-index:95;width:min(420px,calc(100vw - 24px));max-height:76dvh;overflow:auto;background:var(--surface,#fff);color:var(--ink,#123);border:1px solid var(--line,#c9e6df);border-radius:14px;box-shadow:0 18px 50px rgba(10,70,80,.25);padding:1rem}' +
      '.atrg-notify-row{display:flex;align-items:stretch;gap:.5rem;border-bottom:1px solid var(--line,#e3efec);touch-action:pan-y;transition:transform .15s}' +
      '.atrg-notify-item{flex:1;display:block;text-align:left;background:none;border:0;padding:.8rem .2rem;cursor:pointer;color:inherit;font-size:1.05rem;min-height:56px}' +
      '.atrg-notify-clear{align-self:center;min-height:52px;min-width:76px;font-size:1rem;font-weight:700;border-radius:12px;border:1px solid #e4572e;background:#fff3ee;color:#9c3418;cursor:pointer}' +
      '.atrg-notify-empty{font-size:1.1rem;padding:1rem .2rem}' +
      '#atrg-notify-clearall{min-height:56px;font-size:1.05rem;font-weight:700}' +
      '.atrg-notify-item strong,.atrg-notify-item span,.atrg-notify-item small{display:block}' +
      '.atrg-notify-item.is-unread strong{color:#0b6e8c}' +
      '.atrg-notify-toggle{display:flex;gap:.6rem;align-items:center;font-weight:600;min-height:44px}' +
      '.atrg-call-dropdown{margin:.8rem 0;padding:.4rem .8rem;border:1px solid var(--line,#c9e6df);border-radius:12px}' +
      '.atrg-call-dropdown summary{min-height:44px;display:flex;align-items:center;font-weight:700;cursor:pointer}' +
      '.atrg-owner-list{margin:.1rem 0 .9rem}.atrg-owner-list-head{margin:.6rem 0 .3rem}.atrg-person-row{margin:.3rem 0;display:flex;flex-wrap:wrap;gap:.4rem;align-items:center;min-height:44px}.atrg-person-row .portal-btn{min-height:44px}.atrg-co-form{margin-top:.6rem}';
    document.head.appendChild(style);
    var wrap = document.createElement('span');
    wrap.className = 'atrg-notify-wrap';
    wrap.innerHTML = '<button class="portal-btn portal-btn-outline" id="atrg-notify-bell" type="button" aria-label="Notifications">' +
      '<i class="fas fa-bell"></i> Alerts</button><span id="atrg-notify-badge" hidden>0</span>';
    actions.insertBefore(wrap, actions.firstChild);
    var panel = document.createElement('div');
    panel.id = 'atrg-notify-panel'; panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Notifications');
    panel.innerHTML = '<p class="portal-card-title">Notifications</p>' +
      '<p class="portal-muted portal-small">New estimates, guest messages, parts in, and call-the-guest alerts.</p>' +
      '<div id="atrg-notify-list"><p class="portal-muted portal-small">Checking…</p></div>' +
      '<div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.8rem;">' +
      '<button type="button" class="portal-btn" id="atrg-notify-clearall">Clear All Alerts</button>' +
      '<button type="button" class="portal-btn portal-btn-outline" id="atrg-notify-readall">Mark All Read</button>' +
      '<button type="button" class="portal-btn portal-btn-outline portal-btn-sm" id="atrg-notify-push">Turn On Alerts And Notifications</button>' +
      '<button type="button" class="portal-btn portal-btn-outline portal-btn-sm" id="atrg-notify-close">Close</button></div>' +
      '<p class="portal-muted portal-small" id="atrg-notify-push-status"></p>';
    document.body.appendChild(panel);
    wrap.querySelector('#atrg-notify-bell').addEventListener('click', function () {
      panel.hidden = !panel.hidden;
      if (!panel.hidden) { renderPanel(); refresh(); paintPushState(panel.querySelector('#atrg-notify-push'), panel.querySelector('#atrg-notify-push-status')); }
    });
    panel.querySelector('#atrg-notify-close').addEventListener('click', closePanel);
    panel.querySelector('#atrg-notify-clearall').addEventListener('click', function () {
      clearAlerts(visibleNotifications(current, clearedIds()).map(function (n) { return n.id; }));
    });
    panel.querySelector('#atrg-notify-readall').addEventListener('click', function () {
      var ids = readIds();
      current.forEach(function (n) { if (ids.indexOf(n.id) === -1) ids.push(n.id); });
      saveRead(ids); renderBell(); renderPanel();
    });
    panel.querySelector('#atrg-notify-push').addEventListener('click', function () {
      togglePush(panel.querySelector('#atrg-notify-push'), panel.querySelector('#atrg-notify-push-status'));
    });
    paintPushState(panel.querySelector('#atrg-notify-push'), panel.querySelector('#atrg-notify-push-status'));
    refresh();
    setInterval(refresh, 60000);
    var drawerBody = document.getElementById('portal-drawer-body');
    if (drawerBody && window.MutationObserver) {
      new MutationObserver(function () {
        if (window.atrCurrentTicketId) drawerCard(String(window.atrCurrentTicketId));
      }).observe(drawerBody, { childList: true, subtree: false });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inject);
  else inject();
})();
