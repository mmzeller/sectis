/* ===================== Popovers, sheets, dialogs, toasts ===================== */
const layers = [];
function openLayer({ html, cls = '', anchor = null, modal = false, onMount, onClose, wide = false, dim }) {
  const root = $('#layer');
  const scrim = document.createElement('div');
  scrim.className = 'scrim' + (modal || isMobile() || dim ? ' dim' : '');
  const el = document.createElement('div');
  el.className = (modal ? 'modal ' : 'pop ') + (wide ? 'wide ' : '') + cls;
  el.setAttribute('role', 'dialog');
  el.innerHTML = html;
  root.append(scrim, el);
  const L = { el, scrim, onClose, anchor };
  layers.push(L);
  scrim.addEventListener('pointerdown', (e) => { e.preventDefault(); closeLayer(L); });
  if (!modal) placePop(el, anchor);
  if (onMount) onMount(el, L);
  return L;
}
function placePop(el, anchor) {
  if (isMobile()) return;
  const r = anchor && anchor.isConnected ? anchor.getBoundingClientRect()
    : anchor && typeof anchor.x === 'number' ? { left: anchor.x, right: anchor.x, top: anchor.y, bottom: anchor.y, width: 0 } // a pointer position (right-click)
    : { left: innerWidth / 2, right: innerWidth / 2, top: innerHeight / 3, bottom: innerHeight / 3, width: 0 };
  const pw = el.offsetWidth, ph = el.offsetHeight;
  let x = r.left + r.width / 2 - pw / 2; x = clamp(x, 12, innerWidth - pw - 12);
  let y = r.bottom + 6; if (y + ph > innerHeight - 12) y = Math.max(12, r.top - ph - 6);
  el.style.left = x + 'px'; el.style.top = y + 'px';
  // it opens out of what you clicked: from its top edge when below it, its bottom edge when above
  el.style.setProperty('--pop-ox', clamp(r.left + r.width / 2 - x, 0, pw) + 'px');
  el.style.setProperty('--pop-oy', y >= r.bottom ? '0px' : ph + 'px');
}
function closeLayer(L = layers[layers.length - 1]) {
  if (!L) return;
  const i = layers.indexOf(L); if (i < 0) return;
  layers.splice(i, 1); L.el.remove(); L.scrim.remove();
  if (L.onClose) L.onClose();
  // the window underneath (Settings, say) can catch up with what changed while it was covered
  const under = layers[layers.length - 1];
  if (under && under.onReveal && under.el.isConnected) under.onReveal();
}
function closeAllLayers() { while (layers.length) closeLayer(); }
const topLayer = () => layers[layers.length - 1];

/* ---- toasts ---- */
function toast(msg, opts = {}) {
  const box = $('#toasts'); if (!box) return;
  const el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status');
  el.innerHTML = `<span class="t-msg">${esc(msg)}</span>${opts.undo ? '<button data-t="undo">Undo</button>' : ''}${opts.action ? `<button data-t="act">${esc(opts.action)}</button>` : ''}`;
  box.append(el);
  while (box.children.length > 3) box.firstChild.remove();
  const kill = () => el.remove();
  el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.t === 'undo') undo(); if (b.dataset.t === 'act' && opts.fn) opts.fn(); kill(); });
  setTimeout(kill, opts.ms || (opts.undo || opts.action ? 5200 : 2600));
}

/* ---- dialogs (the viewer can't show native confirm()) ---- */
function confirmDialog({ title, body, ok = 'OK', danger = false, cancel = 'Cancel' }) {
  return new Promise((resolve) => {
    let done = false;
    const L = openLayer({ modal: true, cls: 'narrow', html: `<div class="modal-h"><h2>${esc(title)}</h2></div><div class="modal-b"><p style="margin:0">${body || ''}</p></div><div class="modal-f"><button class="btn" data-r="0">${esc(cancel)}</button><button class="btn ${danger ? 'danger' : 'primary'}" data-r="1">${esc(ok)}</button></div>`,
      onClose: () => { if (!done) resolve(false); },
      onMount: (el) => { el.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (!b) return; done = true; closeLayer(L); resolve(b.dataset.r === '1'); }); $('[data-r="1"]', el).focus(); } });
  });
}
function choiceDialog({ title, body, choices }) {
  return new Promise((resolve) => {
    let done = false;
    const L = openLayer({ modal: true, cls: 'narrow', html: `<div class="modal-h"><h2>${esc(title)}</h2></div><div class="modal-b"><p style="margin:0">${body || ''}</p></div><div class="modal-f"><button class="btn" data-r="">Cancel</button>${choices.map((c) => `<button class="btn ${c.primary ? 'primary' : c.danger ? 'danger' : ''}" data-r="${c.id}">${esc(c.label)}</button>`).join('')}</div>`,
      onClose: () => { if (!done) resolve(null); },
      onMount: (el) => { el.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (!b) return; done = true; closeLayer(L); resolve(b.dataset.r || null); }); { const p = $('.btn.primary', el); if (p) p.focus(); } } });
  });
}

/* ---- menus ---- */
function openMenu(anchor, items, opts = {}) {
  const html = items.map((it, i) => it.sep ? '<div class="menu-sep"></div>' : it.header ? `<div class="menu-h">${esc(it.header)}</div>` :
    `<button class="menu-i${it.danger ? ' danger' : ''}" data-mi="${i}" ${it.disabled ? 'disabled' : ''}>${it.iconHTML || (it.icon ? ic(it.icon) : '')}<span>${esc(it.label)}</span>${it.hint ? `<span class="hint">${esc(it.hint)}</span>` : ''}</button>`).join('');
  const L = openLayer({ html, anchor, cls: 'menu', onMount: (el) => {
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-mi]'); if (!b) return; const it = items[+b.dataset.mi]; closeLayer(L); if (it.fn) it.fn(); });
    listKeys(el, '.menu-i:not([disabled])');
  } });
  return L;
}
/* arrow-key navigation for any list of buttons inside a layer */
function listKeys(el, sel, input) {
  let k = -1;
  const items = () => $$(sel, el);
  const mark = () => { items().forEach((b, i) => b.classList.toggle('kbd', i === k)); const b = items()[k]; if (b) b.scrollIntoView({ block: 'nearest' }); };
  (input || el).addEventListener('keydown', (e) => {
    const n = items().length; if (!n) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); k = (k + 1) % n; mark(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); k = (k - 1 + n) % n; mark(); }
    else if (e.key === 'Enter' && k >= 0 && items()[k]) { e.preventDefault(); e.stopPropagation(); items()[k].click(); }
  });
  el.tabIndex = -1; if (!input) el.focus({ preventScroll: true });
  return { reset: () => { k = -1; mark(); }, first: () => { k = 0; mark(); } };
}

/* ---- calendar ----
   o.minDate: days before it can't be picked (like maxDate after it). o.range ({ a, b }) shades
   the days from a to b; o.mark rings one more day (named o.markLabel), like the deadline while
   you pick a start. */
function calHTML(y, m, selected, allowPast, maxDate = null, o = {}) {
  const ws = S.settings.weekStart || 0, T = T0(), lo = o.minDate || null, rg = o.range || null;
  const first = new Date(y, m, 1).getDay(), offset = (first - ws + 7) % 7, n = daysInMonth(y, m);
  let cells = '';
  for (let i = 0; i < 7; i++) cells += `<span class="wd">${WD[(i + ws) % 7].slice(0, 2)}</span>`;
  for (let i = 0; i < offset; i++) cells += '<span></span>';
  for (let d = 1; d <= n; d++) {
    const s = dateFromParts(y, m, d);
    const cls = ['cal-d'], off = (maxDate && s > maxDate) || (lo && s < lo);
    if (s === T) cls.push('today'); if (s === selected) cls.push('sel'); if ((!allowPast && s < T) || off) cls.push('past');
    if (rg && s > rg.a && s < rg.b) cls.push('rg');
    const marked = o.mark && s === o.mark && s !== selected;
    if (marked) cls.push('mark');
    cells += `<button class="${cls.join(' ')}" data-date="${s}"${off ? ' disabled' : ''} aria-label="${fmtDate(s)}${marked && o.markLabel ? ', ' + o.markLabel : ''}"${marked && o.markLabel ? ` title="${esc(o.markLabel)}"` : ''}>${s === T ? '★' : d}</button>`;
  }
  return `<div class="cal-h"><button class="ib" data-cal="-1" aria-label="Previous month">${ic('chevL')}</button><span>${MONTHS[m]} ${y}</span><button class="ib" data-cal="1" aria-label="Next month">${ic('chevR')}</button></div><div class="cal-g">${cells}</div>`;
}

/* ---- When picker ----
   (Deadline… and Start Date… open the dates picker below, on its Starts tab: openWhen(ids, anchor, 'deadline').) */
function openWhen(ids, anchor, mode = 'when') {
  if (mode !== 'when') return openDates(ids, anchor); // a start date first, then the deadline
  ids = ids.filter((id) => itemById(id));
  if (!ids.length) return;
  const items = itemsFor(ids);
  const x0 = items[0];
  if (x0.isTemplate) { openRepeat(x0.id, anchor); return; }
  const sel = x0.when;
  let view = pd(sel || T0()); let cy = view.getFullYear(), cm = view.getMonth();
  let pendingRem = x0.reminder || null, remOpen = !!x0.reminder;
  const hasDate = () => items.some((x) => x.when);
  // in a project with a When, clearing one puts it back to the project's date (43-follow.js)
  const homes = [...new Set(items.map(whenHome))];
  const home = homes.length === 1 && homes[0] && homes[0].start === 'anytime' && homes[0].when ? homes[0] : null;
  const allHomesDated = homes.every((h) => h && h.start === 'anytime' && h.when);
  const from = items.every((x) => whenParent(x)) ? whenParent(x0) : null;
  const clearLabel = home ? `Same as ${tlShort(pTitle(home), 30)}` : allHomesDated ? 'Same as Their Projects' : 'Clear';
  // its deadline is ringed on the calendar, for reference
  const dl = items.map((x) => x.deadline).filter(Boolean).sort()[0] || null;
  const remHTML = () => remOpen ? `<div class="pk-rem">${ic('bell')}<input type="time" id="pk-time" value="${pendingRem || '09:00'}" aria-label="Reminder time"><button class="ib" data-pk="rem-clear" aria-label="Remove reminder">${ic('x')}</button></div>` : `<button class="pk-opt" data-pk="rem-add">${ic('bell')}Add Reminder</button>`;
  const cal = (s = sel) => calHTML(cy, cm, s, false, null, dl ? { mark: dl, markLabel: 'Deadline' } : {});
  const build = () => `<div class="pk-h">When${from && items.length === 1 ? `<span class="pk-from"> · same as ${esc(tlShort(pTitle(from), 30))}</span>` : ''}</div>
    <input class="pk-in" id="pk-in" placeholder="tomorrow, fri, oct 24, in 2 weeks…" autocomplete="off" aria-label="Type a date">
    <div class="pk-hint" id="pk-hint"></div>
    <button class="pk-opt today${x0.when && x0.when <= T0() && !x0.evening ? ' on' : ''}" data-pk="today">${ic('star')}Today</button><button class="pk-opt evening${isEveningItem(x0) ? ' on' : ''}" data-pk="evening">${ic('moon')}This Evening</button>
    <div class="cal" id="cal">${cal()}</div>
    <button class="pk-opt someday${x0.start === 'someday' ? ' on' : ''}" data-pk="someday">${ic('box')}Someday</button><div id="pk-remwrap">${remHTML()}</div>
    <button class="pk-clear${from ? ' on' : ''}" data-pk="clear"${home || allHomesDated ? ' title="Start when its project does, and move when the project’s date moves"' : ''}>${esc(clearLabel)}</button>`;
  const L = openLayer({ html: build(), anchor, cls: 'picker', onMount: (el) => {
    const inp = $('#pk-in', el), hint = $('#pk-hint', el);
    const apply = (choice) => { closeLayer(L); applyWhen(ids, choice, remOpen ? (pendingRem || '09:00') : null); };
    inp.addEventListener('input', () => {
      const p = parseDateText(inp.value);
      hint.textContent = inp.value.trim() ? (p ? '→ ' + describeParsed(p) : 'Keep typing — try “fri” or “oct 24”') : '';
      hint.classList.toggle('bad', !p);
      if (p && p.date) { const d = pd(p.date); cy = d.getFullYear(); cm = d.getMonth(); $('#cal', el).innerHTML = cal(p.date); }
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return; e.preventDefault();
      const p = parseDateText(inp.value); if (!p) return;
      if (p.special === 'anytime') return apply('clear');
      apply(p.date ? { date: p.date } : p.special);
    });
    el.addEventListener('click', (e) => {
      const c = e.target.closest('[data-cal]');
      if (c) { cm += +c.dataset.cal; if (cm < 0) { cm = 11; cy--; } if (cm > 11) { cm = 0; cy++; } $('#cal', el).innerHTML = cal(); return; }
      const d = e.target.closest('[data-date]'); if (d) { apply({ date: d.dataset.date }); return; }
      const b = e.target.closest('[data-pk]'); if (!b) return;
      const k = b.dataset.pk;
      if (k === 'rem-add') { remOpen = true; pendingRem = pendingRem || '09:00'; $('#pk-remwrap', el).innerHTML = remHTML(); if (hasDate()) applyReminder(ids, pendingRem); const ti = $('#pk-time', el); if (ti && !isCoarse()) ti.focus(); return; }
      if (k === 'rem-clear') { remOpen = false; pendingRem = null; $('#pk-remwrap', el).innerHTML = remHTML(); if (hasDate()) applyReminder(ids, null); return; }
      apply(k);
    });
    el.addEventListener('change', (e) => { if (e.target.id === 'pk-time') { pendingRem = e.target.value || null; if (hasDate()) applyReminder(ids, pendingRem); } });
    if (!isCoarse()) inp.focus({ preventScroll: true });
  } });
  return L;
}

/* ---- Dates picker: a start date, then a deadline ----
   Deadline… (D), Start Date… and dropping to-dos on Deadlines or the Timeline all open it on the
   Starts tab: when can it start? Then the Deadline tab: when is it due? The start date is the
   When date: a to-do waits in Upcoming until then, and a project's to-dos and sub-projects without
   a date of their own start then too (43-follow.js). So a deadline no longer has to mean
   "starting today": the Timeline's bar begins on the start.
   - Starts: pick a day (or type one) and it moves on to the Deadline tab. Skip (no start yet) or
     Next (keep the one it has) moves on without changing it, as does Return with nothing typed.
     Clear Start Date (or Same as …, for one in a project with a When) clears it and moves on.
   - Deadline: pick a day and it closes. Same Day as Start makes it due the day it starts (each
     its own start, for several); typing "same" does too. Return with nothing typed keeps the
     deadline it has. Clear Deadline takes it off.
   - The calendar shades the days between the two, previews the span on hover, and rings the
     other one. A deadline can't come before the start (those days are greyed out); a start can
     be after the old deadline, since a new deadline comes next (the Deadline tab says so).
   - Repeating to-dos (templates) only have the Deadline tab: their When is the repeat schedule. */
function openDates(ids, anchor, tab = 'start') {
  ids = ids.filter((id) => itemById(id));
  if (!ids.length) return;
  const items = () => itemsFor(ids);
  const canStart = items().every((x) => !x.isTemplate);
  if (!canStart) tab = 'deadline';
  const T = () => T0();
  // one value for all of them, or undefined when they differ
  const same = (f) => { const v = items().map(f); return v.every((y) => y === v[0]) ? v[0] : undefined; };
  const startOf = (x) => (x.start === 'someday' ? 'someday' : x.start === 'anytime' && x.when ? x.when : null);
  const stV = () => same(startOf), dlV = () => same((x) => x.deadline || null);
  const dateOnly = (v) => (v && v !== 'someday' ? v : null);
  // a deadline no earlier than the latest start
  const minDeadline = () => items().map((x) => dateOnly(startOf(x))).filter(Boolean).sort().pop() || null;
  const allStart = () => canStart && items().every((x) => dateOnly(startOf(x)));
  const dueEarly = () => items().filter((x) => x.deadline && dateOnly(startOf(x)) && x.deadline < startOf(x));
  const fmtShort = (d) => (d === T() ? 'Today' : fmtDate(d, { weekday: false }));
  const valText = (v) => (v === undefined ? 'Mixed' : v === 'someday' ? 'Someday' : v ? fmtShort(v) : '');
  const following = () => { const xs = items(); return xs.every((x) => whenParent(x)) ? whenParent(xs[0]) : null; };
  let cy, cm;
  const aim = () => {
    const dl = dlV(), lo = minDeadline();
    const v = tab === 'start' ? dateOnly(stV()) : (dl && !(lo && dl < lo) ? dl : null) || dateOnly(stV());
    const d = pd(v || T()); cy = d.getFullYear(); cm = d.getMonth();
  };
  aim();
  const cal = (pick) => {
    const s = dateOnly(stV()), dl = dlV() || null;
    if (tab === 'start') {
      const sel = pick || s;
      return calHTML(cy, cm, sel, false, null, { range: sel && dl && sel < dl ? { a: sel, b: dl } : null, mark: dl, markLabel: 'Deadline' });
    }
    const sel = pick || dl;
    return calHTML(cy, cm, sel, true, null, { minDate: minDeadline(), range: s && sel && s < sel ? { a: s, b: sel } : null, mark: s, markLabel: 'Starts' });
  };
  const note = () => {
    const xs = items();
    if (tab === 'deadline') {
      const early = dueEarly();
      if (!early.length) return '';
      return xs.length === 1 ? `Its deadline (${esc(fmtShort(early[0].deadline))}) is before it starts. Pick a new one.` : `${early.length === xs.length ? 'Their deadlines are' : 'Some deadlines are'} before they start. Pick a new one.`;
    }
    const from = following();
    if (from) return `Same as ${esc(tlShort(pTitle(from), 30))}: it moves when the project’s does.`;
    if (xs.every((x) => x.type === 'project')) return 'Its to-dos and sub-projects without a date of their own start then too.';
    return 'It waits in Upcoming until then.';
  };
  const clearLabel = () => {
    if (tab === 'deadline') return 'Clear Deadline';
    const homes = [...new Set(items().map(whenHome))];
    const home = homes.length === 1 && homes[0] && homes[0].start === 'anytime' && homes[0].when ? homes[0] : null;
    return home ? `Same as ${tlShort(pTitle(home), 30)}` : homes.every((h) => h && h.start === 'anytime' && h.when) ? 'Same as Their Projects' : 'Clear Start Date';
  };
  const tabHTML = (k, label, icon, v) => `<button class="pk-tab${tab === k ? ' on' : ''}" data-pk-tab="${k}" aria-pressed="${tab === k}">${ic(icon)}<span class="pk-tab-t"><span class="pk-tab-l">${label}</span><span class="pk-tab-v${v ? '' : ' none'}">${esc(v || 'None')}</span></span></button>`;
  const sameHTML = () => {
    if (tab !== 'deadline' || !allStart()) return '';
    const s = dateOnly(stV());
    return `<button class="pk-opt same${s && dlV() === s ? ' on' : ''}" data-pk="same">${ic('flag')}${s ? 'Same Day as Start' : 'Same Day as Each Starts'}${s ? `<span class="pk-opt-d">${esc(fmtShort(s))}</span>` : ''}</button>`;
  };
  const footHTML = () => {
    if (tab === 'deadline') return `<button class="pk-clear" data-pk="clear"${dlV() === null ? ' disabled' : ''}>Clear Deadline</button>`;
    const v = stV(), clear = v !== null && !following();
    return `<div class="pk-row">${clear ? `<button class="pk-clear" data-pk="clear">${esc(clearLabel())}</button>` : ''}<button class="pk-clear pk-next" data-pk="next">${v === null ? 'Skip' : 'Next'}${ic('chevR')}</button></div>`;
  };
  const build = () => `${canStart ? `<div class="pk-tabs" role="group" aria-label="Dates">${tabHTML('start', 'Starts', 'calendar', valText(stV()))}${tabHTML('deadline', 'Deadline', 'flag', valText(dlV()))}</div>` : '<div class="pk-h">Deadline</div>'}
    <input class="pk-in" id="pk-in" placeholder="${tab === 'start' ? 'tomorrow, jan 5, in 2 weeks…' : canStart ? 'fri, next month, same…' : 'fri, next month, 11/30…'}" autocomplete="off" aria-label="Type ${tab === 'start' ? 'a start date' : 'a deadline'}">
    <div class="pk-hint" id="pk-hint"></div>
    ${sameHTML()}
    <div class="cal" id="cal">${cal()}</div>
    ${note() ? `<div class="pk-note${tab === 'deadline' ? ' warn' : ''}">${note()}</div>` : ''}
    ${footHTML()}`;
  let L = null;
  const redraw = () => { L.el.innerHTML = build(); const inp = $('#pk-in', L.el); if (inp && !isCoarse()) inp.focus({ preventScroll: true }); };
  const go = (k) => { tab = k; aim(); redraw(); };
  /* a start: { date }, 'today', 'evening', 'someday' or 'clear'. Then on to the deadline */
  // (no "Moved to…" toast: the Starts tab shows the new date, and a toast would cover the picker on iPhone; ⌘Z undoes it)
  const setStart = (choice) => { commit('Start Date', () => items().forEach((x) => scheduleItems(x, choice))); if (L.el.isConnected) go('deadline'); };
  const setDeadline = (date) => { closeLayer(L); applyDeadline(ids, date); };
  // each due the day it starts
  const setSame = () => {
    closeLayer(L);
    commit('Deadline', () => items().forEach((x) => { const s = dateOnly(startOf(x)); if (s) { x.deadline = s; touch(x); } }));
  };
  const isSame = (raw) => /^(same|same day|start|same as start)$/.test(String(raw || '').trim().toLowerCase());
  // what typing gives: { date } for a day, or a word; null when it isn't one, with why
  const read = (raw) => {
    if (tab === 'deadline' && isSame(raw)) return allStart() ? { same: true, why: `→ Same day as it starts${dateOnly(stV()) ? ` (${fmtShort(stV())})` : ''}` } : { why: 'It has no start date yet' };
    const p = parseDateText(raw); if (!p) return { why: 'Keep typing — try “fri” or “oct 24”' };
    const date = p.date || (p.special === 'today' || p.special === 'evening' ? T() : null);
    if (tab === 'deadline') {
      if (!date) return { why: 'A deadline needs a day' };
      const lo = minDeadline(); if (lo && date < lo) return { why: `That’s before it starts (${fmtShort(lo)})` };
    }
    return { p, date };
  };
  L = openLayer({ html: build(), anchor, cls: 'picker dates', onMount: (el) => {
    el.addEventListener('input', (e) => {
      if (e.target.id !== 'pk-in') return;
      const inp = e.target, hint = $('#pk-hint', el), r = read(inp.value);
      hint.textContent = inp.value.trim() ? (r.p ? '→ ' + describeParsed(r.p) : r.why) : '';
      hint.classList.toggle('bad', !r.p && !r.same);
      if (r.p && r.date) { const d = pd(r.date); cy = d.getFullYear(); cm = d.getMonth(); $('#cal', el).innerHTML = cal(r.date); }
    });
    el.addEventListener('keydown', (e) => {
      if (e.target.id !== 'pk-in' || e.key !== 'Enter') return; e.preventDefault();
      if (!e.target.value.trim()) { if (tab === 'start' && canStart) go('deadline'); else closeLayer(L); return; } // nothing typed: keep it and move on
      const r = read(e.target.value);
      if (r.same) return setSame();
      if (!r.p) return;
      if (tab === 'deadline') return setDeadline(r.date);
      const sp = r.p.special;
      setStart(sp === 'anytime' ? 'clear' : r.p.date ? { date: r.p.date } : sp);
    });
    el.addEventListener('click', (e) => {
      const t = e.target.closest('[data-pk-tab]'); if (t) { if (t.dataset.pkTab !== tab) go(t.dataset.pkTab); return; }
      const c = e.target.closest('[data-cal]');
      if (c) { cm += +c.dataset.cal; if (cm < 0) { cm = 11; cy--; } if (cm > 11) { cm = 0; cy++; } $('#cal', el).innerHTML = cal(); return; }
      const d = e.target.closest('[data-date]');
      if (d && !d.disabled) { if (tab === 'start') setStart({ date: d.dataset.date }); else setDeadline(d.dataset.date); return; }
      const b = e.target.closest('[data-pk]'); if (!b || b.disabled) return;
      const k = b.dataset.pk;
      if (k === 'next') go('deadline');
      else if (k === 'same') setSame();
      else if (k === 'clear') { if (tab === 'start') setStart('clear'); else setDeadline(null); }
    });
    // hovering a day previews the span it would make with the other date
    el.addEventListener('pointerover', (e) => {
      const h = e.target.closest('.cal-d'), v = h && !h.disabled ? h.dataset.date : null;
      const s = dateOnly(stV()), dl = dlV() || null;
      const a = tab === 'start' ? v || s : s, b = tab === 'start' ? dl : v || dl;
      $$('.cal-d', el).forEach((c) => c.classList.toggle('rg', !!(a && b && c.dataset.date > a && c.dataset.date < b)));
    });
    const inp = $('#pk-in', el); if (inp && !isCoarse()) inp.focus({ preventScroll: true });
  } });
  return L;
}

/* ---- Tags picker ---- */
function openTagPicker(ids, anchor, kind = 'item') {
  const targets = () => kind === 'area' ? ids.map(getA).filter(Boolean) : itemsFor(ids);
  const build = (q = '') => {
    const ql = q.trim().toLowerCase();
    // groups are headings: shown when one of their tags is, and typing a group's name shows all of its tags
    const tree = tagTree(), groupOf = (tag) => { let p = tag, g = 0; while (p && !p.group && p.parentId && g++ < 8) p = getTag(p.parentId); return p && p.group ? p : null; };
    const hit = (n) => !ql || n.tag.title.toLowerCase().includes(ql) || (groupOf(n.tag) && groupOf(n.tag).title.toLowerCase().includes(ql));
    const shown = tree.filter((n) => !n.tag.group && hit(n)), withGroups = new Set(shown.map((n) => groupOf(n.tag)).filter(Boolean).map((g) => g.id));
    // tags outside any group first, then each group under its heading, so a heading's tags are clearly its own
    const order = tree.filter((n) => !groupOf(n.tag)).concat(tree.filter((n) => groupOf(n.tag)));
    const rows = order.filter((n) => (n.tag.group ? withGroups.has(n.tag.id) : shown.includes(n))).map((n) => {
      if (n.tag.group) return `<div class="pick-grp" role="presentation">${esc(n.tag.title)}</div>`;
      const ts = targets(); const count = ts.filter((x) => x.tags.includes(n.tag.id)).length;
      return `<button class="pick-i" data-tag="${n.tag.id}" style="padding-left:${10 + n.depth * 16}px">${ic('tag', 'tc-ic ' + tcls(n.tag))}<span>${esc(n.tag.title)}</span>${count === ts.length && count ? `<span class="check">${ic('check')}</span>` : count ? '<span class="partial">–</span>' : ''}</button>`;
    }).join('');
    const exact = S.tags.some((t) => t.title.toLowerCase() === ql); // a group's name too: no tag of the same name
    return rows + (ql && !exact ? `<button class="pick-i" data-new="1">${ic('plus')}<span>Create tag “${esc(q.trim())}”</span></button>` : '') + (!rows && !ql ? '<p class="note" style="padding:6px 10px">No tags yet. Type a name to create one.</p>' : '');
  };
  const L = openLayer({ anchor, cls: 'tags-pop', html: `<div class="pk-h">Tags</div><input class="pk-in" id="tg-in" placeholder="Find or create a tag" autocomplete="off" aria-label="Tag name"><div class="pick-list" id="tg-list">${build()}</div><div class="pk-sep"></div><button class="menu-i" data-manage="1">${ic('edit')}<span>Manage Tags…</span></button>`,
    onMount: (el) => {
      const inp = $('#tg-in', el), list = $('#tg-list', el);
      const nav = listKeys(el, '.pick-i', inp);
      const refresh = () => { list.innerHTML = build(inp.value); nav.reset(); };
      const toggle = (tagId) => {
        if (kind === 'area') { const a = getA(ids[0]); commit('Tags', () => { a.tags = a.tags.includes(tagId) ? a.tags.filter((t) => t !== tagId) : a.tags.concat(tagId); }); }
        else toggleTagOn(ids, tagId);
        refresh();
      };
      inp.addEventListener('input', refresh);
      inp.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || $('.pick-i.kbd', el)) return; e.preventDefault();
        const q = inp.value.trim(); if (!q) { closeLayer(L); return; }
        const exact = S.tags.find((t) => t.title.toLowerCase() === q.toLowerCase());
        if (exact && exact.group) { toast(`“${exact.title}” is a group. Pick one of its tags.`); return; }
        if (exact) toggle(exact.id); else { let t; commit('New Tag', () => { t = findOrCreateTag(q); }, { render: false }); if (t) toggle(t.id); }
        inp.value = ''; refresh();
      });
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-manage]')) { closeLayer(L); openTagManager(); return; }
        const b = e.target.closest('.pick-i'); if (!b) return;
        if (b.dataset.new) { let t; commit('New Tag', () => { t = findOrCreateTag(inp.value); }, { render: false }); if (t) toggle(t.id); inp.value = ''; refresh(); return; }
        toggle(b.dataset.tag);
      });
      if (!isCoarse()) inp.focus({ preventScroll: true });
    } });
  return L;
}

/* ---- Move picker ----
   To-dos go to the Inbox, an area or a project (sub-projects listed under theirs). Projects go to
   an area, to no area, or inside another project; opts.areasOnly leaves the projects out.
   With opts.onPick it's a picker for anything that needs a place: ids can be empty, opts.cur
   ({ areaId } or { projectId }) says which place is ticked, opts.noInbox and opts.noAreas leave
   those out (areas then only head their projects), opts.placeholder names what you're finding. */
function openMove(ids, anchor, opts = {}) {
  const items = itemsFor(ids);
  const projectsOnly = items.length ? items.every((x) => x.type === 'project') : !!opts.areasOnly;
  const cur = opts.cur || items[0] || {};
  const check = `<span class="check">${ic('check')}</span>`;
  const build = (q = '') => {
    const ql = q.trim().toLowerCase(); const m = (s) => !ql || (s || '').toLowerCase().includes(ql);
    let out = '';
    const prow = ({ p, depth }, extra) => `<button class="pick-i p${extra}"${depth && !ql ? ` style="--d:${Math.min(depth, 6)}"` : ''} data-to="project:${p.id}">${projIc(p, '', projectProgress(p).frac)}<span>${esc(pTitle(p))}${depth && ql ? `<small class="pick-in">${esc(projPath(parentOf(p)))}</small>` : ''}</span>`;
    if (projectsOnly) {
      const curParent = parentOf(cur) ? cur.parentId : null;
      const can = (p) => items.every((x) => canNestIn(x, p));
      const rows = (areaId) => (opts.areasOnly ? [] : projTree(areaId)).filter((r) => can(r.p) && m(pTitle(r.p))).map((r) => prow(r, ' in') + (curParent === r.p.id ? check : '') + '</button>').join('');
      if (m('no area')) out += `<button class="pick-i" data-to="none">${ic('x')}<span>No Area</span>${!curParent && !cur.areaId ? check : ''}</button>`;
      out += rows(null);
      S.areas.slice().sort(byOrder).forEach((a) => {
        const pr = rows(a.id);
        if (m(aTitle(a))) out += `<button class="pick-i a" data-to="area:${a.id}">${ic('area')}<span>${esc(aTitle(a))}</span>${!curParent && cur.areaId === a.id ? check : ''}</button>`;
        else if (pr) out += `<div class="menu-h">${esc(aTitle(a))}</div>`;
        out += pr;
      });
      return out || '<p class="note" style="padding:6px 10px">No matching places.</p>';
    }
    const projRows = (areaId) => projTree(areaId).filter((r) => r.p.id !== opts.exclude && m(pTitle(r.p))).map((r) => prow(r, cur.projectId === r.p.id ? ' cur' : '') + '</button>').join('');
    if (!opts.noInbox && m('inbox')) out += `<button class="pick-i inbox" data-to="inbox">${ic('inbox')}<span>Inbox</span></button>`;
    out += projRows(null);
    S.areas.slice().sort(byOrder).forEach((a) => {
      const pr = projRows(a.id);
      if (!opts.noAreas && m(aTitle(a))) out += `<button class="pick-i a" data-to="area:${a.id}">${ic('area')}<span>${esc(aTitle(a))}</span></button>`;
      else if (pr) out += `<div class="menu-h">${esc(aTitle(a))}</div>`;
      out += pr;
    });
    return out || `<p class="note" style="padding:6px 10px">${opts.noAreas ? 'No matching projects.' : 'No matching lists.'}</p>`;
  };
  const find = esc(opts.placeholder || 'Find a list');
  const L = openLayer({ anchor, cls: 'move-pop', html: `<div class="pk-h">${esc(opts.title || 'Move')}</div><input class="pk-in" id="mv-in" placeholder="${find}" autocomplete="off" aria-label="${find}"><div class="pick-list" id="mv-list">${build()}</div>`,
    onMount: (el) => {
      const inp = $('#mv-in', el), list = $('#mv-list', el);
      const nav = listKeys(el, '.pick-i', inp);
      inp.addEventListener('input', () => { list.innerHTML = build(inp.value); nav.first(); });
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-to]'); if (!b) return;
        closeLayer(L);
        const [type, id] = b.dataset.to.split(':');
        if (opts.onPick) { opts.onPick({ type, id }); return; }
        moveItems(ids, { type, id });
      });
      if (!isCoarse()) inp.focus({ preventScroll: true });
    } });
  return L;
}

/* ---- Repeat editor ---- */
function openRepeat(id, anchor) {
  const t = itemById(id); if (!t) return;
  const tpl = t.isTemplate ? t : (t.templateId && itemById(t.templateId) && !itemById(t.templateId).trashed ? itemById(t.templateId) : null);
  const r = JSON.parse(JSON.stringify(tpl ? tpl.repeat : defaultRule(t.when && t.when > T0() ? t.when : T0())));
  if (!tpl) { if (t.reminder) r.reminder = t.reminder; if (t.evening) r.evening = true; if (t.deadline && t.when) r.deadlineDays = Math.max(0, diffDays(t.when, t.deadline)); }
  if (tpl && tpl.next) r.anchor = r.mode === 'after' ? tpl.next : r.anchor;
  r.monthly = r.monthly || { type: 'day', day: pd(r.anchor).getDate(), nth: 1, weekday: dow(r.anchor) };
  r.ends = r.ends || { type: 'never', date: null, count: 10 };
  const unit = () => ({ daily: 'day', weekly: 'week', monthly: 'month', yearly: 'year' }[r.freq]);
  const body = () => {
    const prev = previewOccurrences(Object.assign({}, r, { count: 0 }), 4);
    const ws = S.settings.weekStart || 0;
    return `<div class="seg" role="group" aria-label="Repeat type"><button data-rp-mode="schedule" class="${r.mode === 'schedule' ? 'on' : ''}">On a schedule</button><button data-rp-mode="after" class="${r.mode === 'after' ? 'on' : ''}">After completion</button></div>
    <div class="rp-row"><span>Repeat</span><select id="rp-freq" aria-label="Frequency">${['daily', 'weekly', 'monthly', 'yearly'].map((f) => `<option value="${f}" ${r.freq === f ? 'selected' : ''}>${f[0].toUpperCase() + f.slice(1)}</option>`).join('')}</select>
      <span>every</span><input type="number" id="rp-int" min="1" max="99" value="${r.interval}" aria-label="Interval"><span>${r.interval == 1 ? unit() : unit() + 's'}${r.mode === 'after' ? ' after completion' : ''}</span></div>
    ${r.mode === 'schedule' && r.freq === 'weekly' ? `<div class="rp-row"><span>On</span><div class="wd-pick">${[0, 1, 2, 3, 4, 5, 6].map((i) => (i + ws) % 7).map((d) => `<button data-rp-wd="${d}" class="${r.weekdays.includes(d) ? 'on' : ''}" aria-pressed="${r.weekdays.includes(d)}">${WD[d].slice(0, 2)}</button>`).join('')}</div></div>` : ''}
    ${r.mode === 'schedule' && r.freq === 'monthly' ? `<div class="rp-row"><span>On</span><select id="rp-mtype" aria-label="Monthly pattern"><option value="day" ${r.monthly.type === 'day' ? 'selected' : ''}>day</option><option value="nth" ${r.monthly.type === 'nth' ? 'selected' : ''}>the</option></select>
      ${r.monthly.type === 'day' ? `<select id="rp-mday" aria-label="Day of month">${Array.from({ length: 31 }, (_, i) => i + 1).map((d) => `<option value="${d}" ${r.monthly.day === d ? 'selected' : ''}>${ordinal(d)}</option>`).join('')}<option value="-1" ${r.monthly.day === -1 ? 'selected' : ''}>last day</option></select>`
      : `<select id="rp-nth" aria-label="Which week">${[1, 2, 3, 4, -1].map((n) => `<option value="${n}" ${r.monthly.nth === n ? 'selected' : ''}>${n === -1 ? 'last' : ordinal(n)}</option>`).join('')}</select><select id="rp-mwd" aria-label="Weekday">${WEEKDAYS.map((w, i) => `<option value="${i}" ${r.monthly.weekday === i ? 'selected' : ''}>${w}</option>`).join('')}</select>`}</div>` : ''}
    <div class="rp-row"><span>${r.mode === 'after' ? 'First on' : 'Starting'}</span><input type="date" id="rp-anchor" value="${r.anchor}" aria-label="Start date"></div>
    <div class="rp-row"><span>Deadline</span><select id="rp-dl" aria-label="Deadline"><option value="">None</option>${[0, 1, 2, 3, 5, 7, 14, 30].map((n) => `<option value="${n}" ${r.deadlineDays !== null && r.deadlineDays !== '' && +r.deadlineDays === n ? 'selected' : ''}>${n === 0 ? 'Same day' : plural(n, 'day') + ' later'}</option>`).join('')}</select></div>
    <div class="rp-row"><span>Reminder</span><input type="time" id="rp-rem" value="${r.reminder || ''}" aria-label="Reminder time">${r.reminder ? `<button class="link-btn" data-rp-clear-rem="1">Remove</button>` : ''}<label style="display:flex;align-items:center;gap:6px"><input type="checkbox" id="rp-eve" ${r.evening ? 'checked' : ''}>This Evening</label></div>
    <div class="rp-row"><span>Ends</span><select id="rp-ends" aria-label="Ends"><option value="never" ${r.ends.type === 'never' ? 'selected' : ''}>Never</option><option value="on" ${r.ends.type === 'on' ? 'selected' : ''}>On date</option><option value="after" ${r.ends.type === 'after' ? 'selected' : ''}>After</option></select>
      ${r.ends.type === 'on' ? `<input type="date" id="rp-end-date" value="${r.ends.date || addDays(r.anchor, 90)}" aria-label="End date">` : ''}${r.ends.type === 'after' ? `<input type="number" id="rp-end-count" min="1" max="999" value="${r.ends.count || 10}" aria-label="Number of times"><span>times</span>` : ''}</div>
    ${t.type === 'project' ? '<p class="note" style="margin:8px 0 0">Each copy is a new project with this project’s to-dos and sub-projects, scheduled for its start date.</p>' : ''}
    <div class="rp-prev"><b>${esc(ruleSummary(r))}</b><br>${prev.length ? (r.mode === 'after' ? 'First copy ' : 'Next: ') + prev.map((d) => esc(fmtDate(d, { weekday: true }))).join(' · ') : 'No dates match these settings.'}</div>`;
  };
  const L = openLayer({ modal: true, cls: 'narrow', html: `<div class="modal-h"><h2>Repeat</h2></div><div class="modal-b" id="rp-body">${body()}</div><div class="modal-f">${tpl ? `<button class="btn" data-rp="stop" style="margin-right:auto">Stop Repeating</button>` : ''}<button class="btn" data-rp="cancel">Cancel</button><button class="btn primary" data-rp="save">${tpl ? 'Save' : 'Repeat'}</button></div>`,
    onMount: (el) => {
      const redraw = () => { $('#rp-body', el).innerHTML = body(); };
      el.addEventListener('click', (e) => {
        const m = e.target.closest('[data-rp-mode]'); if (m) { r.mode = m.dataset.rpMode; if (r.mode === 'after' && r.freq === 'weekly') r.weekdays = [dow(r.anchor)]; redraw(); return; }
        const w = e.target.closest('[data-rp-wd]'); if (w) { const d = +w.dataset.rpWd; r.weekdays = r.weekdays.includes(d) ? r.weekdays.filter((x) => x !== d) : r.weekdays.concat(d); if (!r.weekdays.length) r.weekdays = [d]; redraw(); return; }
        if (e.target.closest('[data-rp-clear-rem]')) { r.reminder = null; redraw(); return; }
        const b = e.target.closest('[data-rp]'); if (!b) return;
        if (b.dataset.rp === 'cancel') { closeLayer(L); return; }
        if (b.dataset.rp === 'stop') { closeLayer(L); stopRepeating(tpl.id); return; }
        if (b.dataset.rp === 'save') {
          if (r.mode === 'schedule' && !firstOccurrence(r)) { toast('No dates match these settings'); return; }
          closeLayer(L);
          const tplId = setRepeat(tpl ? tpl.id : t.id, r);
          if (!tpl) toast(`${t.type === 'project' ? 'Project repeats' : 'Repeating'} ${ruleSummary(r).toLowerCase()}`);
          if (tplId && !ui.tplModal && !tpl) { /* stays in list as its first copy, or in Upcoming */ }
        }
      });
      el.addEventListener('change', (e) => {
        const id = e.target.id, v = e.target.value;
        if (id === 'rp-freq') { r.freq = v; if (v === 'weekly' && !r.weekdays.length) r.weekdays = [dow(r.anchor)]; }
        if (id === 'rp-int') r.interval = clamp(parseInt(v, 10) || 1, 1, 99);
        if (id === 'rp-mtype') r.monthly.type = v;
        if (id === 'rp-mday') r.monthly.day = +v;
        if (id === 'rp-nth') r.monthly.nth = +v;
        if (id === 'rp-mwd') r.monthly.weekday = +v;
        if (id === 'rp-anchor' && v) { r.anchor = v; if (r.freq === 'weekly' && r.weekdays.length === 1) r.weekdays = [dow(v)]; if (r.freq === 'monthly') { r.monthly.day = pd(v).getDate(); r.monthly.weekday = dow(v); } }
        if (id === 'rp-dl') r.deadlineDays = v === '' ? null : +v;
        if (id === 'rp-rem') r.reminder = v || null;
        if (id === 'rp-eve') r.evening = e.target.checked;
        if (id === 'rp-ends') { r.ends.type = v; if (v === 'on' && !r.ends.date) r.ends.date = addDays(r.anchor, 90); }
        if (id === 'rp-end-date') r.ends.date = v;
        if (id === 'rp-end-count') r.ends.count = clamp(parseInt(v, 10) || 1, 1, 999);
        redraw();
      });
    } });
  return L;
}
