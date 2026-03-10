// ============================================================
// STATE
// ============================================================
let expression = '';
let cursorPos = 0;
let shiftMode = false;
let alphaMode = false;
let currentMode = 'COMP';
let ans = 0;
let memory = 0;
let history = [];
let historyIdx = -1;
let modeMenuOpen = false;
let variables = { A:0, B:0, C:0, D:0, E:0, F:0, X:0, Y:0, M:0 };

// ============================================================
// BACKGROUND ANIMATION
// ============================================================
(function() {
  const syms = ['+','−','×','÷','π','√','∑','∫','θ','log','sin','cos','tan','²','∞','Δ','λ','φ'];
  const canvas = document.getElementById('bgCanvas');
  for (let i = 0; i < 28; i++) {
    const el = document.createElement('div');
    el.className = 'float-sym';
    el.textContent = syms[Math.floor(Math.random() * syms.length)];
    el.style.left = Math.random() * 100 + 'vw';
    el.style.animationDuration = (12 + Math.random() * 20) + 's';
    el.style.animationDelay = (-Math.random() * 20) + 's';
    el.style.fontSize = (0.8 + Math.random() * 1.8) + 'rem';
    canvas.appendChild(el);
  }
})();

// ============================================================
// DISPLAY UPDATE
// ============================================================
function updateDisplay() {
  const inp = document.getElementById('dispInput');
  const res = document.getElementById('dispResult');
  // Show expression with cursor
  const beforeCursor = expression.slice(0, cursorPos);
  const afterCursor = expression.slice(cursorPos);
  inp.innerHTML = escapeHtml(beforeCursor) + '<span class="cursor"></span>' + escapeHtml(afterCursor);
}

function escapeHtml(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function setResult(val, isError=false) {
  const res = document.getElementById('dispResult');
  res.textContent = val;
  res.className = 'display-result' + (isError ? ' error' : '');
}

function updateIndicators() {
  document.getElementById('shiftInd').classList.toggle('active', shiftMode);
  document.getElementById('alphaInd').classList.toggle('active', alphaMode);
  const calc = document.getElementById('calc');
  calc.classList.toggle('shift-on', shiftMode);
  calc.classList.toggle('alpha-on', alphaMode);
}

// ============================================================
// KEY PRESS SOUND (subtle click)
// ============================================================
let audioCtx = null;
function playClick() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.type = 'square';
    osc.frequency.value = 1200;
    gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.04);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.04);
  } catch(e) {}
}

function animateBtn(btn) {
  if (!btn) return;
  btn.classList.add('pressed');
  setTimeout(() => btn.classList.remove('pressed'), 120);
}

// ============================================================
// CORE KEY HANDLERS
// ============================================================
function pressKey(btn) {
  // Guard: accept either an element or a plain string value (Issue #1 fix)
  if (typeof btn === 'string') {
    const fakeVal = btn;
    playClick();
    closeModeMenu();
    shiftMode = false;
    alphaMode = false;
    updateIndicators();
    processValue(fakeVal);
    return;
  }
  // btn must have data-normal (Issue #8 guard)
  if (!btn || !btn.getAttribute) return;

  playClick();
  animateBtn(btn);
  closeModeMenu();

  let val = btn.dataset.normal || btn.getAttribute('data-normal') || '';
  if (shiftMode && btn.dataset.shift) val = btn.dataset.shift;
  else if (alphaMode && btn.dataset.alpha) val = btn.dataset.alpha;

  shiftMode = false;
  alphaMode = false;
  updateIndicators();

  processValue(val);
}

// ── processValue(): central value router (Issue #9 / shared path fix) ──
function processValue(val) {
  if (!val) return;

  // Special handling
  if (val === 'π') { insertText('π'); return; }
  if (val === 'e') { insertText('e'); return; }
  if (val === 'Ans') { insertText('Ans'); return; }
  if (val === 'M+') { pressM('+'); return; }
  if (val === 'M-') { pressM('-'); return; }
  if (val === 'STAT') { openStatMode(); return; }
  if (val === 'DEL') { pressDel(); return; }
  if (val === 'AC') { pressAC(); return; }
  if (val === 'S⇔D') { pressStoD(); return; }

  // ∫ button — open guided integral input dialog
  if (val === '∫') { openIntegralDialog(); return; }

  // Multiplication symbol — ensure × not X (Issue #3 fix)
  if (val === 'X' || val === 'x') { insertText('×'); return; }

  // Trig / functions
  if (['sin(','cos(','tan(','sin⁻¹(','cos⁻¹(','tan⁻¹(','log(','ln(','√(','∛(','Abs('].includes(val)) {
    insertText(val);
    return;
  }

  // Power shortcuts
  if (val === 'x²') { insertText('²'); return; }
  if (val === 'x³') { insertText('³'); return; }
  if (val === '^') { insertText('^'); return; }
  if (val === 'x^-1') { insertText('⁻¹'); return; }
  if (val === 'x!') { insertText('!'); return; }
  if (val === '%') { insertText('%'); return; }

  // EXP / ×10^
  if (val === '×10^') { insertText('E'); return; }
  if (val === 'x10^') { insertText('E'); return; }

  // ALPHA variables
  if (/^[A-Z]$/.test(val)) { insertText(val); return; }

  // Default: insert as-is
  insertText(val);
}

function insertText(text) {
  expression = expression.slice(0, cursorPos) + text + expression.slice(cursorPos);
  cursorPos += text.length;
  updateDisplay();
}

function pressShift() {
  playClick();
  if (alphaMode) { alphaMode = false; }
  shiftMode = !shiftMode;
  updateIndicators();
  closeModeMenu();
}

function pressAlpha() {
  playClick();
  if (shiftMode) { shiftMode = false; }
  alphaMode = !alphaMode;
  updateIndicators();
  closeModeMenu();
}

function pressMode() {
  playClick();
  shiftMode = false; alphaMode = false;
  updateIndicators();
  modeMenuOpen = !modeMenuOpen;
  document.getElementById('modeMenu').classList.toggle('visible', modeMenuOpen);
}

function closeModeMenu() {
  modeMenuOpen = false;
  document.getElementById('modeMenu').classList.remove('visible');
}

function selectMode(n, name) {
  currentMode = name;
  document.getElementById('modeIndicator').textContent = name;
  closeModeMenu();
  expression = '';
  cursorPos = 0;
  setResult('0');
  updateDisplay();
  if (name === 'CMPLX') openCmplxMode();
  else if (name === 'BASE-N') openBaseNMode();
  else if (name === 'STAT') openStatMode();
  else if (name === 'TABLE') openTableMode();
  else if (name === 'EQN') openEqnMode();
  else if (name === 'MATRIX') openMatrixMode();
  else if (name === 'VECTOR') openVectorMode();
}

function pressOn() {
  playClick();
  expression = '';
  cursorPos = 0;
  setResult('0');
  updateDisplay();
  shiftMode = false; alphaMode = false;
  updateIndicators();
  closeModeMenu();
}

function pressAC() {
  playClick();
  expression = '';
  cursorPos = 0;
  setResult('0');
  updateDisplay();
  shiftMode = false; alphaMode = false;
  updateIndicators();
  closeModeMenu();
}

function pressDel() {
  playClick();
  if (cursorPos > 0) {
    expression = expression.slice(0, cursorPos - 1) + expression.slice(cursorPos);
    cursorPos--;
    updateDisplay();
  }
}


// ── handleArrow() — alias for D-pad (Issue #7 fix) ──────────────
function handleArrow(direction) {
  if (direction === 'left')  pressLeft();
  else if (direction === 'right') pressRight();
  else if (direction === 'up')    pressUp();
  else if (direction === 'down')  pressDown();
}

function pressLeft() {
  playClick();
  if (cursorPos > 0) { cursorPos--; updateDisplay(); }
}

function pressRight() {
  playClick();
  if (cursorPos < expression.length) { cursorPos++; updateDisplay(); }
}

function pressUp() {
  playClick();
  navHistory(-1);
}

function pressDown() {
  playClick();
  navHistory(1);
}

function pressStoD() {
  playClick();
  // Toggle between decimal and fraction/standard display
  const res = document.getElementById('dispResult');
  const current = res.textContent;
  const num = parseFloat(current);
  if (!isNaN(num) && isFinite(num)) {
    // Try to show as fraction if it's a simple decimal
    const frac = toFraction(num);
    if (frac && res.textContent !== frac) {
      res.textContent = frac;
    } else {
      res.textContent = formatNum(num);
    }
  }
}

function toFraction(decimal) {
  if (Number.isInteger(decimal)) return null;
  const tolerance = 1e-9;
  let h1=1, h2=0, k1=0, k2=1, b=decimal;
  do {
    const a = Math.floor(b);
    let aux = h1; h1 = a*h1+h2; h2 = aux;
    aux = k1; k1 = a*k1+k2; k2 = aux;
    b = 1/(b-a);
  } while (Math.abs(decimal - h1/k1) > decimal*tolerance && k1 < 1000);
  if (k1 > 1 && k1 < 1000) return `${h1}/${k1}`;
  return null;
}

function pressMR() {
  playClick();
  if (shiftMode) { memory = 0; shiftMode = false; updateIndicators(); setResult('M=0'); return; }
  insertText(memory.toString());
}

function pressM(op) {
  playClick();
  const result = evaluate(expression || ans.toString());
  if (result !== null) {
    if (op === '+') memory += result;
    else memory -= result;
    setResult('M=' + formatNum(memory));
  }
}

// ============================================================
// HISTORY NAV
// ============================================================
document.addEventListener('keydown', function(e) {
  if (e.key === 'ArrowLeft') { pressLeft(); e.preventDefault(); }
  else if (e.key === 'ArrowRight') { pressRight(); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { navHistory(-1); e.preventDefault(); }
  else if (e.key === 'ArrowDown') { navHistory(1); e.preventDefault(); }
  else if (e.key === 'Enter') { pressEquals(); e.preventDefault(); }
  else if (e.key === 'Backspace') { pressDel(); e.preventDefault(); }
  else if (e.key === 'Escape') { pressAC(); e.preventDefault(); }
  else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
    const char = e.key;
    if (/[0-9\+\-\*\/\.\(\)\^%]/.test(char)) {
      insertText(char === '*' ? '×' : char === '/' ? '÷' : char);
    }
  }
});

function navHistory(dir) {
  if (history.length === 0) return;
  historyIdx = Math.max(0, Math.min(history.length - 1, historyIdx + dir));
  expression = history[historyIdx] || '';
  cursorPos = expression.length;
  updateDisplay();
}

function toggleHistory() {
  const panel = document.getElementById('histPanel');
  const isVis = panel.classList.toggle('visible');
  document.getElementById('histToggle').textContent = isVis ? '▲ HISTORY' : '▼ HISTORY';
}

function addHistory(expr, result) {
  history.unshift(expr);
  if (history.length > 20) history.pop();
  historyIdx = -1;
  const panel = document.getElementById('histPanel');
  const entry = document.createElement('div');
  entry.className = 'history-entry';
  entry.textContent = expr + ' = ' + result;
  panel.insertBefore(entry, panel.firstChild);
  if (panel.children.length > 20) panel.removeChild(panel.lastChild);
}

// ============================================================
// DEGREE-MODE TRIG HELPERS (Fix #1 — sin/cos/tan use degrees)
// ============================================================
function sinDeg(x)  { return Math.sin(x * Math.PI / 180); }
function cosDeg(x)  { return Math.cos(x * Math.PI / 180); }
function tanDeg(x)  { return Math.tan(x * Math.PI / 180); }
// Inverse trig — return degrees (Fix #2)
function asinDeg(x) { return Math.asin(x) * 180 / Math.PI; }
function acosDeg(x) { return Math.acos(x) * 180 / Math.PI; }
function atanDeg(x) { return Math.atan(x) * 180 / Math.PI; }
// Safe log base-10 — works in all browsers (Fix #5)
function log10(x)   { return Math.log(x) / Math.LN10; }

// ============================================================
// INTEGRAL DIALOG — guides user to enter ∫(lower,upper,f(x))
// ============================================================
function openIntegralDialog() {
  openModal(`
    <h3>∫ NUMERICAL INTEGRATION</h3>
    <label>Lower bound (a)</label>
    <input type="text" id="intA" value="0" placeholder="e.g. 0 or π/2">
    <label>Upper bound (b)</label>
    <input type="text" id="intB" value="1" placeholder="e.g. 1 or π">
    <label>f(x) — use x as variable</label>
    <input type="text" id="intFx" value="x^2" placeholder="e.g. sin(x), log(e^x), x^2+1">
    <div style="background:rgba(74,240,160,0.07);border-radius:4px;padding:6px 8px;margin:6px 0;font-family:'Share Tech Mono',monospace;font-size:0.62rem;color:#6be0a8">
      Examples:<br>
      log(e^x) · x^2 · sin(x) · √(x) · x^3−2x
    </div>
    <div class="modal-btns">
      <button class="modal-btn primary" onclick="confirmIntegral()">INSERT ∫</button>
      <button class="modal-btn secondary" onclick="closeModal()">CANCEL</button>
    </div>
    <div class="modal-result" id="intPreview"></div>
  `);
  // Live preview
  ['intA','intB','intFx'].forEach(id => {
    document.getElementById(id).addEventListener('input', updateIntPreview);
  });
  updateIntPreview();
}

function updateIntPreview() {
  const a  = document.getElementById('intA')?.value  || '0';
  const b  = document.getElementById('intB')?.value  || '1';
  const fx = document.getElementById('intFx')?.value || 'x';
  const prev = document.getElementById('intPreview');
  if (prev) prev.textContent = `Will insert:\n∫(${a},${b},${fx})`;
}

function confirmIntegral() {
  const a  = document.getElementById('intA').value.trim()  || '0';
  const b  = document.getElementById('intB').value.trim()  || '1';
  const fx = document.getElementById('intFx').value.trim() || 'x';
  closeModal();
  // Clear current expression and insert the full integral call
  expression = `∫(${a},${b},${fx})`;
  cursorPos = expression.length;
  updateDisplay();
  // Auto-evaluate immediately so user sees the result right away
  pressEquals();
}

// ============================================================
// NUMERICAL INTEGRATION — Trapezoidal Rule
// Syntax: ∫(lowerBound, upperBound, f(x))   e.g. ∫(0,1,x^2)
// ============================================================
function applyMathSubstitutions(str) {
  // Fix #4 — Unicode minus (−) must become ASCII minus (-) first
  str = str.replace(/−/g, '-');
  str = str.replace(/×/g, '*').replace(/÷/g, '/');

  // Fix #6 — π and standalone e (before any function substitution)
  str = str.replace(/π/g, 'Math.PI');
  str = str.replace(/(?<![a-zA-Z])e(?![a-zA-Z0-9_(])/g, 'Math.E');

  // Fix #3 — normalise sin-(  cos-(  tan-(  before trig replacement
  // so "sin-(90)" becomes "sin(-90)" → "sinDeg(-90)"
  str = str.replace(/sin-\(/g, 'sin(-');
  str = str.replace(/cos-\(/g, 'cos(-');
  str = str.replace(/tan-\(/g, 'tan(-');

  // Fix #2 — inverse trig → degree-returning wrappers (MUST come before forward trig)
  str = str.replace(/sin⁻¹\(/g, 'asinDeg(');
  str = str.replace(/cos⁻¹\(/g, 'acosDeg(');
  str = str.replace(/tan⁻¹\(/g, 'atanDeg(');

  // Fix #1 — forward trig → degree-accepting wrappers
  str = str.replace(/sin\(/g, 'sinDeg(');
  str = str.replace(/cos\(/g, 'cosDeg(');
  str = str.replace(/tan\(/g, 'tanDeg(');

  // Fix #5 — log → safe log10 wrapper; ln → natural log
  str = str.replace(/log\(/g, 'log10(');
  str = str.replace(/ln\(/g,  'Math.log(');

  str = str.replace(/√\(/g,   'Math.sqrt(');
  str = str.replace(/∛\(/g,   'Math.cbrt(');
  str = str.replace(/Abs\(/g, 'Math.abs(');
  str = str.replace(/²/g,     '**2');
  str = str.replace(/³/g,     '**3');
  str = str.replace(/⁻¹/g,    '**(-1)');
  str = str.replace(/\^/g,    '**');
  return str;
}

function numericalIntegrate(a, b, exprStr, steps = 1000) {
  const h = (b - a) / steps;
  let sum = 0;
  function f(x) {
    let sub = exprStr.replace(/\bx\b/g, '(' + x + ')');
    sub = applyMathSubstitutions(sub);
    try { return new Function('"use strict"; return (' + sub + ')')(); }
    catch(err) { return 0; }
  }
  for (let i = 0; i < steps; i++) {
    const x1 = a + i * h;
    const x2 = a + (i + 1) * h;
    sum += (f(x1) + f(x2)) * h / 2;
  }
  return sum;
}

// ============================================================
// EVALUATION ENGINE
// ============================================================
function evaluate(expr) {
  try {
    let e = expr.trim();

    // Handle ∫ — numerical integration
    // Parse ∫(a,b,f(x)) with paren-aware splitting so f(x) can contain nested functions
    if (e.startsWith('∫(') && e.endsWith(')')) {
      const inner = e.slice(2, -1); // strip ∫( and )
      // Walk inner string counting paren depth to find the two top-level commas
      const parts = [];
      let depth = 0, start = 0;
      for (let i = 0; i < inner.length; i++) {
        if (inner[i] === '(') depth++;
        else if (inner[i] === ')') depth--;
        else if (inner[i] === ',' && depth === 0) {
          parts.push(inner.slice(start, i).trim());
          start = i + 1;
          if (parts.length === 2) { parts.push(inner.slice(start).trim()); break; }
        }
      }
      if (parts.length === 3) {
        const a    = evaluate(parts[0]);
        const b    = evaluate(parts[1]);
        const body = parts[2];
        if (a === null || b === null) return null;
        return numericalIntegrate(a, b, body);
      }
    }
    // Any remaining bare ∫ → safe Math ERROR
    if (e.includes('∫')) return null;

    // EXP notation — fully closed bracket, runs before e→Math.E
    e = e.replace(/(\d+(?:\.\d+)?)E(-?\d+)/g, '($1*Math.pow(10,$2))');

    // Ans and stored variables
    e = e.replace(/\bAns\b/g, ans.toString());
    for (const [k, v] of Object.entries(variables)) {
      e = e.replace(new RegExp('\\b' + k + '\\b', 'g'), v.toString());
    }

    // All symbol/function substitutions via shared helper
    e = applyMathSubstitutions(e);

    // Factorial
    e = e.replace(/(\d+)!/g, (_, n) => factorial(parseInt(n)));

    // Percentage
    e = e.replace(/(\d+(?:\.\d+)?)%/g, '($1/100)');

    // Implicit multiplication — careful not to split function names like log10
    // Use negative lookbehind: digit preceded by word char (end of function name) is NOT a standalone digit
    e = e.replace(/(?<![a-zA-Z])(\d)(sinDeg|cosDeg|tanDeg|asinDeg|acosDeg|atanDeg|log10|Math\.)/g, '$1*$2');
    e = e.replace(/\)(sinDeg|cosDeg|tanDeg|asinDeg|acosDeg|atanDeg|log10|Math\.)/g, ')*$1');
    e = e.replace(/\)(\d)/g, ')*$1');
    e = e.replace(/(?<![a-zA-Z0-9])(\d)\(/g, '$1*(');

    const result = new Function(
      '"use strict";' +
      'var sinDeg=function(x){return Math.sin(x*Math.PI/180)};' +
      'var cosDeg=function(x){return Math.cos(x*Math.PI/180)};' +
      'var tanDeg=function(x){return Math.tan(x*Math.PI/180)};' +
      'var asinDeg=function(x){return Math.asin(x)*180/Math.PI};' +
      'var acosDeg=function(x){return Math.acos(x)*180/Math.PI};' +
      'var atanDeg=function(x){return Math.atan(x)*180/Math.PI};' +
      'var log10=function(x){return Math.log(x)/Math.LN10};' +
      'return (' + e + ')'
    )();

    if (!isFinite(result) || isNaN(result)) return null;
    return result;

  } catch(err) {
    return null;
  }
}

function factorial(n) {
  if (n < 0 || n > 170 || !Number.isInteger(n)) return NaN;
  if (n <= 1) return 1;
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

function formatNum(n) {
  if (n === undefined || n === null) return 'Math ERROR';
  if (!isFinite(n)) return n > 0 ? '+∞' : '-∞';
  if (Math.abs(n) >= 1e10 || (Math.abs(n) < 1e-9 && n !== 0)) {
    return n.toExponential(6).replace('e+', '×10^').replace('e', '×10^');
  }
  // Smart decimal formatting
  const s = parseFloat(n.toPrecision(10)).toString();
  return s;
}

function pressEquals() {
  playClick();
  closeModeMenu();
  if (!expression.trim()) return;

  if (currentMode === 'COMP') {
    const result = evaluate(expression);
    if (result === null) {
      setResult('Math ERROR', true);
    } else {
      ans = result;
      const formatted = formatNum(result);
      setResult(formatted);
      addHistory(expression, formatted);
      expression = '';
      cursorPos = 0;
      updateDisplay();
    }
  } else if (currentMode === 'BASE-N') {
    evalBaseN();
  }
}

// ============================================================
// MODAL HELPERS
// ============================================================
function openModal(html) {
  document.getElementById('modalContent').innerHTML = html;
  document.getElementById('modalOverlay').classList.add('visible');
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('visible');
}

document.getElementById('modalOverlay').addEventListener('click', function(e) {
  if (e.target === this) closeModal();
});

// ============================================================
// CMPLX MODE
// ============================================================
function openCmplxMode() {
  openModal(`
    <h3>COMPLEX NUMBER</h3>
    <label>Real Part (a)</label>
    <input type="number" id="cmpA" value="3" step="any">
    <label>Imaginary Part (b) — for a+bi</label>
    <input type="number" id="cmpB" value="4" step="any">
    <label>Operation</label>
    <select id="cmpOp">
      <option value="info">Info (a+bi)</option>
      <option value="add">Add two complex numbers</option>
      <option value="mul">Multiply</option>
      <option value="div">Divide</option>
    </select>
    <div id="cmpExtra" style="display:none">
      <label>Second: Real (c)</label>
      <input type="number" id="cmpC" value="1" step="any">
      <label>Second: Imaginary (d)</label>
      <input type="number" id="cmpD" value="2" step="any">
    </div>
    <div class="modal-btns">
      <button class="modal-btn primary" onclick="calcCmplx()">CALCULATE</button>
      <button class="modal-btn secondary" onclick="closeModal()">CLOSE</button>
    </div>
    <div class="modal-result" id="cmpResult"></div>
  `);
  document.getElementById('cmpOp').addEventListener('change', function() {
    document.getElementById('cmpExtra').style.display = this.value !== 'info' ? 'block' : 'none';
  });
}

function calcCmplx() {
  const a = parseFloat(document.getElementById('cmpA').value) || 0;
  const b = parseFloat(document.getElementById('cmpB').value) || 0;
  const op = document.getElementById('cmpOp').value;
  let out = '';

  if (op === 'info') {
    const mag = Math.sqrt(a*a + b*b);
    const arg = Math.atan2(b, a) * 180 / Math.PI;
    out = `z = ${a} + ${b}i\n|z| = ${formatNum(mag)}\narg(z) = ${formatNum(arg)}°\nRe = ${a}  Im = ${b}`;
  } else {
    const c = parseFloat(document.getElementById('cmpC').value) || 0;
    const d = parseFloat(document.getElementById('cmpD').value) || 0;
    let re, im;
    if (op === 'add') { re = a+c; im = b+d; }
    else if (op === 'mul') { re = a*c - b*d; im = a*d + b*c; }
    else if (op === 'div') {
      const denom = c*c + d*d;
      re = (a*c + b*d)/denom; im = (b*c - a*d)/denom;
    }
    out = `Result: ${formatNum(re)} + ${formatNum(im)}i`;
    if (op !== 'add') out += `\n|z| = ${formatNum(Math.sqrt(re*re+im*im))}`;
  }
  document.getElementById('cmpResult').textContent = out;
}

// ============================================================
// BASE-N MODE
// ============================================================
function openBaseNMode() {
  openModal(`
    <h3>BASE-N CONVERTER</h3>
    <div class="base-tabs">
      <div class="base-tab active" onclick="setBaseInput('DEC',this)">DEC</div>
      <div class="base-tab" onclick="setBaseInput('HEX',this)">HEX</div>
      <div class="base-tab" onclick="setBaseInput('BIN',this)">BIN</div>
      <div class="base-tab" onclick="setBaseInput('OCT',this)">OCT</div>
    </div>
    <label id="baseInputLabel">Enter Decimal value</label>
    <input type="text" id="baseInput" value="255" placeholder="Enter value...">
    <label>Logic Operation (optional)</label>
    <select id="logicOp">
      <option value="">None</option>
      <option value="AND">AND</option>
      <option value="OR">OR</option>
      <option value="XOR">XOR</option>
      <option value="NOT">NOT</option>
    </select>
    <div id="logicSecond" style="display:none">
      <label>Second operand (decimal)</label>
      <input type="number" id="logicB" value="170">
    </div>
    <div class="modal-btns">
      <button class="modal-btn primary" onclick="calcBaseN()">CONVERT</button>
      <button class="modal-btn secondary" onclick="closeModal()">CLOSE</button>
    </div>
    <div class="modal-result" id="baseResult"></div>
  `);
  document.getElementById('logicOp').addEventListener('change', function() {
    document.getElementById('logicSecond').style.display = this.value && this.value !== 'NOT' ? 'block' : 'none';
  });
}

let baseInputMode = 'DEC';
function setBaseInput(mode, el) {
  baseInputMode = mode;
  document.querySelectorAll('.base-tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  const labels = {DEC:'Enter Decimal',HEX:'Enter Hexadecimal',BIN:'Enter Binary',OCT:'Enter Octal'};
  document.getElementById('baseInputLabel').textContent = labels[mode];
  document.getElementById('baseInput').value = '';
}

function calcBaseN() {
  const raw = document.getElementById('baseInput').value.trim();
  const bases = {DEC:10, HEX:16, BIN:2, OCT:8};
  let n = parseInt(raw, bases[baseInputMode]);
  if (isNaN(n)) { document.getElementById('baseResult').textContent = 'Invalid input'; return; }

  const op = document.getElementById('logicOp').value;
  if (op) {
    const b = parseInt(document.getElementById('logicB')?.value || '0');
    if (op === 'AND') n = n & b;
    else if (op === 'OR') n = n | b;
    else if (op === 'XOR') n = n ^ b;
    else if (op === 'NOT') n = ~n >>> 0;
  }

  document.getElementById('baseResult').textContent =
    `DEC: ${n >>> 0}\nHEX: ${(n>>>0).toString(16).toUpperCase()}\nBIN: ${(n>>>0).toString(2)}\nOCT: ${(n>>>0).toString(8)}`;
}

function evalBaseN() {
  const result = evaluate(expression);
  if (result !== null) {
    const n = Math.round(result);
    setResult('DEC:' + n + ' HEX:' + n.toString(16).toUpperCase());
    addHistory(expression, n.toString());
    expression = ''; cursorPos = 0; updateDisplay();
  } else {
    setResult('Math ERROR', true);
  }
}

// ============================================================
// STAT MODE
// ============================================================
function openStatMode() {
  openModal(`
    <h3>STATISTICS</h3>
    <label>Enter data (comma separated)</label>
    <input type="text" id="statData" value="2,4,6,8,10,12,14" placeholder="e.g. 1,2,3,4,5">
    <label>Analysis type</label>
    <select id="statType">
      <option value="basic">Basic Stats</option>
      <option value="freq">Frequency (x,f pairs)</option>
      <option value="reg">Linear Regression (x,y pairs)</option>
    </select>
    <div class="modal-btns">
      <button class="modal-btn primary" onclick="calcStat()">CALCULATE</button>
      <button class="modal-btn secondary" onclick="closeModal()">CLOSE</button>
    </div>
    <div class="modal-result" id="statResult"></div>
  `);
}

function calcStat() {
  const raw = document.getElementById('statData').value.split(',').map(s => parseFloat(s.trim())).filter(n => !isNaN(n));
  const type = document.getElementById('statType').value;
  if (raw.length === 0) { document.getElementById('statResult').textContent = 'No data'; return; }

  if (type === 'basic') {
    const n = raw.length;
    const sum = raw.reduce((a,b) => a+b, 0);
    const mean = sum / n;
    const variance = raw.reduce((a,b) => a + (b-mean)**2, 0) / n;
    const sd = Math.sqrt(variance);
    const sorted = [...raw].sort((a,b) => a-b);
    const med = n%2===0 ? (sorted[n/2-1]+sorted[n/2])/2 : sorted[Math.floor(n/2)];
    document.getElementById('statResult').textContent =
      `n = ${n}\nΣx = ${formatNum(sum)}\nx̄ = ${formatNum(mean)}\nσ = ${formatNum(sd)}\nMedian = ${formatNum(med)}\nMin = ${sorted[0]}  Max = ${sorted[n-1]}`;
  } else if (type === 'reg') {
    const pairs = [];
    for (let i = 0; i < raw.length - 1; i += 2) pairs.push([raw[i], raw[i+1]]);
    if (pairs.length < 2) { document.getElementById('statResult').textContent = 'Need x,y pairs'; return; }
    const n = pairs.length;
    const sx = pairs.reduce((a,p) => a+p[0], 0);
    const sy = pairs.reduce((a,p) => a+p[1], 0);
    const sxx = pairs.reduce((a,p) => a+p[0]**2, 0);
    const sxy = pairs.reduce((a,p) => a+p[0]*p[1], 0);
    const b = (n*sxy - sx*sy) / (n*sxx - sx**2);
    const a2 = (sy - b*sx) / n;
    const r = (n*sxy - sx*sy) / Math.sqrt((n*sxx-sx**2) * (n*pairs.reduce((a,p)=>a+p[1]**2,0)-sy**2));
    document.getElementById('statResult').textContent =
      `y = ax + b\na = ${formatNum(b)}\nb = ${formatNum(a2)}\nr = ${formatNum(r)}\nr² = ${formatNum(r**2)}`;
  }
}

// ============================================================
// TABLE MODE
// ============================================================
function openTableMode() {
  openModal(`
    <h3>TABLE GENERATOR</h3>
    <label>f(x) = (use x as variable)</label>
    <input type="text" id="tblFunc" value="x^2 + 2*x" placeholder="e.g. sin(x)">
    <label>Start x</label>
    <input type="number" id="tblStart" value="-3" step="any">
    <label>End x</label>
    <input type="number" id="tblEnd" value="3" step="any">
    <label>Step</label>
    <input type="number" id="tblStep" value="1" step="any">
    <div class="modal-btns">
      <button class="modal-btn primary" onclick="calcTable()">GENERATE</button>
      <button class="modal-btn secondary" onclick="closeModal()">CLOSE</button>
    </div>
    <div id="tblResult" style="max-height:150px;overflow-y:auto;margin-top:8px;"></div>
  `);
}

function calcTable() {
  const func = document.getElementById('tblFunc').value;
  const start = parseFloat(document.getElementById('tblStart').value);
  const end = parseFloat(document.getElementById('tblEnd').value);
  const step = parseFloat(document.getElementById('tblStep').value);
  if (isNaN(start)||isNaN(end)||isNaN(step)||step<=0) { return; }

  let html = '<table><tr><th>x</th><th>f(x)</th></tr>';
  let count = 0;
  for (let x = start; x <= end + 1e-10; x += step) {
    if (count++ > 50) break;
    const xr = parseFloat(x.toPrecision(10));
    const expr2 = func.replace(/x/g, '(' + xr + ')').replace(/×/g,'*').replace(/÷/g,'/');
    let val;
    try { val = new Function('"use strict"; return (' + expr2 + ')')(); } catch(e) { val = NaN; }
    html += `<tr><td>${xr}</td><td>${isNaN(val)?'ERROR':formatNum(val)}</td></tr>`;
  }
  html += '</table>';
  document.getElementById('tblResult').innerHTML = html;
}

// ============================================================
// EQN MODE
// ============================================================
function openEqnMode() {
  openModal(`
    <h3>EQUATION SOLVER</h3>
    <label>Type</label>
    <select id="eqnType" onchange="updateEqnForm()">
      <option value="quad">Quadratic: ax²+bx+c=0</option>
      <option value="cubic">Cubic: ax³+bx²+cx+d=0</option>
      <option value="lin2">2-var linear system</option>
      <option value="lin3">3-var linear system</option>
    </select>
    <div id="eqnForm"></div>
    <div class="modal-btns">
      <button class="modal-btn primary" onclick="calcEqn()">SOLVE</button>
      <button class="modal-btn secondary" onclick="closeModal()">CLOSE</button>
    </div>
    <div class="modal-result" id="eqnResult"></div>
  `);
  updateEqnForm();
}

function updateEqnForm() {
  const t = document.getElementById('eqnType').value;
  const form = document.getElementById('eqnForm');
  if (t === 'quad') {
    form.innerHTML = '<label>a</label><input id="ea" type="number" value="1"><label>b</label><input id="eb" type="number" value="-5"><label>c</label><input id="ec" type="number" value="6">';
  } else if (t === 'cubic') {
    form.innerHTML = '<label>a</label><input id="ea" type="number" value="1"><label>b</label><input id="eb" type="number" value="-6"><label>c</label><input id="ec" type="number" value="11"><label>d</label><input id="ed" type="number" value="-6">';
  } else if (t === 'lin2') {
    form.innerHTML = '<label>a₁x + b₁y = c₁</label><input id="ea1" type="number" value="2"><input id="eb1" type="number" value="3"><input id="ec1" type="number" value="8"><label>a₂x + b₂y = c₂</label><input id="ea2" type="number" value="1"><input id="eb2" type="number" value="-1"><input id="ec2" type="number" value="1">';
  } else {
    form.innerHTML = '<label>Row 1 (a,b,c,d)</label><input id="er1a" type="number" value="1"><input id="er1b" type="number" value="1"><input id="er1c" type="number" value="1"><input id="er1d" type="number" value="6"><label>Row 2</label><input id="er2a" type="number" value="2"><input id="er2b" type="number" value="-1"><input id="er2c" type="number" value="1"><input id="er2d" type="number" value="7"><label>Row 3</label><input id="er3a" type="number" value="1"><input id="er3b" type="number" value="-1"><input id="er3c" type="number" value="-2"><input id="er3d" type="number" value="-4">';
  }
}

function g(id) { return parseFloat(document.getElementById(id)?.value || 0); }

function calcEqn() {
  const t = document.getElementById('eqnType').value;
  let out = '';

  if (t === 'quad') {
    const a=g('ea'), b=g('eb'), c=g('ec');
    const disc = b*b - 4*a*c;
    if (disc > 0) {
      const x1 = (-b + Math.sqrt(disc)) / (2*a);
      const x2 = (-b - Math.sqrt(disc)) / (2*a);
      out = `x₁ = ${formatNum(x1)}\nx₂ = ${formatNum(x2)}`;
    } else if (disc === 0) {
      out = `x = ${formatNum(-b/(2*a))} (double root)`;
    } else {
      const re = -b/(2*a), im = Math.sqrt(-disc)/(2*a);
      out = `x₁ = ${formatNum(re)} + ${formatNum(im)}i\nx₂ = ${formatNum(re)} - ${formatNum(im)}i`;
    }
  } else if (t === 'cubic') {
    // Numerical root finding via Newton's method
    const a=g('ea'),b=g('eb'),c=g('ec'),d=g('ed');
    const roots = solveCubic(a,b,c,d);
    out = roots.map((r,i) => `x${i+1} = ${formatNum(r)}`).join('\n');
  } else if (t === 'lin2') {
    const a1=g('ea1'),b1=g('eb1'),c1=g('ec1');
    const a2=g('ea2'),b2=g('eb2'),c2=g('ec2');
    const det = a1*b2 - a2*b1;
    if (Math.abs(det) < 1e-12) { out = 'No unique solution'; }
    else {
      out = `x = ${formatNum((c1*b2-c2*b1)/det)}\ny = ${formatNum((a1*c2-a2*c1)/det)}`;
    }
  } else {
    // 3-var Gaussian elimination
    let m = [
      [g('er1a'),g('er1b'),g('er1c'),g('er1d')],
      [g('er2a'),g('er2b'),g('er2c'),g('er2d')],
      [g('er3a'),g('er3b'),g('er3c'),g('er3d')]
    ];
    const sol = gaussianElim(m);
    if (!sol) { out = 'No unique solution'; }
    else out = `x = ${formatNum(sol[0])}\ny = ${formatNum(sol[1])}\nz = ${formatNum(sol[2])}`;
  }
  document.getElementById('eqnResult').textContent = out;
}

function solveCubic(a, b, c, d) {
  const roots = [];
  let x = 0;
  for (let start = -100; start <= 100; start += 1) {
    let xn = start;
    for (let i = 0; i < 100; i++) {
      const f = a*xn**3 + b*xn**2 + c*xn + d;
      const fp = 3*a*xn**2 + 2*b*xn + c;
      if (Math.abs(fp) < 1e-14) break;
      const xn1 = xn - f/fp;
      if (Math.abs(xn1 - xn) < 1e-10) { xn = xn1; break; }
      xn = xn1;
    }
    const fv = a*xn**3 + b*xn**2 + c*xn + d;
    if (Math.abs(fv) < 1e-8) {
      const rounded = Math.round(xn * 1e8) / 1e8;
      if (!roots.some(r => Math.abs(r - rounded) < 1e-6)) roots.push(rounded);
    }
    if (roots.length === 3) break;
  }
  return roots;
}

function gaussianElim(m) {
  const n = 3;
  for (let i = 0; i < n; i++) {
    let maxRow = i;
    for (let k = i+1; k < n; k++) if (Math.abs(m[k][i]) > Math.abs(m[maxRow][i])) maxRow = k;
    [m[i], m[maxRow]] = [m[maxRow], m[i]];
    if (Math.abs(m[i][i]) < 1e-12) return null;
    for (let k = i+1; k < n; k++) {
      const f = m[k][i] / m[i][i];
      for (let j = i; j <= n; j++) m[k][j] -= f * m[i][j];
    }
  }
  const x = new Array(n);
  for (let i = n-1; i >= 0; i--) {
    x[i] = m[i][n] / m[i][i];
    for (let k = i-1; k >= 0; k--) m[k][n] -= m[k][i] * x[i];
  }
  return x;
}

// ============================================================
// MATRIX MODE
// ============================================================
function openMatrixMode() {
  openModal(`
    <h3>MATRIX CALCULATOR</h3>
    <label>Matrix size</label>
    <select id="matSize">
      <option value="2">2×2</option>
      <option value="3" selected>3×3</option>
    </select>
    <div style="margin-bottom:6px">
      <span style="font-size:0.65rem;color:#8899aa">Matrix A</span>
      <div id="matAGrid" class="matrix-grid" style="grid-template-columns:repeat(3,1fr)"></div>
      <span style="font-size:0.65rem;color:#8899aa">Matrix B</span>
      <div id="matBGrid" class="matrix-grid" style="grid-template-columns:repeat(3,1fr)"></div>
    </div>
    <label>Operation</label>
    <select id="matOp">
      <option value="add">A + B</option>
      <option value="sub">A - B</option>
      <option value="mul">A × B</option>
      <option value="invA">A⁻¹ (inverse A)</option>
      <option value="detA">det(A)</option>
      <option value="trA">Aᵀ (transpose A)</option>
    </select>
    <div class="modal-btns">
      <button class="modal-btn primary" onclick="calcMatrix()">CALCULATE</button>
      <button class="modal-btn secondary" onclick="closeModal()">CLOSE</button>
    </div>
    <div class="modal-result" id="matResult"></div>
  `);
  buildMatrixGrids(3);
  document.getElementById('matSize').addEventListener('change', function() {
    buildMatrixGrids(parseInt(this.value));
  });
}

function buildMatrixGrids(n) {
  const defA = n===2 ? [1,2,3,4] : [1,2,3,4,5,6,7,8,9];
  const defB = n===2 ? [5,6,7,8] : [9,8,7,6,5,4,3,2,1];
  ['A','B'].forEach((m, mi) => {
    const grid = document.getElementById('mat'+m+'Grid');
    grid.style.gridTemplateColumns = `repeat(${n},1fr)`;
    grid.innerHTML = '';
    for (let i = 0; i < n*n; i++) {
      const inp = document.createElement('input');
      inp.type = 'number'; inp.className = 'matrix-cell';
      inp.id = `mat${m}_${i}`;
      inp.value = (mi===0 ? defA : defB)[i] || 0;
      grid.appendChild(inp);
    }
  });
}

function readMatrix(name, n) {
  const m = [];
  for (let i = 0; i < n; i++) {
    m[i] = [];
    for (let j = 0; j < n; j++) {
      m[i][j] = parseFloat(document.getElementById(`mat${name}_${i*n+j}`)?.value || 0);
    }
  }
  return m;
}

function calcMatrix() {
  const n = parseInt(document.getElementById('matSize').value);
  const op = document.getElementById('matOp').value;
  const A = readMatrix('A', n);
  const B = readMatrix('B', n);
  let out = '';

  if (op === 'add' || op === 'sub') {
    const R = A.map((row,i) => row.map((v,j) => op==='add' ? v+B[i][j] : v-B[i][j]));
    out = formatMatrix(R);
  } else if (op === 'mul') {
    const R = Array.from({length:n}, (_,i) => Array.from({length:n}, (_,j) =>
      A[i].reduce((s,_,k) => s + A[i][k]*B[k][j], 0)
    ));
    out = formatMatrix(R);
  } else if (op === 'detA') {
    out = 'det(A) = ' + formatNum(det(A, n));
  } else if (op === 'trA') {
    out = formatMatrix(A[0].map((_,i) => A.map(r => r[i])));
  } else if (op === 'invA') {
    const inv = invertMatrix(A, n);
    out = inv ? formatMatrix(inv) : 'Matrix is singular (no inverse)';
  }
  document.getElementById('matResult').textContent = out;
}

function det(m, n) {
  if (n === 1) return m[0][0];
  if (n === 2) return m[0][0]*m[1][1] - m[0][1]*m[1][0];
  let d = 0;
  for (let j = 0; j < n; j++) {
    const sub = m.slice(1).map(r => r.filter((_,k) => k!==j));
    d += (j%2===0?1:-1) * m[0][j] * det(sub, n-1);
  }
  return d;
}

function invertMatrix(m, n) {
  const aug = m.map((r,i) => [...r, ...Array.from({length:n},(_,j) => i===j?1:0)]);
  for (let i = 0; i < n; i++) {
    let maxR = i;
    for (let k=i+1;k<n;k++) if (Math.abs(aug[k][i])>Math.abs(aug[maxR][i])) maxR=k;
    [aug[i],aug[maxR]]=[aug[maxR],aug[i]];
    if (Math.abs(aug[i][i])<1e-12) return null;
    const piv = aug[i][i];
    for (let j=0;j<2*n;j++) aug[i][j]/=piv;
    for (let k=0;k<n;k++) {
      if (k===i) continue;
      const f = aug[k][i];
      for (let j=0;j<2*n;j++) aug[k][j]-=f*aug[i][j];
    }
  }
  return aug.map(r => r.slice(n));
}

function formatMatrix(m) {
  return m.map(r => r.map(v => String(formatNum(v)).padStart(8)).join('')).join('\n');
}

// ============================================================
// VECTOR MODE
// ============================================================
function openVectorMode() {
  openModal(`
    <h3>VECTOR CALCULATOR</h3>
    <label>Vector A (x,y,z)</label>
    <div style="display:flex;gap:4px">
      <input type="number" id="vax" value="1" style="width:33%">
      <input type="number" id="vay" value="2" style="width:33%">
      <input type="number" id="vaz" value="3" style="width:33%">
    </div>
    <label>Vector B (x,y,z)</label>
    <div style="display:flex;gap:4px">
      <input type="number" id="vbx" value="4" style="width:33%">
      <input type="number" id="vby" value="5" style="width:33%">
      <input type="number" id="vbz" value="6" style="width:33%">
    </div>
    <label>Operation</label>
    <select id="vecOp">
      <option value="dot">Dot Product A·B</option>
      <option value="cross">Cross Product A×B</option>
      <option value="magA">|A| Magnitude</option>
      <option value="unitA">Unit Vector â</option>
      <option value="angle">Angle between A and B</option>
    </select>
    <div class="modal-btns">
      <button class="modal-btn primary" onclick="calcVector()">CALCULATE</button>
      <button class="modal-btn secondary" onclick="closeModal()">CLOSE</button>
    </div>
    <div class="modal-result" id="vecResult"></div>
  `);
}

function calcVector() {
  const ax=g('vax'),ay=g('vay'),az=g('vaz');
  const bx=g('vbx'),by=g('vby'),bz=g('vbz');
  const op = document.getElementById('vecOp').value;
  let out = '';

  const magA = Math.sqrt(ax**2+ay**2+az**2);
  const magB = Math.sqrt(bx**2+by**2+bz**2);

  if (op === 'dot') {
    out = `A·B = ${formatNum(ax*bx+ay*by+az*bz)}`;
  } else if (op === 'cross') {
    const cx=ay*bz-az*by, cy=az*bx-ax*bz, cz=ax*by-ay*bx;
    out = `A×B = (${formatNum(cx)}, ${formatNum(cy)}, ${formatNum(cz)})\n|A×B| = ${formatNum(Math.sqrt(cx**2+cy**2+cz**2))}`;
  } else if (op === 'magA') {
    out = `|A| = ${formatNum(magA)}`;
  } else if (op === 'unitA') {
    if (magA < 1e-14) { out = 'Zero vector'; }
    else out = `â = (${formatNum(ax/magA)}, ${formatNum(ay/magA)}, ${formatNum(az/magA)})`;
  } else if (op === 'angle') {
    if (magA < 1e-14 || magB < 1e-14) { out = 'Zero vector'; }
    else {
      const cos = (ax*bx+ay*by+az*bz)/(magA*magB);
      const angle = Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
      out = `θ = ${formatNum(angle)}°\n(${formatNum(angle * Math.PI / 180)} rad)`;
    }
  }
  document.getElementById('vecResult').textContent = out;
}

// ============================================================
// THEME TOGGLE
// ============================================================
document.getElementById('themeBtn').addEventListener('click', function() {
  document.body.classList.toggle('light');
  this.textContent = document.body.classList.contains('light') ? '🌙 DARK' : '☀ LIGHT';
});

// ============================================================
// INIT (Issue #10 fix — guaranteed DOM-ready call)
// ============================================================
function initCalculator() {
  updateDisplay();
  setResult('0');
}

// Run init after DOM is fully loaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCalculator);
} else {
  initCalculator();
}