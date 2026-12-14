/* ExactSpacing Shared Precision Math, Units & Export Engine */
window.ES = (function () {
  let unit = localStorage.getItem('es_unit') || 'imperial'; // 'imperial' | 'metric'
  const listeners = [];

  function gcd(a, b) { return b === 0 ? a : gcd(b, a % b); }

  function toFraction(inches, denom = 16) {
    if (!isFinite(inches)) return '0"';
    const neg = inches < 0 ? '-' : '';
    const abs = Math.abs(inches);
    let whole = Math.floor(abs);
    let num = Math.round((abs - whole) * denom);
    if (num === denom) { whole += 1; num = 0; }
    if (num === 0) return `${whole === 0 ? '' : neg}${whole}"`;
    const g = gcd(num, denom);
    const frac = `${num / g}/${denom / g}`;
    return whole === 0 ? `${neg}${frac}"` : `${neg}${whole} ${frac}"`;
  }

  function toFeetInches(inches) {
    if (!isFinite(inches)) return '0"';
    // Round to the displayed 1/16" first, so 23.99" is 2' 0", never 1' 12".
    const rounded = Math.round(Math.abs(inches) * 16) / 16;
    const sign = inches < 0 && rounded > 0 ? '-' : '';
    const ft = Math.floor(rounded / 12);
    const rem = rounded - ft * 12;
    if (ft === 0) return toFraction(sign ? -rounded : rounded);
    return `${sign}${ft}' ${toFraction(rem)}`;
  }

  // Controlling dimension for spacer jigs and other repeating cuts: the
  // decimal (3 places) comes first and the 1/16" fraction is marked
  // approximate, because a rounded fraction repeated over many gaps drifts.
  function fmtPrecise(inches) {
    if (!isFinite(inches)) return '0"';
    if (unit === 'metric') return `${(inches * 25.4).toFixed(1)} mm`;
    return `${inches.toFixed(3)}" (\u2248${toFraction(inches)})`;
  }

  function fmtLen(inches, showFeet = false) {
    if (unit === 'metric') {
      const cm = inches * 2.54;
      if (cm >= 100) return `${(cm / 100).toFixed(2)} m`;
      return `${cm.toFixed(1)} cm`;
    }
    return showFeet && Math.abs(inches) >= 24 ? `${toFraction(inches)} (${toFeetInches(inches)})` : toFraction(inches);
  }

  function fmtShort(inches) {
    if (unit === 'metric') {
      const cm = inches * 2.54;
      return cm < 10 ? `${(inches * 25.4).toFixed(0)} mm` : `${cm.toFixed(1)} cm`;
    }
    return toFraction(inches);
  }

  function fmtArea(sqIn) {
    if (unit === 'metric') return `${((sqIn * 6.4516) / 10000).toFixed(2)} m²`;
    return `${(sqIn / 144).toFixed(1)} sq ft`;
  }

  function getUnit() { return unit; }

  function setUnit(next) {
    if (next !== 'imperial' && next !== 'metric') return;
    unit = next;
    localStorage.setItem('es_unit', unit);
    document.querySelectorAll('.unit-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.unit === unit);
    });
    listeners.forEach(fn => { try { fn(unit); } catch (e) { console.error(e); } });
  }

  function onUnitChange(fn) { listeners.push(fn); }

  function downloadSVG(svgId, filename) {
    const svg = document.getElementById(svgId);
    if (!svg) return;
    const clone = svg.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const blob = new Blob([clone.outerHTML], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'exactspacing-blueprint.svg';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function copyText(text, btnEl) {
    if (!navigator.clipboard) {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    } else {
      navigator.clipboard.writeText(text);
    }
    if (btnEl) {
      const orig = btnEl.textContent;
      btnEl.textContent = 'Copied!';
      setTimeout(() => { btnEl.textContent = orig; }, 1600);
    }
  }

  function drawRuler(ox, oy, drawW, totalInches, textColor = '#F4EFE6') {
    let out = `<g class="es-ruler">`;
    out += `<rect x="${ox}" y="${oy - 22}" width="${drawW}" height="18" rx="3" fill="#D9822B" opacity="0.92"/>`;
    const step = totalInches <= 48 ? 6 : totalInches <= 120 ? 12 : totalInches <= 240 ? 24 : 48;
    for (let v = 0; v <= totalInches + 0.001; v += step) {
      const x = ox + (v / totalInches) * drawW;
      out += `<line x1="${x.toFixed(1)}" y1="${oy - 22}" x2="${x.toFixed(1)}" y2="${oy - 12}" stroke="#1E1C1A" stroke-width="1.3"/>`;
      if (x < ox + drawW - 18 || v === 0) {
        const lbl = unit === 'metric' ? `${Math.round(v * 2.54)}cm` : `${Math.round(v)}"`;
        out += `<text x="${(x + 3).toFixed(1)}" y="${oy - 8}" font-family="JetBrains Mono,monospace" font-size="9.5" font-weight="700" fill="#1E1C1A">${lbl}</text>`;
      }
    }
    out += `<text x="${(ox + drawW / 2).toFixed(1)}" y="${oy - 28}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="11" font-weight="700" fill="${textColor}">TOTAL WIDTH: ${fmtLen(totalInches)}</text>`;
    out += `</g>`;
    return out;
  }

  function initChrome() {
    document.querySelectorAll('.unit-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.unit === unit);
      btn.addEventListener('click', () => setUnit(btn.dataset.unit));
    });
    const toggle = document.getElementById('menuToggle');
    const nav = document.getElementById('mainNav');
    if (toggle && nav) {
      toggle.addEventListener('click', () => {
        const open = nav.classList.toggle('open');
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }
    // Finish swatches
    document.querySelectorAll('.swatch-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const stage = document.getElementById('blueprintStage');
        if (!stage) return;
        document.querySelectorAll('.swatch-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        stage.className = 'blueprint-stage ' + (btn.dataset.theme || '');
      });
    });
  }

  document.addEventListener('DOMContentLoaded', initChrome);

  return { toFraction, toFeetInches, fmtPrecise, fmtLen, fmtShort, fmtArea, getUnit, setUnit, onUnitChange, downloadSVG, copyText, drawRuler };
})();
