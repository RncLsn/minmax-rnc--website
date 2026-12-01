// jump the page by dy pixels at once: the page scrolls smoothly (CSS), and Safari does not reliably honour
// behavior 'instant', so smooth scrolling is switched off for the jump itself
function jumpBy(dy) {
  const h = document.documentElement, prev = h.style.scrollBehavior;
  h.style.scrollBehavior = 'auto';
  window.scrollBy(0, dy);
  h.style.scrollBehavior = prev;
}
// the reader's own scrolling (wheel, touch drag, scroll keys, scrollbar) bumps userScrolls; scroll keeping in
// progress checks it and yields at once. Scroll events cannot tell the reader from jumpBy, so inputs are counted
let userScrolls = 0;
(function () {
  const bump = () => { userScrolls++; };
  const o = { passive: true, capture: true };
  addEventListener('wheel', bump, o);
  // a tap (no movement) is not scrolling: only a drag beyond a few pixels counts
  let x0 = 0, y0 = 0, moved = true;
  addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; moved = false; }, o);
  addEventListener('touchmove', (e) => {
    if (!moved && Math.hypot(e.touches[0].clientX - x0, e.touches[0].clientY - y0) > 6) { moved = true; bump(); }
  }, o);
  // the page's scrollbar: a press beside the content (classic bars) or on the root itself (overlay bars)
  addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && (e.clientX >= document.documentElement.clientWidth || e.target === document.documentElement)) bump();
  }, o);
  // scroll keys, unless a control uses them (bubble phase, so defaultPrevented is known)
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || !/^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/.test(e.key)) return;
    const t = e.target;
    if (t.closest && t.closest('input, textarea, select, [contenteditable], [role=slider], [role=listbox], [role=spinbutton]')) return;
    if (e.key === ' ' && t.closest && t.closest('button, summary, [role=button]')) return;
    bump();
  }, { passive: true });
})();
// keep an element where it is on screen while panels above it open or close (else the page jumps)
// close panels that sit above a tapped row at once, with a single scroll jump in the same frame, so the row
// does not move on screen (animating them closed while correcting the scroll bounces on iPhones)
function closeAboveAtOnce(anchor, panels, fade) {
  const above = panels.filter((x) => x.el && (x.el.compareDocumentPosition(anchor) & Node.DOCUMENT_POSITION_FOLLOWING));
  if (!above.length) return [];
  const shut = () => {
    const top0 = anchor.getBoundingClientRect().top;
    above.forEach((x) => { x.el.classList.add('instant'); x.close(); x.el.style.opacity = ''; });
    void document.body.offsetHeight;
    const d = anchor.getBoundingClientRect().top - top0;
    if (Math.abs(d) >= 0.5 && userScrolls === n) jumpBy(d); // the reader has taken over: let the page follow them
    requestAnimationFrame(() => requestAnimationFrame(() => above.forEach((x) => x.el.classList.remove('instant'))));
  };
  const n = userScrolls;
  // optional fade first: the panel above keeps its height while it fades, so nothing moves, then closes in one jump
  if (fade && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    above.forEach((x) => { x.el.style.transition = `opacity ${fade}ms ease`; x.el.style.opacity = '0'; });
    setTimeout(() => { above.forEach((x) => { x.el.style.transition = ''; }); shut(); }, fade);
  } else shut();
  return above.map((x) => x.el);
}
function holdInPlace(el, ms) {
  // runs at least ms, then until the layout has been still for 150ms (panels may start or end late), at most 2s;
  // stops at once when the reader scrolls
  const top0 = el.getBoundingClientRect().top, t0 = performance.now(), n = userScrolls;
  let still = t0;
  const step = () => {
    if (userScrolls !== n) return;
    const now = performance.now(), d = el.getBoundingClientRect().top - top0;
    if (Math.abs(d) >= 0.5) { jumpBy(d); still = now; }
    if (now - t0 < 2000 && (now - t0 < ms || now - still < 150)) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
// minmaxrnc.org: worked-example stepper, results charts, BibTeX copy.
// The page reads fine without this script; it only adds interaction.
document.documentElement.classList.add('js');

// ---------- no view state in the URL: links only point to parts of the page (#...) ----------
// Every view starts from its default. urlState is kept as a no-op so callers stay simple.
const urlState = {
  get(key, allowed, fallback) { return fallback; },
  set() {},
};
(function () { // drop query keys that earlier versions stored, so old links open clean
  const url = new URL(location.href);
  const old = ['dim', 'notation', 'metric', 'compare', 'tryit', 'tryit2', 'row', 'refs', 'step', 'caps', 'floors', 'step2', 'inputs2', 'x0', 'mem', 'gdist', 'galpha'];
  if (old.some((k) => url.searchParams.has(k))) {
    old.forEach((k) => url.searchParams.delete(k));
    history.replaceState(history.state, '', url);
  }
})();
// a stepper's progress (not kept in the URL)
function stepperState() {
  return { shown: 0, save() {} };
}

// (the scalar neuron's "Try it" lives in tryit.js)

// ---------- section 3: scalar or general state, chosen by either toggle (kept in sync) ----------
// Everything in #idea marked data-dim-panel follows the choice: the recurrence cards, the MinMax
// operations paragraph and its "See more" panel, and the neuron. Without JS the toggles stay hidden,
// the general variants show, and both neurons show one after the other.
(function () {
  const groups = Array.from(document.querySelectorAll('#idea .dim-tabs'));
  if (!groups.length) return;
  const buttons = groups.flatMap((g) => Array.from(g.querySelectorAll('button')));
  const panels = Array.from(document.querySelectorAll('#idea [data-dim-panel]'));
  function show(dim) {
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.dim === dim)));
    panels.forEach((p) => p.toggleAttribute('hidden', p.dataset.dimPanel !== dim)); // attribute, not .hidden: <math> has no .hidden
  }
  // switching closes any open "See more" panel in the section (its content depends on the choice)
  function choose(dim) {
    show(dim);
    urlState.set('dim', dim, 'scalar');
  }
  buttons.forEach((b) => b.addEventListener('click', () => choose(b.dataset.dim)));
  groups.forEach((g) => { g.hidden = false; });
  document.querySelectorAll('#idea .dim-label').forEach((l) => { l.hidden = false; });
  // a link to one of the neurons (#scalar-neurons, #general-neurons) selects it
  const fromHash = () => { const p = panels.find((q) => q.id && '#' + q.id === location.hash); return p && p.dataset.dimPanel; };
  show(fromHash() || urlState.get('dim', ['scalar', 'general'], 'scalar'));
  addEventListener('hashchange', () => { const d = fromHash(); if (d) show(d); });
})();


// ---------- recurrence equations: max/min or ⊕/⊗ notation, kept in sync across cards ----------
(function () {
  const groups = Array.from(document.querySelectorAll('.notation-tabs'));
  if (!groups.length) return;
  const buttons = groups.flatMap((g) => Array.from(g.querySelectorAll('button')));
  const panels = Array.from(document.querySelectorAll('[data-notation-panel]'));
  function show(n) {
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.notation === n)));
    panels.forEach((p) => { p.hidden = p.dataset.notationPanel !== n; });
  }
  buttons.forEach((b) => b.addEventListener('click', () => { show(b.dataset.notation); urlState.set('notation', b.dataset.notation, 'algebra'); }));
  groups.forEach((g) => { g.hidden = false; });
  show(urlState.get('notation', ['minmax', 'algebra'], 'algebra'));
})();

// ---------- MinMax RNC diagram: one or two layers (two neurons each) ----------
// Pre-drawn variants (.dg-view[data-dg="layers-2"]); without JS only the default (1 layer) shows.
(function () {
  const fig = document.getElementById('rnc-diagram');
  if (!fig) return;
  const views = Array.from(fig.querySelectorAll('.dg-view'));
  const groups = Array.from(fig.querySelectorAll('.dg-controls .tabs'));
  if (!views.length || !groups.length) return;
  const cap = fig.querySelector('.dg-cap-text');
  const more2 = fig.querySelector('.dg-more-2');
  const state = { layers: '1', neurons: '2' };
  function show() {
    groups.forEach((g) => g.querySelectorAll('button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.layers === state.layers));
    }));
    const key = state.layers + '-' + state.neurons;
    views.forEach((v) => { v.hidden = v.dataset.dg !== key; });
    // both phrasings share one slot sized to the longer, so the centred line (and the switch) never shifts
    if (cap) cap.querySelectorAll('[data-cap]').forEach((c) => c.classList.toggle('dg-cap-off', c.dataset.cap !== state.layers));
    if (more2) more2.hidden = state.layers !== '2';
  }
  groups.forEach((g) => {
    g.hidden = false;
    const nojs = fig.querySelector('.dg-nojs');
    if (nojs) nojs.hidden = true; // the switch replaces the plain "one"
    g.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || !('layers' in b.dataset)) return;
      // keep the caption (and the switch under the pointer) in place: the diagram grows or shrinks above it
      const capLine = b.closest('.see-more-line') || b;
      const before = capLine.getBoundingClientRect().top;
      state.layers = b.dataset.layers;
      show();
      const delta = capLine.getBoundingClientRect().top - before;
      if (delta) jumpBy(delta);
    });
  });
  show();
})();

// (the two-entry neuron's "Try it" lives in tryit2d.js)

// ---------- comparison table: expandable rows, at most one open ----------
(function () {
  const rows = Array.from(document.querySelectorAll('table.compare tbody tr'))
    .filter((r) => r.nextElementSibling && r.nextElementSibling.classList.contains('detail'));
  if (!rows.length) return;
  const items = rows.map((row) => {
    const detail = row.nextElementSibling;
    const th = row.querySelector('th');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'row-toggle';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', detail.id);
    const label = document.createElement('span');
    label.className = 'row-label';
    while (th.firstChild) label.appendChild(th.firstChild);
    btn.appendChild(label);
    // "Details" cue under the name; its chevron flips when the row is open.
    const cue = document.createElement('span');
    cue.className = 'why-cue';
    cue.setAttribute('aria-hidden', 'true');
    cue.innerHTML = 'Details<svg class="chev" viewBox="0 0 16 16" width="11" height="11" focusable="false">' +
      '<path d="M3.5 6 8 10.5 12.5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    btn.appendChild(cue);
    th.appendChild(btn);
    row.classList.add('expandable');
    // Smooth opening: table rows cannot animate their height, so the panel's content goes in a
    // clip box whose height is animated (td > .detail-clip > .detail-body).
    const td = detail.querySelector('td');
    const clip = document.createElement('div');
    clip.className = 'detail-clip';
    const body = document.createElement('div');
    body.className = 'detail-body';
    while (td.firstChild) body.appendChild(td.firstChild);
    clip.appendChild(body);
    td.appendChild(clip);
    td.classList.add('animated');
    detail.hidden = true;
    return { row, detail, btn, clip, open: false, token: 0 };
  });
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const DURATION = 300; // ms, as in the CSS transition
  function set(item, open, instant) {
    if (item.open === open) return;
    item.open = open;
    item.row.classList.toggle('open', open);
    item.btn.setAttribute('aria-expanded', String(open));
    const { detail, clip } = item;
    const token = ++item.token; // a newer toggle cancels the end of an older animation
    const done = () => {
      if (token !== item.token) return;
      clip.style.height = '';
      clip.classList.remove('moving');
      if (!open) detail.hidden = true;
    };
    if (reduceMotion.matches || instant) { detail.hidden = !open; clip.style.height = ''; clip.classList.toggle('shut', !open); return; }
    clip.classList.add('moving');
    if (open) {
      detail.hidden = false;
      clip.classList.add('shut');
      clip.style.height = '0px';
      void clip.offsetHeight; // start from 0
      clip.classList.remove('shut');
      clip.style.height = `${clip.scrollHeight}px`;
    } else {
      clip.style.height = `${clip.scrollHeight}px`;
      void clip.offsetHeight; // start from the current height
      clip.classList.add('shut');
      clip.style.height = '0px';
    }
    // end on transitionend, with a timer as a fallback (some browsers skip the event)
    const end = (e) => { if (e.target === clip && e.propertyName === 'height') { clip.removeEventListener('transitionend', end); done(); } };
    clip.addEventListener('transitionend', end);
    setTimeout(() => { clip.removeEventListener('transitionend', end); done(); }, DURATION + 80);
  }
  items.forEach((item) => item.row.addEventListener('click', () => {
    const open = !item.open;
    closeAboveAtOnce(item.row, items.filter((o) => o !== item && o.open).map((o) => ({ el: o.detail, close: () => set(o, false, true) })));
    holdInPlace(item.row, DURATION + 150);
    items.forEach((other) => { if (other !== item) set(other, false); });
    set(item, open);
  }));

})();

// ---------- comparison table: equal row heights ----------
(function () {
  const rows = Array.from(document.querySelectorAll('table.compare tbody tr:not(.detail)'));
  if (!rows.length) return;
  function equalise() {
    rows.forEach((r) => { r.style.height = ''; });
    const h = Math.max(...rows.map((r) => r.getBoundingClientRect().height));
    rows.forEach((r) => { r.style.height = h + 'px'; });
  }
  window.addEventListener('resize', equalise);
  if (document.fonts) document.fonts.ready.then(equalise);
  equalise();
})();

// ---------- results: small multiples, one panel per task ----------
(function () {
  const root = document.getElementById('results-chart');
  if (!root) return;
  // Model colours: the palette of the paper's figures.
  const MODELS = {
    'MinMax':       '#43863E',
    'Mamba':        '#00A0D5',
    'xLSTM-L':      '#EA3323',
    'mLSTM':        '#B6824B',
    'sLSTM':        '#9D3C75',
    'DeltaNet':     '#EF8633',
    'DeltaProduct': '#1F7A8C',
  };
  // Data: poster figures/results-charts.tex, except DeltaProduct on S₄, run in the MinMax setting (3 seeds,
  // cumulative token accuracy up to length 1,024,000, averaged over seeds, as for S₃). DeltaProduct throughput on
  // S₃/S₄: train-eval average of DeltaProduct/MinMax from the run logs (median steady-state epoch and 1024-token
  // chunk times); S₃ both on A100; S₄ DeltaProduct L4 timings converted to A100 (GPU factor from DeltaProduct's
  // clean timings, n_h 3 vs 2 divided out), MinMax S₄ eval time estimated from S₃. DeltaNet throughput on S₃/S₄:
  // its mean over the other tasks. (A task's optional `est` list marks bars as estimates with stripes and *.)
  const TASKS = [
    { name: 'Long-term memory', paper: 'Latching', desc: 'Store and keep a value', acc: { 'MinMax': 100, 'Mamba': 54, 'xLSTM-L': 8, 'mLSTM': 7, 'sLSTM': 28, 'DeltaNet': 8 },
      thr: { 'MinMax': 1, 'Mamba': 0.297, 'xLSTM-L': 1.090, 'mLSTM': 0.103, 'sLSTM': 0, 'DeltaNet': 0.615 } },
    { name: 'Ordered patterns', paper: 'Sequences', desc: 'Detect events that occur in a given order', acc: { 'MinMax': 100, 'Mamba': 47, 'xLSTM-L': 47, 'mLSTM': 45, 'sLSTM': 47, 'DeltaNet': 17 },
      thr: { 'MinMax': 1, 'Mamba': 0.908, 'xLSTM-L': 1.881, 'mLSTM': 0.186, 'sLSTM': 0, 'DeltaNet': 1.190 } },
    { name: 'Recall', paper: 'Induction heads', desc: 'Retrieve what followed an earlier cue', acc: { 'MinMax': 100, 'Mamba': 52, 'xLSTM-L': 5, 'mLSTM': 5, 'sLSTM': 4.5, 'DeltaNet': 4.5 },
      thr: { 'MinMax': 1, 'Mamba': 0.279, 'xLSTM-L': 1.210, 'mLSTM': 0.084, 'sLSTM': 0, 'DeltaNet': 1.157 } },
    // S₃ and S₄: two half-height cards, stacked in one grid cell
    { name: 'State tracking', paper: 'S₃', group: true, inlineDesc: 'Shuffles of 3 items', half: true,
      acc: { 'MinMax': 100, 'DeltaProduct': 17.16, 'DeltaNet': 0 },
      thr: { 'MinMax': 1, 'DeltaProduct': 1.32, 'DeltaNet': 0.987 } },
    { name: 'State tracking', paper: 'S₄', group: true, inlineDesc: 'Shuffles of 4 items', half: true,
      acc: { 'MinMax': 100, 'DeltaProduct': 4.33, 'DeltaNet': 0 },
      thr: { 'MinMax': 1, 'DeltaProduct': 1.21, 'DeltaNet': 0.987 } },
  ];
  const METRICS = {
    acc: { max: 100, fmt: (v) => `${+v.toFixed(1)}%` },
    thr: { max: 2, fmt: (v) => (v === 0 ? '≈0×' : `${v.toFixed(2)}×`), ref: 1 },
  };

  const panels = root.querySelector('.panels');
  const tabs = Array.from(root.querySelectorAll('.tabs button'));
  const notes = Array.from(root.querySelectorAll('[data-metric-note]'));

  function draw(metric) {
    const m = METRICS[metric];
    panels.innerHTML = '';
    TASKS.forEach((task) => {
      const panel = document.createElement('div');
      panel.className = 'panel' + (task.half ? ' half' : '');
      const h = document.createElement('h3');
      h.textContent = task.paper || task.name; // the benchmark's name in the paper
      if (task.paper) { const p = document.createElement('span'); p.className = 'paper' + (task.group ? ' group' : ''); p.textContent = task.name; p.title = task.group ? 'A group-based task' : 'A group-free task'; h.append(' ', p); } // the ability it tests; group-based tasks (S₃, S₄) in their own colour
      if (task.inlineDesc) { const d = document.createElement('span'); d.className = 'task-desc-inline'; d.textContent = task.inlineDesc; h.append(' ', d); } // half cards: the description on the title line
      panel.appendChild(h);
      if (task.desc) { const d = document.createElement('p'); d.className = 'task-desc'; d.textContent = task.desc; panel.appendChild(d); } // what the task asks
      const bar = (model, v, est) =>
        `<span class="track" aria-hidden="true"><span class="fill${est ? ' est' : ''}" style="width:${Math.min(v / m.max, 1) * 100}%;background-color:${MODELS[model]}"></span>` +
        '</span>';
      Object.entries(task[metric]).forEach(([model, v]) => {
        const est = metric === 'thr' && (task.est || []).includes(model);
        const row = document.createElement('div');
        row.className = 'bar-row' + (model === 'MinMax' ? ' ours' : '') + (task.parts ? ' bar-pair' : '');
        if (task.parts) {
          row.innerHTML = `<span class="name">${model}</span>` + task.parts.map((part, k) =>
            `<span class="sub"><span class="part">${part}</span>${bar(model, v[k], est)}</span><span class="val">${m.fmt(v[k])}${est ? '*' : ''}</span>`).join('');
        } else {
          row.innerHTML = `<span class="name">${model}</span>` + bar(model, v, est) + `<span class="val">${m.fmt(v)}${est ? '*' : ''}</span>`;
        }
        panel.appendChild(row);
      });
      if (task.half) { // half-height cards share one grid cell, one above the other
        let stack = panels.lastElementChild;
        if (!stack || !stack.classList.contains('panel-stack') || stack.children.length >= 2) { stack = document.createElement('div'); stack.className = 'panel-stack'; panels.appendChild(stack); }
        stack.appendChild(panel);
      } else panels.appendChild(panel);
    });
    tabs.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.metric === metric)));
    notes.forEach((n) => { n.hidden = n.dataset.metricNote !== metric; });    current = m;
    placeRefs();
  }
  // the reference value (e.g. 1x): one dashed line per panel across all its bars, so the dashes run unbroken
  let current = null;
  function placeRefs() {
    panels.querySelectorAll('.panel').forEach((panel) => {
      let line = panel.querySelector(':scope > .refline');
      const tracks = panel.querySelectorAll('.track');
      if (!current || !current.ref || !tracks.length) { if (line) line.remove(); return; }
      if (!line) { line = document.createElement('span'); line.className = 'refline'; line.setAttribute('aria-hidden', 'true'); panel.appendChild(line); }
      const p = panel.getBoundingClientRect(), a = tracks[0].getBoundingClientRect(), z = tracks[tracks.length - 1].getBoundingClientRect();
      line.style.left = `${a.left + (a.width * current.ref) / current.max - p.left - panel.clientLeft - 1}px`;
      line.style.top = `${a.top - p.top - panel.clientTop - 3}px`;
      line.style.height = `${z.bottom - a.top + 6}px`;
    });
  }
  if (window.ResizeObserver) new ResizeObserver(() => placeRefs()).observe(panels);
  addEventListener('resize', placeRefs);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeRefs);
  tabs.forEach((b) => b.addEventListener('click', () => { draw(b.dataset.metric); urlState.set('metric', b.dataset.metric, 'acc'); }));
  root.querySelector('.tabs').hidden = false;
  draw(urlState.get('metric', ['acc', 'thr'], 'acc'));
})();

// ---------- Cite: one expandable entry per BibTeX record, each with its own copy button ----------
(function () {
  const items = Array.from(document.querySelectorAll('.cite-item'));
  if (!items.length) return;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  items.forEach((item) => {
    const details = item.querySelector('details');
    const summary = item.querySelector('summary');
    const body = item.querySelector('.cite-body');
    const bib = item.querySelector('pre.bib');
    const btn = item.querySelector('.copy-bib');
    // smooth open/close: animate the body's height, then hand back to the native <details> state
    let token = 0;
    item.setOpen = (opening) => {
      if (opening === details.open) return;
      if (reduceMotion.matches) { details.open = opening; return; } // instant
      const t = ++token;
      body.style.overflow = 'hidden';
      if (opening) {
        details.open = true;
        body.style.height = '0px'; body.style.opacity = '0';
        void body.offsetHeight;
        body.style.height = `${body.scrollHeight}px`; body.style.opacity = '1';
      } else {
        body.style.height = `${body.scrollHeight}px`;
        void body.offsetHeight;
        body.style.height = '0px'; body.style.opacity = '0';
      }
      setTimeout(() => {
        if (t !== token) return;
        if (!opening) details.open = false;
        body.style.height = ''; body.style.opacity = ''; body.style.overflow = '';
      }, 320);
    };
    summary.addEventListener('click', (e) => {
      e.preventDefault();
      const opening = !details.open;
      if (opening) items.forEach((other) => { if (other !== item && other.setOpen) other.setOpen(false); }); // at most one open
      item.setOpen(opening);
    });
    if (!btn || !bib || !navigator.clipboard) return;
    btn.hidden = false;
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(bib.textContent.trim());
        btn.textContent = 'Copied';
      } catch (err) {
        btn.textContent = 'Copy failed';
      }
      setTimeout(() => { btn.textContent = 'Copy BibTeX'; }, 1800);
    });
  });
})();

// ---------- "See more" toggles: a button at the end of a paragraph shows the panel below ----------
// Without JS both stay as authored: the button hidden, the panel shown.
(function () {
  const pairs = [...document.querySelectorAll('.see-more[aria-controls]')].map((btn) => {
    const panel = document.getElementById(btn.getAttribute('aria-controls'));
    if (!panel) return null;
    function set(open) { btn.setAttribute('aria-expanded', String(open)); panel.hidden = !open; }
    // animated open/close: height (with its vertical padding) and opacity, unless reduced motion is asked for
    let anim = null;
    function toggle() {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches || !panel.animate;
      if (anim) { anim.cancel(); anim = null; }
      btn.setAttribute('aria-expanded', String(open));
      if (still) {
        const y = btn.getBoundingClientRect().top;
        panel.hidden = !open;
        if (!open) { const dy = btn.getBoundingClientRect().top - y; if (Math.abs(dy) > 0.5) jumpBy(dy); }
        return;
      }
      panel.hidden = false;
      const cs = getComputedStyle(panel);
      const full = { height: cs.height, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, marginBottom: cs.marginBottom, opacity: 1 };
      const none = { height: '0px', paddingTop: '0px', paddingBottom: '0px', marginBottom: '0px', opacity: 0 };
      panel.style.overflow = 'hidden';
      anim = panel.animate(open ? [none, full] : [full, none], { duration: 260, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
      // closing: keep the button where it is on screen (the page scrolls in step with the folding text),
      // so a button below its panel, as in the cards, does not slide away from the pointer
      let y0 = btn.getBoundingClientRect().top, raf = 0;
      const n = userScrolls; // the reader scrolling takes over
      const hold = () => {
        if (userScrolls !== n) return;
        const dy = btn.getBoundingClientRect().top - y0;
        if (Math.abs(dy) > 0.5) jumpBy(dy);
        if (anim) raf = requestAnimationFrame(hold);
      };
      if (!open) raf = requestAnimationFrame(hold);
      anim.onfinish = () => {
        panel.style.overflow = ''; if (!open) panel.hidden = true; anim = null;
        cancelAnimationFrame(raf);
        if (!open && userScrolls === n) { const dy = btn.getBoundingClientRect().top - y0; if (Math.abs(dy) > 0.5) jumpBy(dy); }
      };
    }
    btn.hidden = false;
    set(false);
    btn.addEventListener('click', toggle);
    return { btn, panel, set };
  }).filter(Boolean);
  // a link into a panel (or to the paragraph holding its button) opens it
  function openTarget() {
    const el = location.hash && document.getElementById(location.hash.slice(1));
    if (!el) return;
    pairs.forEach((p) => { if (p.panel.contains(el) || el === p.btn.closest('p')) p.set(true); }); // not for links to a whole section or figure
  }
  addEventListener('hashchange', openTarget);
  openTarget();
})();

// Section 2 lead: mark when "→ MinMax RNCs have them all at once" has moved to a line of
// its own, so the stylesheet can hang the arrow in the margin.
(function () {
  var p = document.querySelector('.verdict-lead');
  var unit = p && p.querySelector('.punch-wrap');
  if (!unit) return;
  function check() {
    p.classList.remove('wrapped');
    // wrapped = the unit starts a line of its own (not merely sits on a later line)
    var wrapped = unit.getClientRects()[0].left - p.getBoundingClientRect().left < 2;
    p.classList.toggle('wrapped', wrapped);
  }
  check();
  if (window.ResizeObserver) new ResizeObserver(check).observe(p);
  else window.addEventListener('resize', check);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(check);
})();

// Sticky storyline: once the storyline under the hero has scrolled away, a slim bar with the
// same five steps slides in at the top, highlighting the section being read.
(function () {
  const story = document.querySelector('nav.storyline');
  if (!story) return;
  const links = [...story.querySelectorAll('ol a')];
  const bar = document.createElement('nav');
  bar.className = 'stickybar';
  bar.setAttribute('aria-label', 'Sections');
  bar.inert = true;
  const ol = document.createElement('ol');
  const items = links.map((a) => {
    const li = document.createElement('li');
    const b = document.createElement('a');
    b.href = a.getAttribute('href');
    b.innerHTML = '<span class="sb-n" aria-hidden="true">' + a.querySelector('.step-n').textContent +
      '</span><span class="sb-t">' + a.querySelector('.step-t').textContent + '</span>';
    li.appendChild(b);
    ol.appendChild(li);
    return { link: b, section: document.querySelector(b.getAttribute('href')) };
  }).filter((it) => it.section);
  bar.appendChild(ol);
  document.body.appendChild(bar);

  let shown = false;
  function update() {
    const show = story.getBoundingClientRect().bottom < 0;
    if (show !== shown) {
      shown = show;
      bar.classList.toggle('show', show);
      bar.inert = !show;
    }
    // current section: the last one whose top has passed a line a little below the bar
    const line = bar.offsetHeight + window.innerHeight * 0.25;
    let current = null;
    items.forEach((it) => { if (it.section.getBoundingClientRect().top <= line) current = it; });
    // past the last step's section (e.g. Cite): nothing highlighted
    if (current && current.section.getBoundingClientRect().bottom < bar.offsetHeight) current = null;
    items.forEach((it) => {
      const on = it === current;
      it.link.classList.toggle('current', on);
      if (on) it.link.setAttribute('aria-current', 'location'); else it.link.removeAttribute('aria-current');
    });
  }
  let queued = false;
  function queue() { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; update(); }); } }
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  update();
})();

// Display formulas (outside the recurrence card, which fits its own): if a formula is wider than its box,
// scale it down just enough to fit. Re-checked on resize and when a footer opens.
(function () {
  const boxes = Array.from(document.querySelectorAll('.formula')).filter((f) => !f.closest('.recur-card'));
  if (!boxes.length) return;
  function fit() {
    boxes.forEach((f) => {
      f.querySelectorAll('math').forEach((m) => { m.style.fontSize = ''; });
      const avail = f.clientWidth - parseFloat(getComputedStyle(f).paddingLeft) - parseFloat(getComputedStyle(f).paddingRight);
      if (avail <= 0) return;
      f.querySelectorAll('math').forEach((m) => {
        // the content's real width: a block <math> is as wide as its box, so measure its children
        let lo = Infinity, hi = -Infinity;
        Array.from(m.children).forEach((c) => { const r = c.getBoundingClientRect(); if (r.width) { lo = Math.min(lo, r.left); hi = Math.max(hi, r.right); } });
        const w = hi - lo;
        if (!(w > 0) || w <= avail) return;
        const fs = parseFloat(getComputedStyle(m).fontSize);
        m.style.fontSize = (fs * (avail / w) * 0.98).toFixed(2) + 'px';
      });
    });
  }
  fit();
  if (window.ResizeObserver) { const ro = new ResizeObserver(fit); boxes.forEach((f) => ro.observe(f)); }
  else addEventListener('resize', fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
})();

// The four-property chips and the hero's four links: one row when they fit; otherwise a 2x2 grid rather than 3 + 1.
(function () {
  document.querySelectorAll('.prop-nav, nav.links').forEach((nav) => {
    const items = () => Array.from(nav.querySelectorAll('.dl-item, :scope > a'));
    function check() {
      if (nav.classList.contains('stuck')) { nav.classList.remove('two-by-two'); return; }
      nav.classList.remove('two-by-two');
      const tops = items().map((a) => Math.round(a.getBoundingClientRect().top));
      nav.classList.toggle('two-by-two', new Set(tops).size > 1);
    }
    check();
    if (window.ResizeObserver) new ResizeObserver(check).observe(nav);
    else addEventListener('resize', check);
    let wasStuck = nav.classList.contains('stuck'); // re-check only when the stuck state changes (not on our own class toggles)
    new MutationObserver(() => { const st = nav.classList.contains('stuck'); if (st !== wasStuck) { wasStuck = st; check(); } }).observe(nav, { attributes: true, attributeFilter: ['class'] });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(check);
  });
})();

// Section headings with a subheader: mark when the subheader fits on the title's line, so the
// stylesheet can add the separator between them (and drop it when the subheader wraps below).
(function () {
  document.querySelectorAll('h2 .sec-sub').forEach((sub) => {
    const h2 = sub.closest('h2');
    const t = sub.parentElement;
    function check() {
      h2.classList.add('sub-inline'); // measure with the separator in place
      // on the title's line, the subheader's top sits well within the first line's height
      const fs = parseFloat(getComputedStyle(h2).fontSize);
      const inline = sub.getBoundingClientRect().top - t.getBoundingClientRect().top < fs * 0.9;
      h2.classList.toggle('sub-inline', inline);
    }
    check();
    if (window.ResizeObserver) new ResizeObserver(check).observe(h2);
    else window.addEventListener('resize', check);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(check);
  });
})();

// Storyline: side by side when the five steps fit with every line unbroken, otherwise a vertical
// timeline. Measured, not guessed from the window width, so it holds for any font.
(function () {
  const story = document.querySelector('nav.storyline');
  const ol = story && story.querySelector('ol');
  if (!ol) return;
  function check() {
    story.classList.remove('is-vertical');
    if (ol.scrollWidth > ol.clientWidth + 1) story.classList.add('is-vertical');
  }
  check();
  if (window.ResizeObserver) new ResizeObserver(check).observe(story);
  else window.addEventListener('resize', check);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(check);
})();

// Sections 1 and 4: the property chips stick under the top bar; mark when stuck and which card is in view.
document.querySelectorAll('.prop-nav').forEach((nav) => {
  const items = Array.from(nav.querySelectorAll('a.dl-item')).map((a) => ({ a, card: document.querySelector(a.getAttribute('href')) })).filter((x) => x.card);
  // when the bar sticks it may get shorter (2 x 2 -> one compact row): the element after it takes up the
  // difference, so the content below does not jump up under the bar
  const next = nav.nextElementSibling;
  function update() {
    const top = parseFloat(getComputedStyle(nav).top) || 0;
    const stick = nav.getBoundingClientRect().top <= top + 0.5;
    if (stick !== nav.classList.contains('stuck')) {
      const h0 = nav.offsetHeight;
      nav.classList.toggle('stuck', stick);
      if (stick) nav.classList.remove('two-by-two'); // stuck bars are one row: drop the 2 x 2 now, before measuring
      if (next) {
        next.style.paddingTop = ''; // padding, not margin: margins would collapse with the bar's own
        if (stick) {
          const d = h0 - nav.offsetHeight;
          if (d > 0.5) next.style.paddingTop = (parseFloat(getComputedStyle(next).paddingTop) + d) + 'px';
        }
      }
    }
    const line = nav.getBoundingClientRect().bottom + 24;
    let cur = null;
    items.forEach((x) => { if (x.card.getBoundingClientRect().top <= line) cur = x; });
    if (cur && cur.card.getBoundingClientRect().bottom < nav.getBoundingClientRect().bottom) cur = null;
    items.forEach((x) => {
      x.a.classList.toggle('current', x === cur);
      if (x === cur) x.a.setAttribute('aria-current', 'location'); else x.a.removeAttribute('aria-current');
    });
  }
  let q = false;
  const queue = () => { if (!q) { q = true; requestAnimationFrame(() => { q = false; update(); }); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  update();
});

// Defined terms (dotted underline): a small definition bubble on hover or keyboard focus, and on tap
// on touch screens, where native title tooltips never show. The definition comes from the title
// attribute, which is then removed so the browser's own tooltip does not double up.
// A term can also point to a place on the page with data-target="#id": a mouse click goes there,
// and on touch screens the bubble carries a "Go there" link (a first tap shows the definition).
(function () {
  // The concept registry: one entry per concept, shared by all its phrasings on the page.
  // def: the definition shown in the bubble (optional); target: a page element to go to (optional).
  const CONCEPTS = {
    'four-properties': { def: 'Expressivity, efficiency, stability and long-range sensitivity' },
    'arithmetic-ops': { def: 'The usual addition + and multiplication × of numbers' },
    'openwebtext': { def: 'An open collection of web text, recreating the data GPT-2 was trained on; a standard benchmark for language modelling' },
    'gpt2': { def: 'A Transformer language model by OpenAI (2019); its 124M-parameter version is a standard baseline' },
    'linear-recurrence': { def: 'The update of Linear RNNs: the new state is a matrix times the old state, plus an input term' },
    'minmax-recurrence': { def: 'The update of MinMax neurons: linear recurrence with the sum and product of the MinMax algebra, x_t = (r_t ⊗ x_{t−1}) ⊕ s_t', target: '#minmax-recurrence', targetLabel: 'See the recurrence' },
    'minmax-neurons': { def: 'Recurrent neurons whose state is updated by MinMax recurrence, with inputs r_t and s_t computed from the current input', target: '#rnc-diagram', targetLabel: 'See the diagram' },
    'minmax-rncs': { def: 'MinMax Recurrent Neural Cascades: cascades of layers of MinMax recurrent neurons' },
    'feedforward-nets': { def: 'Neural networks such as MLPs', target: '#rnc-diagram', targetLabel: 'See the diagram' },
    'minmax-algebra': { def: 'The addition ⊕ and multiplication ⊗ of the MinMax algebra: on numbers, max and min; on vectors and matrices, ⊕ works entry by entry and ⊗ is a matrix product built from max and min', target: '#recur-algebra', targetLabel: 'About the MinMax algebra' },
    'scalar-neurons': { def: 'MinMax recurrent neurons whose state is a single number', target: '#scalar-neurons', targetLabel: 'Go to scalar neurons' },
    'general-neurons': { def: 'MinMax recurrent neurons whose state is a vector of any dimension d', target: '#general-neurons', targetLabel: 'Go to general neurons' },
    'nonlinear-rnns': { def: 'Recurrent networks with a nonlinear state update, such as LSTMs and GRUs', target: '#arch-nonlinear', targetLabel: 'More on nonlinear RNNs' },
    'transformers': { def: 'Models built on attention, which lets each token look at all earlier tokens', target: '#arch-transformers', targetLabel: 'More on Transformers' },
    'linear-rnns': { def: 'Recurrent networks with a linear state update, such as Mamba, mLSTM and DeltaNet; it can be computed in parallel with a scan', target: '#arch-linear', targetLabel: 'More on Linear RNNs' },
    'long-term-memory': {},
    'state-tracking': {},
    'parallel-processing': {},
    'sequential-processing': {},
    'subquadratic-parallel': {},
    'constant-per-token': {},
    'bounded-any-length': {},
    'non-vanishing-gradients': {},
  };
  // a tag takes its concept's definition and target, unless it sets its own (title, data-target)
  document.querySelectorAll('.term[data-concept]').forEach((t) => {
    const c = CONCEPTS[t.dataset.concept] || {};
    if (c.def && !t.hasAttribute('title')) t.setAttribute('title', c.def);
    if (c.target && !t.dataset.target) t.dataset.target = c.target;
    if (c.targetLabel && !t.dataset.targetLabel) t.dataset.targetLabel = c.targetLabel;
  });
  const terms = Array.from(document.querySelectorAll('.term[title]'));
  if (!terms.length) return;
  const tip = document.createElement('div');
  tip.className = 'term-tip';
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  document.body.appendChild(tip);
  let current = null;
  let lastPointer = 'mouse';

  const store = document.createElement('div');
  store.hidden = true;
  document.body.appendChild(store);
  terms.forEach((t, i) => {
    const def = t.getAttribute('title');
    t.removeAttribute('title');
    t.dataset.def = def;
    // screen readers: the definition as the term's description; kept in a hidden store outside
    // the text, so copying the text does not pick it up (aria-describedby works on hidden elements)
    const d = document.createElement('span');
    d.id = 'term-def-' + i;
    d.textContent = def;
    store.appendChild(d);
    t.setAttribute('aria-describedby', d.id);
    if (!t.closest('a, button')) t.tabIndex = 0;
    t.addEventListener('pointerdown', (e) => { lastPointer = e.pointerType || 'mouse'; t.dataset.tapping = lastPointer === 'mouse' ? '' : '1'; });
    t.addEventListener('mouseenter', () => { if (lastPointer === 'mouse') show(t); });
    t.addEventListener('mouseleave', () => { if (lastPointer === 'mouse' && current === t) hide(); });
    t.addEventListener('focus', () => { if (!t.dataset.tapping) show(t); }); // keyboard focus shows it; a tap is handled by the click below
    t.addEventListener('blur', () => { if (current === t) hide(); });
    t.addEventListener('click', (e) => {
      const target = t.dataset.target && document.querySelector(t.dataset.target);
      if (lastPointer === 'mouse') {
        if (target) { e.preventDefault(); e.stopPropagation(); hide(); go(t.dataset.target); }
        return; // otherwise a mouse click inside a link still follows the link
      }
      // touch: a tap shows the definition (with a "Go there" link when the term has a target)
      e.preventDefault();
      e.stopPropagation();
      t.dataset.tapping = '';
      if (current === t) hide(); else show(t);
    });
    if (t.dataset.target) t.classList.add('has-target');
  });

  function go(hash) {
    const el = document.querySelector(hash);
    if (!el) return;
    history.pushState(null, '', hash);
    dispatchEvent(new HashChangeEvent('hashchange')); // first: opens a collapsed "See more" holding the target
    const n = userScrolls;
    requestAnimationFrame(() => userScrolls === n && el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }));
  }
  function show(t) {
    current = t;
    // the definition as text, with operator symbols as small chips (amber for MinMax, grey for the usual ones)
    tip.textContent = '';
    t.dataset.def.split(/(⊕|⊗|\+|×|\bmax\b|\bmin\b)/).forEach((part, i) => {
      if (i % 2 === 0) { if (part) tip.appendChild(document.createTextNode(part)); return; }
      const chip = document.createElement('span');
      chip.className = 'tip-op' + (part === '+' || part === '×' ? ' classic' : '');
      chip.textContent = part;
      tip.appendChild(chip);
    });
    tip.classList.toggle('interactive', !!t.dataset.target && lastPointer !== 'mouse');
    if (t.dataset.target && lastPointer !== 'mouse') {
      const a = document.createElement('a');
      a.className = 'term-tip-go';
      a.href = t.dataset.target;
      a.textContent = t.dataset.targetLabel || 'Go there';
      a.addEventListener('click', (e) => { e.preventDefault(); const h = t.dataset.target; hide(); go(h); });
      tip.appendChild(document.createTextNode(' '));
      tip.appendChild(a);
    }
    tip.hidden = false;
    place();
    requestAnimationFrame(() => tip.classList.add('on'));
  }
  function hide() {
    current = null;
    tip.classList.remove('on');
    tip.hidden = true;
  }
  function place() {
    if (!current) return;
    const r = current.getBoundingClientRect();
    const w = tip.offsetWidth, h = tip.offsetHeight, m = 8;
    let x = r.left + r.width / 2 - w / 2;
    x = Math.max(m, Math.min(x, innerWidth - w - m));
    let y = r.top - h - 8;
    tip.classList.toggle('below', y < 56);       // no room above (under the top bar): show below
    if (y < 56) y = r.bottom + 8;
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }
  document.addEventListener('click', (e) => { if (current && !current.contains(e.target) && !tip.contains(e.target)) hide(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && current) hide(); });
  addEventListener('scroll', () => { if (current) { if (lastPointer === 'mouse') place(); else hide(); } }, { passive: true });
  addEventListener('resize', () => { if (current) place(); });
})();

// Section 3 lead: a small "details" pill after the "MinMax algebra" tag opens and closes the MinMax algebra
// box below it; "See less" at the bottom of the box closes it too. Both drive the box's hidden "See more" toggle (animation, links).
// Without JS the words stay plain text and the box stays open.
(function () {
  const driver = document.querySelector('.see-more-driver[aria-controls="recur-algebra"]');
  const term = document.querySelector('.alg-term');
  const panel = document.getElementById('recur-algebra');
  if (!driver || !term || !panel) return;
  // the words stay a tag (definition on hover / tap); a small "details" pill after them opens the box
  // a text-level element with a button role (a <button> is an atomic box, which a no-break space cannot glue to)
  const btn = document.createElement('span');
  btn.setAttribute('role', 'button');
  btn.tabIndex = 0;
  btn.className = 'alg-pill';
  btn.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); btn.click(); } });
  btn.setAttribute('aria-controls', 'recur-algebra');
  btn.innerHTML = '<span>details</span><svg class="chev" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false"><path d="M3.5 6 8 10.5 12.5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  term.after('\u00a0', btn); // a no-break space: the link stays with the last word, never alone on a line
  const sync = () => btn.setAttribute('aria-expanded', driver.getAttribute('aria-expanded') || 'false');
  new MutationObserver(sync).observe(driver, { attributes: true, attributeFilter: ['aria-expanded'] });
  sync();
  btn.addEventListener('click', () => driver.click());
  const less = panel.querySelector('.alg-less');
  if (less) {
    less.hidden = false;
    less.addEventListener('click', () => {
      // bring the paragraph back into view first, then fold the box under it
      const top = btn.getBoundingClientRect().top;
      if (top < 80) jumpBy(top - 120);
      driver.click();
      btn.focus({ preventScroll: true });
    });
  }
})();

// Technical boxes: a Short / Full switch in the header, driving the box's (hidden) "See more" toggle,
// so the animation and link handling stay in one place.
(function () {
  document.querySelectorAll('.technical').forEach((box) => {
    const tabs = box.querySelector('.version-tabs');
    const driver = box.querySelector('.see-more-driver');
    if (!tabs || !driver) return;
    const buttons = Array.from(tabs.querySelectorAll('button'));
    const sync = () => {
      const full = driver.getAttribute('aria-expanded') === 'true';
      buttons.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.version === 'full') === full)));
    };
    buttons.forEach((b) => b.addEventListener('click', () => {
      const wantFull = b.dataset.version === 'full';
      if ((driver.getAttribute('aria-expanded') === 'true') !== wantFull) driver.click();
      sync();
    }));
    new MutationObserver(sync).observe(driver, { attributes: true, attributeFilter: ['aria-expanded'] });
    tabs.hidden = false;
    sync();
  });
})();

// Recurrence card: the linear recurrence is a collapsible comparison in the card's footer (closed by
// default); equations too wide for the card are scaled down to fit.
(function () {
  const card = document.querySelector('.recur-card');
  if (!card) return;
  function fit() {
    card.querySelectorAll('.recur-eq').forEach((e) => {
      e.style.fontSize = '';
      if (!e.clientWidth) return;
      for (let k = 0; k < 4 && e.scrollWidth > e.clientWidth; k++) {
        const f = parseFloat(getComputedStyle(e).fontSize);
        e.style.fontSize = (f * (e.clientWidth / e.scrollWidth) * 0.97).toFixed(2) + 'px';
      }
    });
  }
  new MutationObserver(fit).observe(card, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  // footer rows (compare with linear recurrence, the MinMax algebra, the widget): each opens and closes on its own
  const rows = Array.from(card.querySelectorAll('.recur-foot .compare-toggle')).map((btn) => ({ btn, panel: document.getElementById(btn.getAttribute('aria-controls')) })).filter((r) => r.panel);
  const set = (row, open) => {
    row.btn.setAttribute('aria-expanded', String(open));
    // 'settled': fully open, so the panel stops clipping its content (sticky elements inside can stick)
    row.panel.classList.remove('settled');
    clearTimeout(row.settleTimer);
    if (open) row.settleTimer = setTimeout(() => row.panel.classList.add('settled'), 400);
    row.panel.classList.toggle('open', open);
    row.panel.toggleAttribute('inert', !open);
  };
  rows.forEach((row) => {
    row.btn.hidden = false;
    set(row, false);
    row.btn.addEventListener('click', () => {
      const open = row.btn.getAttribute('aria-expanded') !== 'true';
      // keep the clicked row where it is on screen while panels above it collapse (else the page jumps)
      const fading = closeAboveAtOnce(row.btn, rows.filter((r) => r !== row && r.btn.getAttribute('aria-expanded') === 'true').map((r) => ({ el: r.panel, close: () => set(r, false) })), 150);
      holdInPlace(row.btn, 500);
      rows.forEach((r) => { if (r !== row && !fading.includes(r.panel)) set(r, false); }); // at most one row open at a time
      set(row, open);
      fit();
    });
  });
  // a link into a footer panel (e.g. the MinMax algebra tag) opens it
  const fromHash = () => {
    const el = location.hash && document.getElementById(location.hash.slice(1));
    const row = el && rows.find((r) => r.panel.contains(el));
    if (row) { rows.forEach((r) => set(r, r === row)); fit(); }
  };
  addEventListener('hashchange', fromHash);
  fromHash();
  fit();
  if (window.ResizeObserver) new ResizeObserver(fit).observe(card);
  else addEventListener('resize', fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
})();

// RNC diagram: its footer row ("How to read the diagram") opens and closes like the recurrence card's rows.
(function () {
  const btn = document.querySelector('.rnc-diagram .recur-foot .compare-toggle');
  const panel = btn && document.getElementById(btn.getAttribute('aria-controls'));
  if (!panel) return;
  const set = (open) => {
    btn.setAttribute('aria-expanded', String(open));
    panel.classList.toggle('open', open);
    panel.toggleAttribute('inert', !open);
  };
  btn.hidden = false;
  set(false);
  btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
})();

// Two-option switches: tapping anywhere on one, even on the option already selected, switches to the other.
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('.tabs button[aria-pressed="true"]');
  if (!b) return;
  const opts = Array.from(b.closest('.tabs').querySelectorAll('button'));
  if (opts.length !== 2) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  opts.find((o) => o !== b).click();
}, true);

// Recurrence card switches: a white thumb that slides under the selected option.
(function () {
  document.querySelectorAll('.recur-controls .tabs').forEach((g) => {
    const thumb = document.createElement('span');
    thumb.className = 'thumb';
    thumb.setAttribute('aria-hidden', 'true');
    const place = () => {
      const b = g.querySelector('button[aria-pressed="true"]');
      if (!b || !b.offsetWidth) return;
      thumb.style.left = b.offsetLeft + 'px';
      thumb.style.width = b.offsetWidth + 'px';
    };
    thumb.style.transition = 'none';
    g.prepend(thumb);
    place();
    requestAnimationFrame(() => { thumb.style.transition = ''; });
    new MutationObserver(place).observe(g, { subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'hidden'] });
    if (window.ResizeObserver) new ResizeObserver(place).observe(g);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  });
})();

// "Read more", two forms. In a .read-more-line below the text: the hidden text starts out as a short
// faded preview with a centred button over the fade. Inline at the end of a paragraph: the text is fully
// hidden. Either way, clicking unfolds the rest and the button goes away. Without JS everything is shown.
// A link into the hidden text unfolds it too.
(function () {
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const items = Array.from(document.querySelectorAll('.read-more[aria-controls]')).map((btn) => {
    const panel = document.getElementById(btn.getAttribute('aria-controls'));
    if (!panel) return null;
    const line = btn.closest('.read-more-line');
    const preview = !!line;
    let open = false;
    const reveal = (animate) => {
      if (open) return;
      open = true;
      btn.setAttribute('aria-expanded', 'true');
      panel.inert = false;
      const still = !animate || reduce() || !panel.animate;
      if (preview) {
        if (line) line.hidden = true;
        if (still) { panel.classList.remove('rm-collapsed'); return; }
        const from = panel.getBoundingClientRect().height;
        panel.classList.add('rm-opening');
        panel.style.maxHeight = from + 'px';
        void panel.offsetHeight;
        panel.style.maxHeight = panel.scrollHeight + 'px';
        setTimeout(() => { panel.classList.remove('rm-collapsed', 'rm-opening'); panel.style.maxHeight = ''; }, 380);
        return;
      }
      // inline: fade the button out in place (no reflow until it is gone), then unfold the text
      panel.hidden = false;
      if (less) less.hidden = false;
      if (still) { btn.hidden = true; return; }
      const fade = btn.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' });
      fade.onfinish = () => { btn.hidden = true; fade.cancel(); }; // cancel: the link must not stay transparent when it comes back
      const cs = getComputedStyle(panel);
      const full = { height: cs.height, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, marginTop: cs.marginTop, marginBottom: cs.marginBottom, opacity: 1 };
      const none = { height: '0px', paddingTop: '0px', paddingBottom: '0px', marginTop: '0px', marginBottom: '0px', opacity: 0 };
      panel.style.overflow = 'hidden';
      panel.animate([none, full], { duration: 300, easing: 'cubic-bezier(0.2, 0, 0, 1)' }).onfinish = () => { panel.style.overflow = ''; };
    };
    if (preview) { panel.hidden = false; panel.classList.add('rm-collapsed'); panel.inert = true; }
    else panel.hidden = true;
    // inline form: a "See less" at the end of the text folds it back and brings the link back
    let less = null;
    if (!preview) {
      const p = document.createElement('p');
      p.className = 'read-less-line';
      less = document.createElement('button');
      less.type = 'button';
      less.className = 'read-more read-more-inline read-less';
      less.innerHTML = 'See less<svg class="chev" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false"><path d="M3.5 6 8 10.5 12.5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      less.setAttribute('aria-controls', panel.id);
      p.appendChild(less);
      panel.appendChild(p);
      less.addEventListener('click', () => {
        if (!open) return;
        open = false;
        const show = () => {
          btn.hidden = false; btn.setAttribute('aria-expanded', 'false');
          if (!reduce() && btn.animate) btn.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
          btn.focus({ preventScroll: true });
        };
        // If the start of the text is off screen, fold it at once and scroll so that "See more" lands exactly
        // where "See less" was: the toggle stays under the pointer and nothing slides around.
        if (panel.getBoundingClientRect().top < 0 || reduce() || !panel.animate) {
          const before = less.getBoundingClientRect().top;
          panel.hidden = true;
          show();
          jumpBy(btn.getBoundingClientRect().top - before);
          return;
        }
        // Otherwise the whole text is in view: fold it smoothly, the page above does not move.
        const cs = getComputedStyle(panel);
        const full = { height: cs.height, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, marginTop: cs.marginTop, marginBottom: cs.marginBottom, opacity: 1 };
        const none = { height: '0px', paddingTop: '0px', paddingBottom: '0px', marginTop: '0px', marginBottom: '0px', opacity: 0 };
        panel.style.overflow = 'hidden';
        panel.animate([full, none], { duration: 260, easing: 'cubic-bezier(0.2, 0, 0, 1)' }).onfinish = () => { panel.hidden = true; panel.style.overflow = ''; show(); };
      });
    }
    btn.hidden = false;
    btn.addEventListener('click', () => reveal(true));
    return { panel, reveal };
  }).filter(Boolean);
  const fromHash = () => {
    const el = location.hash && document.getElementById(location.hash.slice(1));
    if (el) items.forEach((x) => { if (x.panel.contains(el)) x.reveal(false); });
  };
  addEventListener('hashchange', fromHash);
  fromHash();
})();

// Card footers: each row opens and closes on its own. Without JS every part is shown.
(function () {
  document.querySelectorAll('.card-foots').forEach((group) => {
    const rows = Array.from(group.querySelectorAll('.card-foot-toggle')).map((btn) => ({ btn, panel: document.getElementById(btn.getAttribute('aria-controls')) })).filter((r) => r.panel);
    const set = (row, open) => {
      row.btn.setAttribute('aria-expanded', String(open));
      row.panel.classList.toggle('open', open);
      row.panel.toggleAttribute('inert', !open);
    };
    rows.forEach((row) => {
      row.btn.hidden = false;
      set(row, false);
      row.btn.addEventListener('click', () => {
        const open = row.btn.getAttribute('aria-expanded') !== 'true';
        const fading = closeAboveAtOnce(row.btn, rows.filter((r) => r !== row && r.btn.getAttribute('aria-expanded') === 'true').map((r) => ({ el: r.panel, close: () => set(r, false) })), 150);
        holdInPlace(row.btn, 600);
        rows.forEach((r) => { if (r !== row && !fading.includes(r.panel)) set(r, false); }); // at most one row open at a time
        set(row, open);
      });
    });
  });
  // a link to a footer panel (e.g. "see Bounded states") opens that row and brings it into view
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    const panel = a && document.getElementById(a.getAttribute('href').slice(1));
    const btn = panel && document.querySelector('.card-foot-toggle[aria-controls="' + panel.id + '"]');
    if (!btn || btn.hidden) return;
    e.preventDefault();
    // bring the row into view first, then open it: the toggle holds the row in place while panels change
    jumpBy(btn.getBoundingClientRect().top - Math.min(260, innerHeight * 0.3));
    if (btn.getAttribute('aria-expanded') !== 'true') btn.click();
    btn.focus({ preventScroll: true });
  });
})();

// Recurrence card: its title strip sticks under the section bar (style.css). The offsets are measured, not
// assumed: the bar's height, and on narrow screens the title row that slides up under it, leaving the switches.
(function () {
  const card = document.querySelector('.recur-card');
  const strip = card && card.querySelector('.recur-titlebar');
  const ctl = strip && strip.querySelector('.recur-controls-head');
  if (!ctl) return;
  function sync() {
    const bar = document.querySelector('.stickybar');
    const barH = bar ? bar.offsetHeight : 0;
    const title = strip.querySelector('.recur-title');
    const wrapped = title && ctl.offsetTop >= title.offsetTop + title.offsetHeight - 2; // the switches on a row of their own, below the title
    const hide = wrapped ? Math.max(0, ctl.offsetTop - 6) : 0;
    card.style.setProperty('--rc-bar', barH + 'px');
    card.style.setProperty('--rc-hide', hide + 'px');
    card.style.setProperty('--rc-vis', (strip.offsetHeight - hide) + 'px');
  }
  sync();
  if (window.ResizeObserver) { const ro = new ResizeObserver(sync); ro.observe(strip); const bar = document.querySelector('.stickybar'); if (bar) ro.observe(bar); }
  addEventListener('resize', sync);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(sync);
})();
