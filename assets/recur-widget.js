// minmaxrnc.org: "Run MinMax recurrence step by step". Edit x0 and the per-step values R_t, s_t, then run the
// recurrence x_t = (R_t ⊗ x_{t-1}) ⊕ s_t one step at a time. Each step is animated in phases:
// the numbers enter the explicit formula, every min picks its smaller argument, the max picks the
// largest, and the result drops into the state row. Scalar state (d = 1) or a two-entry state (d = 2),
// following the State switch of the recurrence card. Mounts into [data-recur-widget]. No dependencies.
(function () {
  'use strict';
  const root = document.querySelector('[data-recur-widget]');
  if (!root) return;
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PHASE = () => (reduce() ? 0 : 650); // ms per animation phase

  // default runs: small integers, chosen so that every case shows up (keep, reset down, set up)
  const DEFAULTS = {
    1: { x0: [2], steps: [
      { R: [[5]], s: [1] }, // keep: min(5,2)=2, max(2,1)=2
      { R: [[1]], s: [0] }, // reset down: min(1,2)=1
      { R: [[9]], s: [4] }, // set up: max(1,4)=4
      { R: [[3]], s: [0] }, // reset down to 3
      { R: [[8]], s: [6] }, // set up to 6
    ] },
    2: { x0: [3, 7], steps: [
      { R: [[0, 9], [9, 0]], s: [0, 0] }, // swap the two entries
      { R: [[9, 0], [0, 9]], s: [0, 0] }, // keep both
      { R: [[9, 0], [0, 2]], s: [0, 5] }, // keep entry 1; entry 2 capped at 2, then set up to 5
      { R: [[0, 9], [9, 0]], s: [4, 0] }, // swap, entry 1 set up to at least 4
    ] },
  };
  let d = 1;
  const RN = () => (d === 1 ? 'r' : 'R'); // the reset value: r for a scalar state, the matrix R for a vector state
  let notation = 'algebra'; // 'algebra': (R ⊗ x) ⊕ s;  'minmax': max(min(R, x), s)
  let data = clone(DEFAULTS[1]);
  let t = 0;          // states x_0 .. x_t are known
  let busy = false;
  let playing = false;
  const fmt = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
  const r1 = (v) => Math.round(v * 10) / 10;
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  const states = () => { // all states from the current inputs
    const xs = [data.x0.slice()];
    data.steps.forEach((st) => {
      const x = xs[xs.length - 1];
      xs.push(st.s.map((si, i) => Math.max(Math.max(...x.map((xj, j) => Math.min(st.R[i][j], xj))), si)));
    });
    return xs;
  };

  // ---------- DOM ----------
  root.innerHTML = '';
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const ctrl = el('div', 'rw-controls');
  const ICON = {
    step: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3v10l7-5z" fill="currentColor"/><rect x="11.2" y="3" width="1.8" height="10" rx="0.5" fill="currentColor"/></svg>',
    play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 2.8v10.4l8.5-5.2z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="4" y="3" width="2.8" height="10" rx="0.6" fill="currentColor"/><rect x="9.2" y="3" width="2.8" height="10" rx="0.6" fill="currentColor"/></svg>',
    sub: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 4v8l5-4z" fill="currentColor"/></svg>',
    back: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M12.5 3v10l-7-5z" fill="currentColor"/><rect x="3" y="3" width="1.8" height="10" rx="0.5" fill="currentColor"/></svg>',
    backsub: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M11 4v8l-5-4z" fill="currentColor"/></svg>',
    restart: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8a4.8 4.8 0 1 0 1.5-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M3 2.3v3.4h3.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };
  const label = (icon, text) => `${ICON[icon] || ''}<span>${text}</span>`;
  const bBack = el('button', 'rw-btn rw-icon', ICON.back);
  bBack.setAttribute('aria-label', 'Back one step'); bBack.title = 'Back one step';
  const bBackSub = el('button', 'rw-btn rw-icon', ICON.backsub);
  bBackSub.setAttribute('aria-label', 'Back one sub-step'); bBackSub.title = 'Back one sub-step';
  const bStep = el('button', 'rw-btn rw-primary', label('step', 'Step'));
  const bSub = el('button', 'rw-btn', label('sub', 'Sub-step'));
  const bPlay = el('button', 'rw-btn', label('play', 'Play'));
  const bReset = el('button', 'rw-btn', label('restart', 'Restart'));
  // back and forward joined in one control: [◀ | Step ▶] and [◂ | Sub-step ▸]
  [bBack, bBackSub, bStep, bSub, bPlay, bReset].forEach((b) => { b.type = 'button'; if (!b.getAttribute('aria-label')) { const t = b.textContent.trim(); b.setAttribute('aria-label', t); b.title = t; } });
  const pairStep = el('span', 'rw-pair'); pairStep.append(bBack, bStep);
  const pairSub = el('span', 'rw-pair'); pairSub.append(bBackSub, bSub);
  ctrl.append(pairStep, pairSub, bPlay, bReset);
  // full window: the whole player in an overlay that fills the browser window (Esc or the button to leave)
  const ICON_FULL = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_EXIT = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 2.5V6H2.5M13.5 6H10V2.5M10 13.5V10h3.5M2.5 10H6v3.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const bFull = el('button', 'rw-btn rw-full-btn');
  bFull.type = 'button';
  ctrl.appendChild(bFull);
  let overlay = null, placeholder = null, returnTop = 0;
  function fitChartFrame() {
    const svg = chart.querySelector('svg');
    if (!svg) return;
    if (!svg.dataset.vb) svg.dataset.vb = svg.getAttribute('viewBox') || '';
    if (!root.closest('.rw-full')) { if (svg.dataset.vb) svg.setAttribute('viewBox', svg.dataset.vb); return; }
    const b = svg.getBBox();
    const m = 6;
    svg.setAttribute('viewBox', `${(b.x - m).toFixed(1)} ${(b.y - m).toFixed(1)} ${(b.width + 2 * m).toFixed(1)} ${(b.height + 2 * m).toFixed(1)}`);
  }
  function setFullLabel(on) {
    bFull.innerHTML = (on ? ICON_EXIT : ICON_FULL) + `<span>${on ? 'Exit full window' : 'Full window'}</span>`;
    bFull.setAttribute('aria-label', on ? 'Exit full window' : 'Full window');
    bFull.title = on ? 'Exit full window (Esc)' : 'Full window';
    bFull.setAttribute('aria-pressed', String(on));
  }
  function fullWindow(on) {
    if (on === !!overlay) return;
    if (on) {
      returnTop = root.getBoundingClientRect().top; // where the player sat on screen, to come back to on exit
      placeholder = document.createComment('recur-widget');
      root.parentNode.insertBefore(placeholder, root);
      overlay = el('div', 'rw-full');
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-label', 'MinMax recurrence, step by step');
      const inner = el('div', 'rw-full-inner');
      // phones held upright: a hint to turn sideways, where stage and chart sit side by side
      const tip = el('p', 'rw-rotate-hint', '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="4.5" y="1.5" width="7" height="13" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M14 9.5a5 5 0 0 1-4 4.4M12.6 14.6 10 13.9l.9-2.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Turn your phone sideways to see the update and the chart side by side.</span>');
      inner.appendChild(tip);
      inner.appendChild(root);
      overlay.appendChild(inner);
      document.body.appendChild(overlay);
      document.documentElement.classList.add('rw-full-open');
    } else {
      placeholder.parentNode.insertBefore(root, placeholder);
      placeholder.remove();
      overlay.remove();
      overlay = placeholder = null;
      document.documentElement.classList.remove('rw-full-open');
      // back where the reader left: the player at the same height on screen as before
      const back = () => jumpBy(root.getBoundingClientRect().top - returnTop);
      const n = userScrolls;
      back(); requestAnimationFrame(() => { if (userScrolls === n) back(); }); // unless the reader scrolls
    }
    setFullLabel(on);
    fitControls();
    fitChartFrame();
    dispatchEvent(new Event('resize')); // re-place the table band at the new size
    bFull.focus({ preventScroll: true });
  }
  setFullLabel(false);
  // a bar too wide for one row: buttons turn icon-only one at a time, from the right (Step last)
  function fitControls() {
    const order = [bFull, bReset, bPlay, bSub, bStep];
    const items = [pairStep, pairSub, bPlay, bReset, bFull];
    order.forEach((b) => b.classList.remove('rw-ico'));
    ctrl.classList.remove('rw-tight');
    const mid = (it) => it.offsetTop + it.offsetHeight / 2;
    const oneRow = () => ctrl.scrollWidth <= ctrl.clientWidth + 1 && items.every((it) => Math.abs(mid(it) - mid(items[0])) < 8);
    for (const b of order) { if (oneRow()) break; b.classList.add('rw-ico'); }
    ctrl.classList.toggle('rw-tight', order.some((b) => b.classList.contains('rw-ico')));
  }
  let ctrlW = 0;
  new ResizeObserver(() => { const w = ctrl.clientWidth; if (w !== ctrlW) { ctrlW = w; fitControls(); } }).observe(ctrl);
  bFull.addEventListener('click', () => fullWindow(!overlay));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && overlay && !padFor) fullWindow(false); });
  const hint = el('span', 'rw-hint', 'Change any value in the table <button type="button" class="rw-totable" aria-label="Scroll to the table">below<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v9M4 8.5 8 12.5 12 8.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>, then step through the run.');
  ctrl.appendChild(hint);
  const stage = el('div', 'rw-stage');
  const stageMsg = el('div', 'rw-msg');
  stageMsg.setAttribute('aria-live', 'polite');
  const stageEq = el('div', 'rw-eqs');
  stageEq.setAttribute('aria-hidden', 'true');
  const stageLegend = el('div', 'rw-stage-legend'); // what the colours and marks mean, for the formula and the chart
  const stageHead = el('h4', 'rw-stage-head', 'How states are updated');
  stage.append(stageHead, stageMsg, stageEq, stageLegend);
  const status = { set textContent(v) { stageMsg.textContent = v; } }; // phase messages go above the equation
  const tableWrap = el('div', 'rw-table-wrap');

  const chart = el('div', 'rw-chart');
  chart.setAttribute('aria-hidden', 'true');
  // two figures, each with a header saying what it shows
  const figChart = el('div', 'rw-fig');
  const chartHead = el('div', 'rw-fig-head');
  figChart.append(chartHead, chart);
  const figTable = el('div', 'rw-fig');
  const tableHead = el('div', 'rw-fig-head', '<h4>Choose your own values</h4><p>Set <span class="rw-key rw-key-r"><span class="rw-rname">R</span><sub>t</sub></span>, <span class="rw-key rw-key-s">s<sub>t</sub></span> and the initial state <span class="rw-key rw-key-x">x<sub>0</sub></span>: tap a value and scroll. The states <span class="rw-key rw-key-x">x<sub>t</sub></span> are computed step by step; any change restarts the run.</p>');
  figTable.append(tableHead, tableWrap);
  root.append(ctrl, stage, figChart, figTable);
  function setChartHead() {
    tableHead.querySelectorAll('.rw-rname').forEach((e) => { e.textContent = RN(); });
    chartHead.innerHTML = d === 1
      ? '<h4>How states evolve</h4><p>At each step the state <span class="rw-key rw-key-x">x<sub>t</sub></span> moves right, is reset down to <span class="rw-key rw-key-r">r<sub>t</sub></span> if above it, and set up to <span class="rw-key rw-key-s">s<sub>t</sub></span> if below it.</p>'
      : '<h4>How states evolve</h4><p>The two entries of the state <span class="rw-key rw-key-x">x<sub>t</sub></span> (the dots <span class="rw-key rw-key-x">x<sub>t</sub><span class="rw-idx">[1]</span></span> and <span class="rw-key rw-key-x">x<sub>t</sub><span class="rw-idx">[2]</span></span>): at each step, each entry takes the largest of the old entries, each reset down by its row of <span class="rw-key rw-key-r">R<sub>t</sub></span>, then is set up to its entry of <span class="rw-key rw-key-s">s<sub>t</sub></span> if below it.</p>';
  }

  const sub = (b, s) => `<span class="rw-v">${b}<sub>${s}</sub></span>`;
  const R_ = (i) => `<span class="rw-fn">R</span>`;

  // the input table: one column per step; rows R, s (inputs) and x (states)
  function buildTable() {
    const xs = states();
    const T = data.steps.length;
    let h = '<table class="rw-table"><thead><tr><th scope="col" class="rw-steplabel">Step</th>';
    for (let k = 0; k <= T; k++) h += `<th scope="col" data-col="${k}">${k}</th>`;
    h += '</tr></thead><tbody>';
    // R row
    h += `<tr class="rw-in"><th scope="row"><span class="rw-fn">${RN()}</span><sub>t</sub></th><td></td>`;
    data.steps.forEach((st, k) => {
      h += `<td data-col="${k + 1}"><div class="rw-mat d${d}">` + st.R.map((row, i) => row.map((v, j) =>
        `<button type="button" class="rw-val" data-k="${k}" data-r="${i}" data-c="${j}" aria-haspopup="true" aria-label="${RN()} at step ${k + 1}${d === 2 ? `, entry ${i + 1},${j + 1}` : ''}: ${fmt(v)}">${fmt(v)}</button>`).join('')).join('') + '</div></td>';
    });
    h += '</tr>';
    // s row
    h += `<tr class="rw-in"><th scope="row"><span class="rw-fn">s</span><sub>t</sub></th><td></td>`;
    data.steps.forEach((st, k) => {
      h += `<td data-col="${k + 1}"><div class="rw-vec">` + st.s.map((v, i) =>
        `<button type="button" class="rw-val" data-k="${k}" data-s="${i}" aria-haspopup="true" aria-label="s at step ${k + 1}${d === 2 ? `, entry ${i + 1}` : ''}: ${fmt(v)}">${fmt(v)}</button>`).join('') + '</div></td>';
    });
    h += '</tr>';
    // x row
    h += `<tr class="rw-x"><th scope="row"><span class="rw-v">x</span><sub>t</sub></th>`;
    for (let k = 0; k <= T; k++) {
      if (k === 0) {
        h += `<td data-col="0"><div class="rw-vec">` + data.x0.map((v, i) =>
          `<button type="button" class="rw-val" data-x0="${i}" aria-haspopup="true" aria-label="initial state${d === 2 ? `, entry ${i + 1}` : ''}: ${fmt(v)}">${fmt(v)}</button>`).join('') + '</div></td>';
      } else {
        h += `<td data-col="${k}"><div class="rw-vec rw-state${k <= t ? ' shown' : ''}">` + xs[k].map((v) => `<span class="rw-num">${fmt(v)}</span>`).join('') + '</div></td>';
      }
    }
    h += '</tr></tbody></table>';
    tableWrap.innerHTML = h;
    tableWrap.querySelectorAll('.rw-val').forEach((b) => {
      b.addEventListener('click', () => openPad(b));
      b.addEventListener('keydown', (e) => {
        const v = +b.textContent;
        const step = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1, PageUp: 1, PageDown: -1 }[e.key];
        if (/^[0-9]$/.test(e.key)) { e.preventDefault(); setVal(b, +e.key); }
        else if (step) { e.preventDefault(); setVal(b, Math.max(0, Math.min(9, r1(v + step)))); }
      });
    });
    markColumns();
  }
  function placeBand() { // one rounded band over the whole column of the step being computed
    let band = tableWrap.querySelector('.rw-band');
    const th = tableWrap.querySelector('thead th.rw-current');
    const table = tableWrap.querySelector('.rw-table');
    if (!th || !table) { if (band) band.classList.add('off'); return; }
    if (!band) { band = el('div', 'rw-band'); band.setAttribute('aria-hidden', 'true'); tableWrap.appendChild(band); }
    const wr = tableWrap.getBoundingClientRect(), hr = th.getBoundingClientRect(), tr = table.getBoundingClientRect();
    band.classList.remove('off');
    band.style.left = (hr.left - wr.left + tableWrap.scrollLeft - 2) + 'px';
    band.style.width = (hr.width + 4) + 'px';
    band.style.top = (hr.top - wr.top) + 'px';
    band.style.height = (tr.bottom - hr.top) + 'px';
  }
  function markColumns() {
    tableWrap.querySelectorAll('[data-col]').forEach((c) => {
      const k = +c.dataset.col;
      c.classList.toggle('rw-current', k === t + 1 && t < data.steps.length);
      c.classList.toggle('rw-done', k <= t);
    });
    placeBand();
  }
  const keyOf = (b) => ['k', 'r', 'c', 's', 'x0'].map((a) => b.dataset[a] ?? '').join('|');
  function setVal(b, v) { // set one value, rebuild, and keep the focus on the same cell
    if (b.dataset.x0 != null) data.x0[+b.dataset.x0] = v;
    else if (b.dataset.s != null) data.steps[+b.dataset.k].s[+b.dataset.s] = v;
    else data.steps[+b.dataset.k].R[+b.dataset.r][+b.dataset.c] = v;
    const key = keyOf(b);
    reset();
    const nb = Array.from(tableWrap.querySelectorAll('.rw-val')).find((x) => keyOf(x) === key);
    if (nb) nb.focus({ preventScroll: true });
  }
  // the value picker: a scroll wheel 0.0 .. 9.0 (steps of 0.1) under the cell; the middle row is the value.
  // Scroll it with a finger, a trackpad or a mouse wheel; it snaps to values. Tap outside, Enter, or tap
  // the middle row to apply; Escape cancels. The cell shows the value live while scrolling.
  const ITEM = 34, VALS = Array.from({ length: 91 }, (_, n) => n / 10);
  const pad = el('div', 'rw-pad');
  pad.setAttribute('role', 'dialog');
  pad.setAttribute('aria-label', 'Scroll to choose a value');
  pad.hidden = true;
  const wheelEl = el('div', 'rw-wheel');
  wheelEl.tabIndex = 0;
  wheelEl.setAttribute('role', 'listbox');
  wheelEl.innerHTML = '<div class="rw-wheel-pad"></div>' + VALS.map((v) => `<div class="rw-wheel-item" role="option" data-v="${v}">${fmt(v)}</div>`).join('') + '<div class="rw-wheel-pad"></div>';
  pad.appendChild(wheelEl);
  root.appendChild(pad);
  let padFor = null, padOrig = 0, padVal = 0;
  const valAt = () => VALS[Math.max(0, Math.min(VALS.length - 1, Math.round(wheelEl.scrollTop / ITEM)))];
  function paintWheel() {
    const idx = Math.round(wheelEl.scrollTop / ITEM);
    wheelEl.querySelectorAll('.rw-wheel-item').forEach((it, n) => it.classList.toggle('on', n === idx));
  }
  wheelEl.addEventListener('scroll', () => {
    if (!padFor) return;
    padVal = valAt();
    padFor.textContent = fmt(padVal);
    paintWheel();
  }, { passive: true });
  function openPad(b) {
    if (padFor === b) { commitPad(); return; }
    if (padFor) commitPad();
    padFor = b; padOrig = padVal = +b.textContent;
    b.setAttribute('aria-expanded', 'true');
    pad.hidden = false;
    const rr = root.getBoundingClientRect(), br = b.getBoundingClientRect();
    const pw = pad.offsetWidth;
    let left = br.left + br.width / 2 - pw / 2 - rr.left;
    left = Math.max(0, Math.min(left, rr.width - pw));
    pad.style.left = left + 'px';
    pad.style.top = (br.top + br.height / 2 - rr.top - pad.offsetHeight / 2) + 'px'; // centred on the cell: the value stays in place
    wheelEl.scrollTop = Math.round(padVal * 10) * ITEM;
    paintWheel();
    wheelEl.focus({ preventScroll: true });
  }
  function closePad() { if (padFor) padFor.removeAttribute('aria-expanded'); pad.hidden = true; padFor = null; }
  function commitPad() { const b = padFor; if (!b) return; const v = padVal; closePad(); if (v !== padOrig) setVal(b, v); else b.textContent = fmt(padOrig); }
  function cancelPad() { const b = padFor; if (!b) return; b.textContent = fmt(padOrig); closePad(); b.focus(); }
  wheelEl.addEventListener('click', (e) => {
    const it = e.target.closest('.rw-wheel-item'); if (!it) return;
    const v = +it.dataset.v;
    if (v === padVal) commitPad(); else wheelEl.scrollTo({ top: Math.round(v * 10) * ITEM, behavior: reduce() ? 'auto' : 'smooth' });
  });
  wheelEl.addEventListener('keydown', (e) => {
    const step = { ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10 }[e.key];
    if (step) { e.preventDefault(); wheelEl.scrollTop = Math.max(0, Math.min(90, Math.round(wheelEl.scrollTop / ITEM) + step)) * ITEM; }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); commitPad(); }
    else if (e.key === 'Escape') { e.preventDefault(); cancelPad(); }
  });
  document.addEventListener('pointerdown', (e) => { if (padFor && !pad.contains(e.target) && e.target !== padFor) commitPad(); });


  // ---------- the stage: the step being computed, in explicit form ----------
  // entry i: x_{t,i} = max( min(R_i1, x_1), ..., min(R_id, x_d), s_i )   (d = 1: max(min(R, x), s))
  const eqRes = (k) => { const v = states()[k]; return `<span class="rw-key rw-key-x rw-eqres">x<sub>${k}</sub> = ${d === 1 ? fmt(v[0]) : '(' + v.map(fmt).join(', ') + ')'}</span>`; };
  const keyX = (n) => `<span class="rw-key rw-key-x">x<sub>${n}</sub></span>`;
  const keyR = (n) => `<span class="rw-key rw-key-r">${RN()}<sub>${n}</sub></span>`;
  const keyS = (n) => `<span class="rw-key rw-key-s">s<sub>${n}</sub></span>`;
  function stageIdle() { // the equation of the next step is always shown, with the values filled in
    const T = data.steps.length;
    if (t >= T) {
      showDone(T);
      setPhase(T, 4, `${eqRes(T)}: all ${T} steps done. Press <b>Restart</b> to run again.`);
    } else {
      stageStep(t + 1);
      stage.className = 'rw-stage';
      void stage.offsetWidth;
      stage.classList.add('p1'); // the new equation fades in
      setPhase(t + 1, 0, `Press <b>Step</b> to compute ${keyX(t + 1)} from ${keyX(t)}, ${keyR(t + 1)} and ${keyS(t + 1)}`);
    }
  }

  function stageStep(k) { // k: the step being computed (1-based)
    const st = data.steps[k - 1];
    const x = states()[k - 1];
    let h = '';
    for (let i = 0; i < d; i++) {
      const lhs = d === 1 ? sub('x', k) : `<span class="rw-v">x</span><sub>${k}</sub><span class="rw-idx">[${i + 1}]</span>`;
      const alg = notation === 'algebra';
      const mins = x.map((xj, j) => {
        const r = st.R[i][j];
        const keepR = r <= xj; // the min picks the smaller (ties: either; we mark R)
        const a = `<span class="rw-arg${keepR ? ' win' : ''}" data-role="R">${fmt(r)}</span>`;
        const b = `<span class="rw-arg${keepR ? '' : ' win'}" data-role="x">${fmt(xj)}</span>`;
        return alg
          ? `<span class="rw-min" data-val="${Math.min(r, xj)}">(${a} <span class="rw-op rw-sym">&otimes;</span> ${b})</span>`
          : `<span class="rw-min" data-val="${Math.min(r, xj)}"><span class="rw-op">min</span>(${a}, ${b})</span>`;
      });
      const candidates = x.map((xj, j) => Math.min(st.R[i][j], xj)).concat([st.s[i]]);
      const best = Math.max(...candidates);
      const sArg = `<span class="rw-arg rw-s" data-role="s">${fmt(st.s[i])}</span>`;
      const rhs = alg
        ? `<span class="rw-max">${mins.join(' <span class="rw-op rw-sym">&oplus;</span> ')} <span class="rw-op rw-sym">&oplus;</span> ${sArg}</span>`
        : `<span class="rw-max"><span class="rw-op">max</span>(${mins.join(', ')}, ${sArg})</span>`;
      if (d === 1) {
        // the equation sits in the centre column; the result appears to its right without moving it
        h += `<div class="rw-row" data-best="${best}"><span></span><span class="rw-core"><span class="rw-lhs">${lhs}</span> <span class="rw-eq">=</span> ${rhs}</span>`
          + `<span class="rw-result"><span class="rw-eq">=</span><span class="rw-num">${fmt(best)}</span></span></div>`;
      } else {
        h += `<div class="rw-row rw-vrow" data-best="${best}">${rhs}</div>`; // one entry of the vector
      }
    }
    if (d === 2) h = `<div class="rw-vec-eq"><span class="rw-lhs">${sub('x', k)}</span><span class="rw-eq">=</span><span class="rw-vecbr">${h}</span></div>`; // x_k = [entry 1; entry 2]
    stageEq.innerHTML = h;
    stageEq.dataset.k = String(k);
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));


  // ---------- the chart: values 0..9 over the steps; caps R (scalar) and floors s, the state as a moving dot ----------
  const CW = 64, PADL = 50, PADR = 52, H = 162, VMAX = 9;
  let PADT = 12;
  const cx = (k) => PADL + k * CW;
  const cy = (v) => PADT + (VMAX - v) * (H / VMAX);
  const NS = 'http://www.w3.org/2000/svg';
  let dots = [];
  function svgEl(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const a in attrs) e.setAttribute(a, attrs[a]); if (parent) parent.appendChild(e); return e; }
  function drawChart() {
    setChartHead();
    PADT = d === 2 ? 44 : 12; // vector: room for the R_t matrices above the columns
    const T = data.steps.length, xs = states();
    const W = PADL + T * CW + PADR;
    chart.innerHTML = '';
    const svg = svgEl('svg', { viewBox: `0 -26 ${W} ${PADT + H + 62}`, class: 'rw-svg' }, chart);
    // grid
    [0, 3, 6, 9].forEach((v) => {
      svgEl('line', { x1: PADL - 6, x2: W - PADR + 6, y1: cy(v), y2: cy(v), class: 'rw-grid' }, svg);
      const tx = svgEl('text', { x: PADL - 24, y: cy(v) + 4, class: 'rw-axis', 'text-anchor': 'end' }, svg); tx.textContent = v;
    });
    for (let k = 0; k <= T; k++) { const tx = svgEl('text', { x: cx(k), y: PADT + H + 27, class: 'rw-axis', 'text-anchor': 'middle' }, svg); tx.textContent = k; }
    // axis lines with arrow tips
    const defs = svgEl('defs', {}, svg);
    const mk = svgEl('marker', { id: 'rw-arrow', viewBox: '0 0 10 10', refX: 8.5, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse', markerUnits: 'userSpaceOnUse' }, defs);
    svgEl('path', { d: 'M1.5 1.5 L8.5 5 L1.5 8.5', class: 'rw-arrowhead' }, mk);
    const ax0 = PADL - 16, ay0 = cy(0) + 10;
    svgEl('line', { x1: ax0, y1: ay0, x2: cx(T) + CW * 0.62, y2: ay0, class: 'rw-axisline', 'marker-end': 'url(#rw-arrow)' }, svg);
    svgEl('line', { x1: ax0, y1: ay0, x2: ax0, y2: cy(VMAX) - 20, class: 'rw-axisline', 'marker-end': 'url(#rw-arrow)' }, svg);
    // tick marks on both axes
    [0, 3, 6, 9].forEach((v) => svgEl('line', { x1: ax0 - 4, x2: ax0, y1: cy(v), y2: cy(v), class: 'rw-tick' }, svg));
    for (let k = 0; k <= T; k++) svgEl('line', { x1: cx(k), x2: cx(k), y1: ay0, y2: ay0 + 4, class: 'rw-tick' }, svg);
    // axis names
    // axis titles at the arrow tips: Value above the vertical tip, Step below the horizontal one
    const axX0 = PADL - 16, axY0 = cy(0) + 10;
    const xt = svgEl('text', { x: cx(T) + CW * 0.62, y: axY0 + 18, class: 'rw-axis-title', 'text-anchor': 'middle' }, svg); xt.textContent = 'Step'; // centred below the horizontal arrowhead
    const yt = svgEl('text', { x: axX0, y: cy(VMAX) - 28, class: 'rw-axis-title', 'text-anchor': 'middle' }, svg); yt.textContent = 'Value'; // centred above the vertical arrowhead
    // open ends: caps run up to the top of the plot and floors down to the axis, fading out there,
    // as both extend indefinitely (masks in user space, so the fade is the same length in every column)
    const uid = Math.random().toString(36).slice(2, 7);
    const capTop = cy(VMAX) - 20, floorBot = ay0; // floors reach the axis line itself
    const fadeMask = (name, y1, y2, from, to) => {
      const gr = svgEl('linearGradient', { id: `rw-${name}-g-${uid}`, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1, y2 }, defs);
      svgEl('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': from }, gr);
      svgEl('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': to }, gr);
      const m = svgEl('mask', { id: `rw-${name}-m-${uid}`, maskUnits: 'userSpaceOnUse', x: -1000, y: -1000, width: 4000, height: 4000 }, defs);
      svgEl('rect', { x: -1000, y: -1000, width: 4000, height: 4000, fill: `url(#rw-${name}-g-${uid})` }, m);
      return `url(#rw-${name}-m-${uid})`;
    };
    const capMask = fadeMask('cap', capTop, cy(VMAX) + 8, 0, 1);
    const floorMask = fadeMask('floor', cy(0) - 6, floorBot, 1, 0.35); // still visible where it meets the axis, so it reads as running on below
    // caps and floors of every step (faint for future steps)
    data.steps.forEach((st, i) => {
      const k = i + 1, g = svgEl('g', { class: 'rw-col' + (k <= t ? ' done' : k === t + 1 ? ' current' : ''), 'data-k': k }, svg);
      const w = CW * 0.56, x0 = cx(k) - w / 2;
      if (d === 1) {
        const R = st.R[0][0];
        svgEl('rect', { x: x0, y: capTop, width: w, height: cy(R) - capTop, class: 'rw-cap', mask: capMask }, g);
        svgEl('line', { x1: x0, x2: x0 + w, y1: cy(R), y2: cy(R), class: 'rw-capline' }, g);
        const tR = svgEl('text', { x: x0 + w + 3, y: cy(R) + 4, class: 'rw-lab rw-lab-cap' }, g); tR.textContent = RN();
      }
      if (d === 2) {
        // R_t as a small 2x2 matrix above the column (row i, column j)
        const cs = 16, mx = cx(k) - cs, my = cy(VMAX) - 46;
        st.R.forEach((row, i) => row.forEach((v, j) => {
          svgEl('rect', { x: mx + j * cs, y: my + i * cs, width: cs - 1, height: cs - 1, rx: 1.5, class: 'rw-mcell' }, g);
          const tv = svgEl('text', { x: mx + j * cs + (cs - 1) / 2, y: my + i * cs + (cs - 1) / 2 + 0.5, 'text-anchor': 'middle', 'dominant-baseline': 'central', class: 'rw-mtext' }, g); tv.textContent = fmt(v);
        }));
      }
      st.s.forEach((sv, e) => {
        const ww = d === 1 ? w : w / 2 - 1, xx = d === 1 ? x0 : x0 + e * (w / 2 + 1);
        svgEl('rect', { x: xx, y: cy(sv), width: ww, height: floorBot - cy(sv), class: 'rw-floor e' + e, mask: floorMask }, g);
        svgEl('line', { x1: xx, x2: xx + ww, y1: cy(sv), y2: cy(sv), class: 'rw-floorline e' + e }, g);
        if (d === 2) { // vector: the value of s_t[e] in a small cell right above its own floor bar
          const cs = 16, cxm = xx + ww / 2 - (cs - 1) / 2, sy = cy(sv) - cs - 2;
          svgEl('rect', { x: cxm, y: sy, width: cs - 1, height: cs - 1, rx: 1.5, class: 'rw-scell' }, g);
          const tv = svgEl('text', { x: cxm + (cs - 1) / 2, y: sy + (cs - 1) / 2 + 0.5, 'text-anchor': 'middle', 'dominant-baseline': 'central', class: 'rw-stext' }, g); tv.textContent = fmt(sv);
        }
      });
      if (d === 1) { const tS = svgEl('text', { x: x0 + w + 3, y: cy(st.s[0]) + 4, class: 'rw-lab rw-lab-floor' }, g); tS.textContent = 's'; }
    });
    // trails of the computed steps: carry right, then move vertically to the new value
    for (let e = 0; e < d; e++) {
      let dd = `M${cx(0)} ${cy(xs[0][e])}`;
      for (let k = 1; k <= t; k++) dd += ` H${cx(k)} V${cy(xs[k][e])}`;
      svgEl('path', { d: dd, class: 'rw-trail e' + e }, svg);
      for (let k = 0; k <= t; k++) svgEl('circle', { cx: cx(k), cy: cy(xs[k][e]), r: 3, class: 'rw-pt e' + e }, svg);
    }
    // the moving dots, at the latest state
    dots = [];
    for (let e = 0; e < d; e++) {
      const g = svgEl('g', { class: 'rw-dot e' + e }, svg);
      // the state as a block (like the R and s cells), with its current value inside
      svgEl('rect', { x: -13, y: -10, width: 26, height: 20, rx: 3.5, class: 'rw-xcell' }, g);
      const tx = svgEl('text', { x: 0, y: 0.5, 'text-anchor': 'middle', 'dominant-baseline': 'central', class: 'rw-xtext' }, g);
      tx.dataset.entry = e + 1;
      tx.textContent = fmt(xs[t][e]);
      dots.push(g);
      continue;
    }
    dots.forEach((g, e) => { g.style.transform = `translate(${cx(t)}px, ${cy(xs[t][e])}px)`; });
    // two legends: one for the equation (its coloured value blocks), one for the chart (its marks)
    const X = (sub, e) => `<span class="rw-key rw-key-x">x<sub>${sub}</sub>${e ? `<span class="rw-idx">[${e}]</span>` : ''}</span>`;
    const S = (e) => `<span class="rw-key rw-key-s">s<sub>t</sub>${e ? `<span class="rw-idx">[${e}]</span>` : ''}</span>`;
    const R = (e) => `<span class="rw-key rw-key-r">${RN()}<sub>t</sub>${e ? `<span class="rw-idx">[${e}]</span>` : ''}</span>`;
    const item = (mark, text) => `<span class="rw-legend-item">${mark}${text}</span>`;
    const blk = (role) => `<span class="rw-legend-blk ${role}"></span>`;
    const eq = el('div', 'rw-legend');
    eq.innerHTML = d === 1
      ? item(blk('r'), `${R()} reset value`) + item(blk('x'), `${X('t−1')} previous state`) + item(blk('s'), `${S()} set value`) + item(blk('k'), 'intermediate value')
      : item(blk('r'), `${R('i, j')} reset entry`) + item(blk('x'), `${X('t−1', 'j')} previous state entry`) + item(blk('s'), `${S('i')} set entry`) + item(blk('k'), 'intermediate value');
    stageLegend.replaceChildren(eq);
    const ch = el('div', 'rw-legend rw-chart-legend');
    ch.innerHTML = d === 1
      ? item('<span class="rw-legend-pair"><span class="rw-legend-cell e0"></span></span>', `${X('t')} state, with its value`)
        + item('<span class="rw-legend-bar cap"></span>', `${R()} reset value: the state is reset down to it if above`)
        + item('<span class="rw-legend-bar floor"></span>', `${S()} set value: the state is set up to it if below`)
      : item('<span class="rw-legend-pair"><span class="rw-legend-cell e0"></span><span class="rw-legend-cell e1"></span></span>', `${X('t')} state: entry 1 filled, entry 2 outlined`)
        + item('<span class="rw-legend-mat"><i></i><i></i><i></i><i></i></span>', `${R()} reset matrix, above each step`)
        + item('<span class="rw-legend-bar floor"></span>', `${S()} set vector: entry 1 left, entry 2 right`);
    chart.appendChild(ch);
    if (typeof fitChartFrame === 'function') fitChartFrame(); // full window: frame the drawing tightly
  }
  function setDotValue(g, v) { g.querySelector('text').textContent = fmt(v); }


  function moveDots(k, vals) {
    dots.forEach((g, e) => { setDotValue(g, vals[e]); g.style.transform = `translate(${cx(k)}px, ${cy(vals[e])}px)`; });
    followLive(k);
  }
  // mid-step: a dashed connector from the previous state to the state box, redrawn every frame from the box's
  // current (animated) position, so it follows the box instead of jumping ahead; solid once the step is done
  let liveRaf = 0;
  function followLive(k) {
    const svg = chart.querySelector('svg');
    cancelAnimationFrame(liveRaf);
    if (!svg) return;
    if (k <= t) { svg.querySelectorAll('.rw-trail-live').forEach((p) => p.remove()); return; }
    const prev = states()[k - 1];
    const t0 = performance.now();
    const tick = () => {
      dots.forEach((g, e) => {
        let p = svg.querySelector('.rw-trail-live.e' + e);
        if (!p) { p = svgEl('path', { class: 'rw-trail rw-trail-live e' + e }); svg.insertBefore(p, svg.querySelector('.rw-dot')); }
        const m = new DOMMatrixReadOnly(getComputedStyle(g).transform);
        p.setAttribute('d', `M${cx(k - 1)} ${cy(prev[e])} H${m.e.toFixed(1)} V${m.f.toFixed(1)}`);
      });
      if (performance.now() - t0 < PHASE() * 1.6 + 200) liveRaf = requestAnimationFrame(tick);
    };
    tick();
  }


  // A step is four phases; "Sub-step" runs one phase, "Step" runs what is left of the current step.
  //   1: the numbers enter the formula   2: each ⊗ / min keeps the smaller value (the dot carries the state
  //   over and the cap pushes it down)   3: each ⊕ / max keeps the largest (the floor pushes it up)
  //   4: the result, and the new state enters the table and the chart
  let phase = 0; // phases done for step t + 1
  const opK = (o) => `<span class="rw-opk">${o}</span>`;
  // "Step k" tag, four progress dots (the phase), then what happens in this phase
  const phaseMsg = (k, n, text) => `<span class="rw-phase">Step ${k}</span><span class="rw-dots" aria-label="phase ${n} of 4">${[1, 2, 3, 4].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span><span class="rw-phase-text">${text}</span>`;
  function setPhase(k, n, text) { // update the message in place: dots fade, the text cross-fades
    let tag = stageMsg.querySelector('.rw-phase');
    if (!tag) { stageMsg.innerHTML = phaseMsg(k, n, text); return; }
    tag.textContent = `Step ${k}`;
    stageMsg.querySelectorAll('.rw-dots i').forEach((dot, i) => dot.classList.toggle('on', i < n));
    const tx = stageMsg.querySelector('.rw-phase-text');
    if (tx.innerHTML === text) return;
    tx.innerHTML = text;
    if (!reduce() && tx.animate) tx.animate([{ opacity: 0, transform: 'translateY(3px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
  }
  const opMin = () => (notation === 'algebra' ? '⊗' : 'min');
  const opMax = () => (notation === 'algebra' ? '⊕' : 'max');
  const phaseText = (k, n) => n === 1 ? 'Substitute the values'
    : n === 2 ? `Each ${opK(opMin())} keeps the smaller of its two values`
    : `${opK(opMax())} keeps the largest value`;
  const doneText = (k) => k < data.steps.length
    ? `${eqRes(k)}. Press <b>Step</b> for ${keyX(k + 1)}`
    : `${eqRes(k)}: all ${k} steps done. Press <b>Restart</b> to run again.`;
  const capVals = (k) => { const xprev = states()[k - 1], st = data.steps[k - 1]; return st.R.map((row) => Math.max(...xprev.map((xj, j) => Math.min(row[j], xj)))); };
  const rowsNow = () => Array.from(stageEq.querySelectorAll('.rw-row'));
  // a sub-expression "becomes" its value: the box shrinks to the value, the winner slides into place,
  // everything else fades out
  function becomes(box, winner, text, animate) {
    // finish anything still running inside (a quick click before the previous collapse ended)
    if (box.getAnimations) box.getAnimations({ subtree: true }).forEach((an) => an.finish());
    box.querySelectorAll('.rw-ghost').forEach((g) => g.remove());
    const r0 = box.getBoundingClientRect();
    const dx = winner ? winner.getBoundingClientRect().left - r0.left : 0;
    const ghost = animate ? box.innerHTML : null;
    box.classList.add('collapsed');
    box.innerHTML = `<span class="rw-arg rw-picked">${text}</span>`;
    if (!animate || reduce() || !box.animate) return;
    const w1 = box.getBoundingClientRect().width;
    const g = el('span', 'rw-ghost', ghost);
    g.querySelectorAll('.win, .rw-maxwin').forEach((w) => { w.style.visibility = 'hidden'; }); // the winner is the sliding value, not part of what fades
    box.appendChild(g);
    const ease = { duration: 420, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' };
    box.classList.add('becoming');
    box.animate([{ width: r0.width + 'px' }, { width: w1 + 'px' }], ease).onfinish = () => { box.classList.remove('becoming'); g.remove(); };
    g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'ease-out', fill: 'forwards' });
    box.firstChild.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], ease);
  }
  function collapseMins(animate) {
    rowsNow().forEach((row) => row.querySelectorAll('.rw-min').forEach((m) => becomes(m, m.querySelector('.rw-arg.win'), fmt(+m.dataset.val), animate)));
  }
  function markMax() {
    rowsNow().forEach((row) => {
      const best = +row.dataset.best;
      let marked = false;
      row.querySelectorAll('.rw-max > .rw-min .rw-picked, .rw-max > .rw-s').forEach((a) => {
        if (!marked && +a.textContent === best) { a.classList.add('rw-maxwin'); marked = true; } else a.classList.add('rw-loser');
      });
    });
  }
  function collapseMax(animate) {
    rowsNow().forEach((row) => { const mx = row.querySelector('.rw-max'); becomes(mx, mx.querySelector('.rw-maxwin'), fmt(+row.dataset.best), animate); });
  }
  function runPhase() {
    const k = t + 1;
    if (phase === 0) {
      // the equation of step k is usually already on screen (shown while idle): keep it, no rebuild or fade
      const shown = stageEq.dataset.k === String(k) && stage.classList.contains('p1') && !stage.classList.contains('p2');
      if (!shown) {
        stageStep(k);
        stage.classList.remove('p1', 'p2', 'p3', 'p4');
        void stage.offsetWidth;
        stage.classList.add('p1');
      }
      chart.querySelectorAll('.rw-col').forEach((c) => c.classList.toggle('current', +c.dataset.k === k));
      setPhase(k, 1, phaseText(k, 1));
    } else if (phase === 1) {
      stage.classList.add('p2');
      moveDots(k, states()[k - 1]);
      setTimeout(() => moveDots(k, capVals(k)), PHASE() * 0.55);
      setPhase(k, 2, phaseText(k, 2));
    } else if (phase === 2) {
      collapseMins(true);
      stage.classList.add('p3');
      markMax();
      moveDots(k, states()[k]);
      setPhase(k, 3, phaseText(k, 3));
    } else {
      collapseMax(true);
      stage.classList.add('p4');
      t = k;
      const cell = tableWrap.querySelector(`.rw-x td[data-col="${k}"] .rw-state`);
      if (cell) cell.classList.add('shown');
      markColumns();
      drawChart();
      setPhase(k, 4, doneText(k));
    }
    phase = (phase + 1) % 4;
    updateNav();
  }
  // jump to a state (t steps done, phase phases of the next step done) without animation
  function renderState(nt, np) {
    playing = false; bPlay.innerHTML = label('play', 'Play'), bPlay.setAttribute('aria-label', 'Play'), bPlay.title = 'Play';
    root.classList.add('rw-instant');
    t = nt; phase = np;
    buildTable();
    drawChart();
    if (np === 0) {
      if (t === 0) stageIdle();
      else { showDone(t); setPhase(t, 4, doneText(t)); }
    } else {
      const k = t + 1;
      stageStep(k);
      stage.className = 'rw-stage p1' + (np >= 2 ? ' p2' : '');
      chart.querySelectorAll('.rw-col').forEach((c) => c.classList.toggle('current', +c.dataset.k === k));
      if (np >= 2) moveDots(k, capVals(k));
      if (np >= 3) { collapseMins(false); stage.classList.add('p3'); markMax(); moveDots(k, states()[k]); }
      setPhase(k, np, phaseText(k, np));
    }
    updateNav();
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('rw-instant')));
  }
  function backSub() { if (busy) return; if (phase > 0) renderState(t, phase - 1); else if (t > 0) renderState(t - 1, 3); }
  function backStep() { if (busy) return; if (phase > 0) renderState(t, 0); else if (t > 0) renderState(t - 1, 0); }
  function updateNav() {
    const atStart = t === 0 && phase === 0, atEnd = t >= data.steps.length;
    bBack.disabled = bBackSub.disabled = atStart;
    bStep.disabled = bSub.disabled = atEnd;
  }
  async function subStep() {
    if (busy || t >= data.steps.length) return;
    busy = true;
    runPhase();
    await wait(PHASE() * 0.6);
    busy = false;
  }
  async function step() {
    if (busy || t >= data.steps.length) return;
    busy = true;
    do {
      runPhase();
      await wait(phase === 0 ? PHASE() * 0.4 : PHASE());
    } while (phase !== 0);
    busy = false;
  }
  function showDone(k) { // the finished view of step k, without animation: x_k = value
    stageStep(k);
    stage.className = 'rw-stage p1 p2 p3 p4';
    collapseMins(false);
    markMax();
    collapseMax(false);
  }

  function toSub(n) { return String(n).split('').map((c) => '₀₁₂₃₄₅₆₇₈₉'[+c]).join(''); }

  async function play() {
    if (playing) { playing = false; bPlay.innerHTML = label('play', 'Play'), bPlay.setAttribute('aria-label', 'Play'), bPlay.title = 'Play'; return; }
    if (t >= data.steps.length) reset();
    playing = true; bPlay.innerHTML = label('pause', 'Pause'), bPlay.setAttribute('aria-label', 'Pause'), bPlay.title = 'Pause';
    while (playing && t < data.steps.length) {
      await step();
      if (playing && t < data.steps.length) await wait(reduce() ? 400 : PHASE());
    }
    playing = false; bPlay.innerHTML = label('play', 'Play'), bPlay.setAttribute('aria-label', 'Play'), bPlay.title = 'Play';
    if (t >= data.steps.length) stageIdleSoon();
  }
  function stageIdleSoon() {} // the finished step stays on screen, with its message

  function reset() {
    playing = false; bPlay.innerHTML = label('play', 'Play'), bPlay.setAttribute('aria-label', 'Play'), bPlay.title = 'Play';
    t = 0; busy = false; phase = 0;
    stage.className = 'rw-stage';
    buildTable();
    drawChart();
    stageIdle();
    updateNav();
  }
  bStep.addEventListener('click', async () => { if (t >= data.steps.length) { reset(); return; } await step(); if (t >= data.steps.length) stageIdleSoon(); });
  bPlay.addEventListener('click', play);
  hint.querySelector('.rw-totable').addEventListener('click', () => {
    const box = root.closest('.rw-full'); // in full window the overlay scrolls, not the page
    const scroller = box || document.scrollingElement;
    const base = box ? box.getBoundingClientRect().top : 0;
    const target = figTable.getBoundingClientRect().top - base + scroller.scrollTop - (ctrl.getBoundingClientRect().bottom - base + 12);
    scroller.scrollTo({ top: target, behavior: reduce() ? 'auto' : 'smooth' });
  });
  bBack.addEventListener('click', backStep);
  bBackSub.addEventListener('click', backSub);
  bSub.addEventListener('click', async () => { if (t >= data.steps.length) { reset(); return; } await subStep(); if (t >= data.steps.length && phase === 0) stageIdleSoon(); });
  bReset.addEventListener('click', () => reset()); // back to step 0, keeping the values

  // follow the State switch of the recurrence card (Scalar: d = 1, Vector: d = 2)
  function syncDim() {
    const vec = !!document.querySelector('.recur-controls .dim-tabs button[data-dim="general"][aria-pressed="true"]');
    const nd = vec ? 2 : 1;
    if (nd === d && tableWrap.firstChild) return;
    d = nd; data = clone(DEFAULTS[d]); reset();
    root.classList.toggle('rw-vector', d === 2);
  }
  document.querySelectorAll('.recur-controls .dim-tabs button').forEach((b) => new MutationObserver(syncDim).observe(b, { attributes: true, attributeFilter: ['aria-pressed'] }));
  // layout changes (window resize, full window, wrapping): the band follows at once, no slide
  function snapBand() {
    const band = tableWrap.querySelector('.rw-band');
    if (band) band.classList.add('rw-snap');
    placeBand();
    if (band) requestAnimationFrame(() => requestAnimationFrame(() => band.classList.remove('rw-snap')));
  }
  addEventListener('resize', snapBand);
  new ResizeObserver(snapBand).observe(tableWrap);
  syncDim();
  // follow the Notation switch (Compact: ⊕, ⊗; Explicit: max, min)
  function syncNotation() {
    const b = document.querySelector('.recur-controls .notation-tabs button[aria-pressed="true"]');
    const n = b ? b.dataset.notation : 'algebra';
    if (n === notation) return;
    notation = n;
    if (busy || phase > 0) return; // mid-step: the next step picks it up
    const msg = stageMsg.innerHTML;
    if (t > 0 && /done/i.test(msg)) { showDone(t); stageMsg.innerHTML = msg; } else stageIdle();
  }
  document.querySelectorAll('.recur-controls .notation-tabs button').forEach((b) => new MutationObserver(syncNotation).observe(b, { attributes: true, attributeFilter: ['aria-pressed'] }));
  syncNotation();
})();
