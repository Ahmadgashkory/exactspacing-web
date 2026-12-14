/* ExactSpacing — 11 Interactive Visual SVG Blueprint Engines */
(function () {
  const $ = id => document.getElementById(id);
  // Legitimate 0 stays 0; only a missing, empty or non-numeric field falls back.
  const val = (id, fb = 0) => {
    const el = $(id);
    if (!el || String(el.value).trim() === '') return fb;
    const n = Number(el.value);
    return isFinite(n) ? n : fb;
  };

  /*
   * Shared input validation (reuse this in every calculator):
   *   const check = validateInputs([
   *     { id: 'tlTileW', label: 'Tile width' },            // HTML min/max used
   *     { id: 'tlGrout', label: 'Grout joint', positive: true },
   *     { id: 'swWaste', label: 'Waste buffer' }           // 0 is accepted
   *   ]);
   *   if (!check.ok) { showInputErrors(check.errors, { alertId: 'tlAlert',
   *     kpiIds: ['kpiSideCut', 'kpiTiles'] }); lastText = ''; return; }
   *   const tw = check.values.tlTileW;
   * Spec: { id, label?, min?, max?, positive? }. An explicit min/max in the
   * spec wins; otherwise the element's HTML min/max attributes are used when
   * present. Returns { ok, values: {id: number}, errors: [{id,label,message}] }.
   * Empty, non-numeric, negative-where-not-allowed and out-of-range typed
   * values are errors -- never a silent default or a clamped layout.
   */
  function validateInputs(specs) {
    const values = {}, errors = [];
    specs.forEach(spec => {
      const el = $(spec.id), label = spec.label || spec.id;
      const raw = el ? String(el.value).trim() : '';
      const fail = message => {
        errors.push({ id: spec.id, label, message });
        if (el && el.setAttribute) el.setAttribute('aria-invalid', 'true');
      };
      if (raw === '') { fail(`${label} is empty -- enter a value.`); return; }
      const n = Number(raw);
      if (!isFinite(n)) { fail(`${label} must be a number.`); return; }
      const attr = name => {
        if (!el) return undefined;
        const v = el[name] !== undefined && el[name] !== '' ? el[name]
          : (el.getAttribute ? el.getAttribute(name) : undefined);
        return v === undefined || v === null || v === '' ? undefined : Number(v);
      };
      const min = spec.min !== undefined ? spec.min : attr('min');
      const max = spec.max !== undefined ? spec.max : attr('max');
      if (spec.positive && n <= 0) { fail(`${label} must be greater than 0.`); return; }
      if (min !== undefined && isFinite(min) && n < min) { fail(`${label} must be at least ${min} (you entered ${n}).`); return; }
      if (max !== undefined && isFinite(max) && n > max) { fail(`${label} must be no more than ${max} (you entered ${n}).`); return; }
      if (el && el.setAttribute) el.setAttribute('aria-invalid', 'false');
      values[spec.id] = n;
    });
    return { ok: errors.length === 0, values, errors };
  }

  // Show validation errors and clear every result surface, so no stale or
  // plausible-looking layout survives. opts: { alertId?, kpiIds? }. Pass
  // alertId only when that page really has an alert box; without one the
  // message goes in the tape-marks strip. Callers clear their copy text.
  function showInputErrors(errors, opts = {}) {
    const message = `<div><strong>Check your inputs:</strong> ${errors.map(e => e.message).join(' ')}</div>`;
    (opts.kpiIds || []).forEach(id => setKPI(id, '\u2014', ''));
    if ($('blueprintSvg')) $('blueprintSvg').innerHTML = '';
    if ($('cutListBody')) $('cutListBody').innerHTML = '';
    const alertEl = opts.alertId ? $(opts.alertId) : null;
    if (alertEl) {
      alertEl.className = 'alert-box alert-danger';
      alertEl.innerHTML = message;
      if ($('tapeMarks')) $('tapeMarks').innerHTML = '';
    } else if ($('tapeMarks')) {
      $('tapeMarks').innerHTML = message;
    }
    return false;
  }
  const chk = id => { const el = $(id); return el ? !!el.checked : false; };

  function setKPI(id, main, note) {
    const el = $(id);
    if (!el) return;
    el.textContent = main;
    const card = el.closest('.kpi-card');
    if (card) { card.classList.remove('kpi-pop'); void card.offsetWidth; card.classList.add('kpi-pop'); }
    const n = $(id + '_note');
    if (n && note !== undefined) n.textContent = note;
  }

  function renderCutRows(tbodyId, rows) {
    const tb = $(tbodyId);
    if (!tb) return;
    tb.innerHTML = rows.map(r => `<tr><td><strong>${r[0]}</strong></td><td class="mono">${r[1]}</td><td class="mono">${r[2]}</td><td>${r[3]}</td></tr>`).join('');
  }

  function bindInputs(ids, fn) {
    ids.forEach(id => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('input', fn);
      el.addEventListener('change', fn);
    });
    ES.onUnitChange(fn);
  }

  function bindExports(svgId, filename, getCopyText) {
    const pBtn = $('btnPrint');
    const sBtn = $('btnDownloadSvg');
    const cBtn = $('btnCopyMarks');
    if (pBtn) pBtn.onclick = () => window.print();
    if (sBtn) sBtn.onclick = () => ES.downloadSVG(svgId, filename);
    if (cBtn) cBtn.onclick = () => ES.copyText(getCopyText(), cBtn);
  }

  // ===== Release1-B local helpers (board-batten/frame/gallery/wainscoting/TV-curtain only; separable) =====
  const B_KERF = 0.125;
  function bInputErrors(specs) { // [[id,label,allowZero]] raw check so empty/NaN/negative are not silently defaulted
    const errs = [];
    specs.forEach(([id, label, allowZero]) => { const el = $(id); if (!el) return; const n = parseFloat(el.value);
      if (String(el.value).trim() === '' || !Number.isFinite(n)) errs.push(`${label} needs a number`);
      else if (allowZero ? n < 0 : n <= 0) errs.push(`${label} must be ${allowZero ? '0 or more' : 'more than 0'}`);
      else if (el.min !== undefined && el.min !== '' && n < Number(el.min)) errs.push(`${label} must be at least ${el.min} (you entered ${n})`);
      else if (el.max !== undefined && el.max !== '' && n > Number(el.max)) errs.push(`${label} must be no more than ${el.max} (you entered ${n})`); });
    return errs;
  }
  function bAlert(id, html, kind) {
    let el = $(id);
    if (!el && document.createElement) { el = document.createElement('div'); el.id = id;
      const stage = $('blueprintStage');
      if (stage && stage.parentNode) stage.parentNode.insertBefore(el, stage); else if (document.body) document.body.appendChild(el); }
    if (!el) return null;
    if (!html) { el.style.display = 'none'; el.innerHTML = ''; return el; }
    el.className = 'alert-box ' + (kind || 'alert-danger'); el.style.display = 'flex';
    if (el.setAttribute) el.setAttribute('role', 'alert');
    el.innerHTML = `<div>${html}</div>`; return el;
  }
  function bRefuse(alertId, msg, kpis) { // no layout, tape marks or cut list for impossible geometry
    bAlert(alertId, `<strong>Not possible as entered:</strong> ${msg}`, 'alert-danger');
    kpis.forEach(id => setKPI(id, '—', 'Fix the measurements above'));
    if ($('blueprintSvg')) $('blueprintSvg').innerHTML = '';
    if ($('tapeMarks')) $('tapeMarks').innerHTML = '';
    if ($('cutListBody')) $('cutListBody').innerHTML = '';
    return '';
  }
  function bPack(pieces, stock) { // first-fit-decreasing piece packing incl. kerf; oversize never counted as fitting
    const bins = [], oversize = [];
    [...pieces].filter(x => x > 0).sort((a, b) => b - a).forEach(pc => {
      if (pc > stock + 1e-9) { oversize.push(pc); return; }
      const bin = bins.find(used => used + (used ? B_KERF : 0) + pc <= stock + 1e-9);
      if (bin === undefined) bins.push(pc); else bins[bins.indexOf(bin)] = bin + B_KERF + pc;
    });
    return { boards: bins.length, oversize, stock };
  }
  function bStockFor(pieces) { const m = Math.max(0, ...pieces); return [96, 120, 144, 192].find(x => m <= x) || null; }
  function bSpliceSegs(len, stock) { const n = Math.max(1, Math.ceil(len / stock)); return Array(n).fill(len / n); }
  function bNominal(w) { const m = { '1.5': '1×2', '2.5': '1×3', '3.5': '1×4', '5.5': '1×6', '7.25': '1×8' }; return m[String(w)] ? `${m[String(w)]} nominal (${ES.fmtShort(w)} actual)` : `${ES.fmtShort(w)} actual width`; }
  // ===== end Release1-B helpers =====

  // =========================================================================
  // 1. BOARD & BATTEN WALL SPACING & BLUEPRINT CALCULATOR (Homepage)
  // =========================================================================
  function initBoardBatten() {
    let obstacles = [
      { id: 1, type: 'outlet', label: 'Outlet #1', left: 53, bottom: 14, width: 3.5, height: 4.5 }
    ];
    let nextId = 2;
    let lastMarksText = '';

    function renderObsList() {
      const list = $('obsList');
      if (!list) return;
      if (!obstacles.length) {
        list.innerHTML = `<div style="font-size:0.83rem;color:var(--ink-soft);padding:6px 0;">No windows, doors, or outlets added. Click a button above to test obstacle clearances.</div>`;
        return;
      }
      list.innerHTML = obstacles.map(o => `
        <div class="obs-item">
          <div class="obs-head">
            <span>${o.type === 'window' ? 'Window' : o.type === 'door' ? 'Door' : 'Outlet'}: ${o.label}</span>
            <button type="button" class="btn btn-outline btn-sm" data-del="${o.id}">Remove</button>
          </div>
          <div class="obs-inputs">
            <div><label>Left Edge (in)</label><input type="number" step="0.5" min="0" value="${o.left}" data-id="${o.id}" data-k="left"></div>
            <div><label>Width (in)</label><input type="number" step="0.5" min="1" value="${o.width}" data-id="${o.id}" data-k="width"></div>
            <div><label>Bottom From Floor (in)</label><input type="number" step="0.5" min="0" value="${o.bottom}" data-id="${o.id}" data-k="bottom"></div>
            <div><label>Height (in)</label><input type="number" step="0.5" min="1" value="${o.height}" data-id="${o.id}" data-k="height"></div>
          </div>
        </div>`).join('');
      list.querySelectorAll('[data-del]').forEach(btn => {
        btn.onclick = () => { obstacles = obstacles.filter(x => x.id !== +btn.dataset.del); renderObsList(); calc(); };
      });
      list.querySelectorAll('input[data-id]').forEach(inp => {
        inp.oninput = () => {
          const item = obstacles.find(x => x.id === +inp.dataset.id);
          if (item) { item[inp.dataset.k] = Math.max(0, parseFloat(inp.value) || 0); calc(); }
        };
      });
    }

    function addObs(type) {
      const w = val('bbWidth', 144);
      if (type === 'window') obstacles.push({ id: nextId++, type, label: `Window #${nextId - 1}`, left: Math.round(w * 0.35), bottom: 36, width: 36, height: 48 });
      if (type === 'door') obstacles.push({ id: nextId++, type, label: `Door #${nextId - 1}`, left: Math.round(w * 0.15), bottom: 0, width: 32, height: 80 });
      if (type === 'outlet') obstacles.push({ id: nextId++, type, label: `Outlet #${nextId - 1}`, left: Math.round(w * 0.6), bottom: 14, width: 3.5, height: 4.5 });
      renderObsList();
      calc();
    }

    if ($('btnAddWindow')) $('btnAddWindow').onclick = () => addObs('window');
    if ($('btnAddDoor')) $('btnAddDoor').onclick = () => addObs('door');
    if ($('btnAddOutlet')) $('btnAddOutlet').onclick = () => addObs('outlet');

    function computeLayout(W, bw, count, includeEdges) {
      const numGaps = includeEdges ? Math.max(1, count - 1) : count + 1;
      const clearGap = (W - count * bw) / numGaps;
      const centers = [];
      for (let i = 0; i < count; i++) {
        const leftEdge = includeEdges ? i * (bw + clearGap) : clearGap + i * (bw + clearGap);
        centers.push({ idx: i + 1, left: leftEdge, right: leftEdge + bw, center: leftEdge + bw / 2 });
      }
      return { clearGap, oc: clearGap + bw, centers, numGaps };
    }

    function countOutletConflicts(centers, y0, y1) {
      const outlets = obstacles.filter(o => o.type === 'outlet');
      let hits = [];
      centers.forEach(b => {
        outlets.forEach(o => {
          // x AND y must overlap the batten run (y0..y1); an outlet above/below the trim is not a conflict
          if (b.right > o.left - 0.25 && b.left < o.left + o.width + 0.25 && o.bottom + o.height > y0 && o.bottom < y1) hits.push({ batten: b.idx, outlet: o.label });
        });
      });
      return hits;
    }
    function railSegments(y0, y1, W) { // horizontal run split/stopped at doors/windows it would cross
      let segs = [[0, W]];
      obstacles.filter(o => (o.type === 'door' || o.type === 'window') && o.bottom + o.height > y0 && o.bottom < y1).forEach(o => {
        const a = Math.max(0, o.left), b = Math.min(W, o.left + o.width), next = [];
        segs.forEach(([s, e]) => { if (b <= s || a >= e) next.push([s, e]); else { if (a > s) next.push([s, a]); if (b < e) next.push([b, e]); } });
        segs = next;
      });
      return segs.map(([s, e]) => e - s).filter(x => x > 0);
    }

    function calc() {
      const errs = bInputErrors([['bbWidth','Wall width'],['bbHeight','Wall height'],['bbBattenW','Batten width'],['bbCount','Batten count'],['bbBaseH','Base height',1],['bbTopH','Top rail height',1],['bbTrimH','Trim height']]);
      const W = val('bbWidth', 144), H = val('bbHeight', 96), bw = val('bbBattenW', 2.5);
      const count = Math.round(val('bbCount', 9));
      const baseH = val('bbBaseH', 5.5), topH = val('bbTopH', 3.5), trimH = val('bbTrimH', 96);
      const bbKpis = ['kpiGap','kpiOC','kpiLen','kpiBoards'];
      if (errs.length) { lastMarksText = bRefuse('bbAlert', errs.join('; ') + '.', bbKpis); return; }
      if (count < 2) { lastMarksText = bRefuse('bbAlert', 'at least 2 battens are needed.', bbKpis); return; }
      if (trimH > H) { lastMarksText = bRefuse('bbAlert', `trim height ${ES.fmtShort(trimH)} is above the ${ES.fmtShort(H)} wall.`, bbKpis); return; }
      if (trimH - baseH - topH <= 0) { lastMarksText = bRefuse('bbAlert', 'base plus top rail leave no room for vertical battens. Lower a rail or raise the trim height.', bbKpis); return; }
      const includeEdges = chk('bbEdges');

      if ($('bbWidthOut')) $('bbWidthOut').textContent = ES.fmtLen(W, true);
      if ($('bbHeightOut')) $('bbHeightOut').textContent = ES.fmtLen(H, true);
      if ($('bbCountOut')) $('bbCountOut').textContent = `${count} battens`;

      const lay = computeLayout(W, bw, count, includeEdges);
      if (lay.clearGap <= 0) { lastMarksText = bRefuse('bbAlert', `${count} battens at ${ES.fmtShort(bw)} wide need ${ES.fmtShort(count * bw)} of wood on a ${ES.fmtShort(W)} wall, leaving no clear gap. Reduce the batten count or use narrower battens.`, bbKpis); return; }
      const battenRunH = trimH - baseH - topH;
      const conflicts = countOutletConflicts(lay.centers, baseH, trimH - topH);

      // Suggest conflict-free count
      const alertEl = $('bbAlert');
      if (conflicts.length > 0) {
        let best = null;
        for (let delta = 1; delta <= 6; delta++) {
          for (const cand of [count + delta, count - delta]) {
            const cEl = $('bbCount'); const cMin = cEl && cEl.min !== '' && Number.isFinite(parseFloat(cEl.min)) ? parseFloat(cEl.min) : 3; const cMax = cEl && cEl.max !== '' && Number.isFinite(parseFloat(cEl.max)) ? parseFloat(cEl.max) : 24;
            if (cand < cMin || cand > cMax) continue; // never suggest outside the slider
            const test = computeLayout(W, bw, cand, includeEdges);
            if (test.clearGap >= 4 && countOutletConflicts(test.centers, baseH, trimH - topH).length === 0) { best = cand; break; }
          }
          if (best) break;
        }
        alertEl.className = 'alert-box alert-warn';
        alertEl.style.display = 'flex';
        alertEl.innerHTML = `<div><strong>Workshop Conflict Detected:</strong> Batten #${conflicts[0].batten} overlaps ${conflicts[0].outlet}. ${best ? `Switch to <strong>${best} battens</strong> to clear it automatically.` : 'Adjust batten count or shift wall start.'}</div>${best ? `<button type="button" class="btn btn-accent btn-sm" id="btnAutoFix">Auto-Suggest (${best})</button>` : ''}`;
        if ($('btnAutoFix')) $('btnAutoFix').onclick = () => { $('bbCount').value = best; calc(); };
      } else if (lay.clearGap < 2) {
        alertEl.className = 'alert-box alert-danger';
        alertEl.style.display = 'flex';
        alertEl.innerHTML = `<div><strong>Tight Spacing Warning:</strong> Clear gap is under 2". Reduce batten count or use narrower battens.</div>`;
      } else {
        alertEl.className = 'alert-box alert-ok';
        alertEl.style.display = 'flex';
        alertEl.innerHTML = `<div><strong>Blueprint Clear:</strong> All ${count} vertical battens clear every electrical outlet with equal ${ES.fmtShort(lay.clearGap)} reveals.</div>`;
      }

      // Compute trimmed pieces around windows/doors
      let totalVertIn = 0;
      let fullPieces = 0, trimmedPieces = [];
      lay.centers.forEach(b => {
        let segs = [{ y0: baseH, y1: trimH - topH }];
        obstacles.filter(o => o.type === 'window' || o.type === 'door').forEach(o => {
          if (b.right > o.left && b.left < o.left + o.width) {
            const nextSegs = [];
            segs.forEach(s => {
              const o0 = o.bottom, o1 = o.bottom + o.height;
              if (o1 <= s.y0 || o0 >= s.y1) nextSegs.push(s);
              else {
                if (o0 > s.y0 + 1) nextSegs.push({ y0: s.y0, y1: Math.min(s.y1, o0) });
                if (o1 < s.y1 - 1) nextSegs.push({ y0: Math.max(s.y0, o1), y1: s.y1 });
              }
            });
            segs = nextSegs;
          }
        });
        b.segs = segs;
        if (segs.length === 1 && Math.abs((segs[0].y1 - segs[0].y0) - battenRunH) < 0.1) fullPieces++;
        else segs.forEach(s => trimmedPieces.push(s.y1 - s.y0));
        segs.forEach(s => totalVertIn += (s.y1 - s.y0));
      });

      // Stock packed by profile/width with kerf. Battens are never spliced silently:
      // the shortest standard stock that fits the longest piece is named. Long
      // horizontal rails are split into disclosed splice segments.
      const topSegs = topH > 0 ? railSegments(trimH - topH, trimH, W) : [];
      const baseSegs = baseH > 0 ? railSegments(0, baseH, W) : [];
      const vertPieces = []; lay.centers.forEach(b => b.segs.forEach(s => vertPieces.push(s.y1 - s.y0)));
      const battenStock = bStockFor(vertPieces);
      if (!battenStock) { lastMarksText = bRefuse('bbAlert', `a ${ES.fmtShort(Math.max(...vertPieces))} batten is longer than 16-ft stock; it would need a splice or custom lumber, so no stock count is given.`, bbKpis); return; }
      const battenPack = bPack(vertPieces, battenStock);
      const railPack = segs => bPack(segs.flatMap(x => bSpliceSegs(x, 96)), 96);
      const topPack = railPack(topSegs), basePack = railPack(baseSegs);
      const totalBoards = battenPack.boards + topPack.boards + basePack.boards;

      setKPI('kpiGap', ES.fmtShort(lay.clearGap), 'Edge-to-edge clear reveal');
      setKPI('kpiOC', ES.fmtShort(lay.oc), 'Center-to-center spacing');
      setKPI('kpiLen', ES.fmtShort(battenRunH), `${fullPieces} full + ${trimmedPieces.length} trimmed`);
      setKPI('kpiBoards', `${totalBoards} boards`, `Packed by width incl. kerf — see cut list (add a spare for defects)`);

      // Render SVG Blueprint
      const vbW = 760, vbH = 440, padX = 52, padTop = 58, padBot = 36;
      const scale = Math.min((vbW - padX * 2) / W, (vbH - padTop - padBot) / H);
      const drawW = W * scale, drawH = H * scale;
      const ox = (vbW - drawW) / 2, oy = padTop + (vbH - padTop - padBot - drawH) / 2;
      const yFromFloor = inches => oy + drawH - inches * scale;

      let svg = `<rect x="0" y="0" width="${vbW}" height="${vbH}" fill="transparent"/>`;
      svg += ES.drawRuler(ox, oy, drawW, W, '#FCFBF8');
      // Wall outline + subtle grid
      svg += `<rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}" fill="rgba(255,255,255,0.06)" stroke="#FCFBF8" stroke-width="2"/>`;
      // Baseboard & top rail
      if (baseH > 0) svg += `<rect x="${ox}" y="${yFromFloor(baseH)}" width="${drawW}" height="${baseH * scale}" fill="#F2E9D8" stroke="#1E1C1A" stroke-width="1"/>`;
      if (topH > 0) svg += `<rect x="${ox}" y="${yFromFloor(trimH)}" width="${drawW}" height="${topH * scale}" fill="#F2E9D8" stroke="#1E1C1A" stroke-width="1"/>`;

      // Obstacles (windows/doors first)
      obstacles.forEach(o => {
        const x = ox + o.left * scale, w = o.width * scale, h = o.height * scale, y = yFromFloor(o.bottom + o.height);
        if (o.type === 'window') {
          svg += `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#8ECAE6" fill-opacity="0.35" stroke="#FCFBF8" stroke-width="2"/><line x1="${x + w/2}" y1="${y}" x2="${x + w/2}" y2="${y + h}" stroke="#FCFBF8" stroke-width="1.2"/><line x1="${x}" y1="${y + h/2}" x2="${x + w}" y2="${y + h/2}" stroke="#FCFBF8" stroke-width="1.2"/><text x="${x + w/2}" y="${y + h/2 + 4}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="10" font-weight="700" fill="#FCFBF8">WINDOW</text></g>`;
        } else if (o.type === 'door') {
          svg += `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#7F5539" fill-opacity="0.65" stroke="#FCFBF8" stroke-width="2"/><circle cx="${x + w - 7}" cy="${y + h * 0.54}" r="3" fill="#D9822B"/><text x="${x + w/2}" y="${y + h/2}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="10" font-weight="700" fill="#FCFBF8">DOOR</text></g>`;
        }
      });

      // Vertical Battens
      const hitSet = new Set(conflicts.map(c => c.batten));
      lay.centers.forEach(b => {
        const isHit = hitSet.has(b.idx);
        const fill = isHit ? '#EF4444' : '#FCFBF8';
        b.segs.forEach(s => {
          const bx = ox + b.left * scale, by = yFromFloor(s.y1), bh = (s.y1 - s.y0) * scale;
          svg += `<rect class="es-batten" data-bidx="${b.idx}" x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${Math.max(2, bw * scale).toFixed(1)}" height="${bh.toFixed(1)}" fill="${fill}" stroke="#1E1C1A" stroke-width="0.9"/>`;
        });
      });

      // Outlets on top
      obstacles.filter(o => o.type === 'outlet').forEach(o => {
        const x = ox + o.left * scale, w = Math.max(8, o.width * scale), h = Math.max(11, o.height * scale), y = yFromFloor(o.bottom + o.height);
        svg += `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#D9822B" stroke="#1E1C1A" stroke-width="1.2"/><circle cx="${x + w/2}" cy="${y + h*0.35}" r="1.4" fill="#1E1C1A"/><circle cx="${x + w/2}" cy="${y + h*0.68}" r="1.4" fill="#1E1C1A"/></g>`;
      });

      // First clear gap callout
      if (lay.centers.length >= 2) {
        const gx1 = ox + lay.centers[0].right * scale, gx2 = ox + lay.centers[1].left * scale, gy = oy + drawH * 0.5;
        svg += `<line x1="${gx1}" y1="${gy}" x2="${gx2}" y2="${gy}" stroke="#D9822B" stroke-width="1.8" stroke-dasharray="3,2"/><rect x="${(gx1+gx2)/2 - 28}" y="${gy - 11}" width="56" height="20" rx="4" fill="#1E1C1A"/><text x="${(gx1+gx2)/2}" y="${gy + 3}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="10" font-weight="700" fill="#FCFBF8">${ES.fmtShort(lay.clearGap)}</text>`;
      }

      // Height label on left
      svg += `<text x="${ox - 12}" y="${oy + drawH/2}" transform="rotate(-90 ${ox - 12} ${oy + drawH/2})" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="10.5" font-weight="700" fill="#FCFBF8">HEIGHT: ${ES.fmtLen(H)}</text>`;

      $('blueprintSvg').innerHTML = svg;

      // Tape Marks Strip + Bidirectional Hover
      const marksEl = $('tapeMarks');
      marksEl.innerHTML = lay.centers.map(b => `<button type="button" class="mark-pill ${hitSet.has(b.idx) ? 'conflict' : ''}" data-bidx="${b.idx}">#${b.idx}: ${ES.fmtShort(b.center)}</button>`).join('');
      lastMarksText = `Board & Batten Tape Marks (Center from Left Wall — Total ${ES.fmtLen(W)}, Gap ${ES.fmtShort(lay.clearGap)}):\n` +
        lay.centers.map(b => `Batten #${b.idx}: Center ${ES.fmtShort(b.center)} (Left Edge ${ES.fmtShort(b.left)})`).join('\n');

      function highlight(idx, on) {
        document.querySelectorAll(`.es-batten[data-bidx="${idx}"]`).forEach(r => r.setAttribute('fill', on ? '#C84B31' : (hitSet.has(+idx) ? '#EF4444' : '#FCFBF8')));
        document.querySelectorAll(`.mark-pill[data-bidx="${idx}"]`).forEach(p => p.classList.toggle('active', on));
      }
      document.querySelectorAll('[data-bidx]').forEach(el => {
        el.onmouseenter = () => highlight(el.dataset.bidx, true);
        el.onmouseleave = () => highlight(el.dataset.bidx, false);
      });

      const rows = [
        ['Full-Height Vertical Battens', `${fullPieces} pcs`, ES.fmtShort(battenRunH), bNominal(bw)]
      ];
      if (trimmedPieces.length) rows.push(['Trimmed Battens (Window/Door)', `${trimmedPieces.length} pcs`, trimmedPieces.map(x => ES.fmtShort(x)).join(', '), 'Cut around opening casing']);
      const railRow = (name, segs, h, pack) => { if (segs.length) rows.push([name, `${segs.length} run${segs.length > 1 ? 's' : ''}`, segs.map(x => ES.fmtShort(x)).join(' + '), `${ES.fmtShort(h)} tall, stopped at openings; ${pack.boards} × 96" stock${segs.some(x => x > 96) ? ' (runs over 96" need a scarf splice)' : ''}`]); };
      railRow('Top Header Rail', topSegs, topH, topPack);
      railRow('Baseboard Trim', baseSegs, baseH, basePack);
      rows.push([`Batten Stock (${bNominal(bw)})`, `${battenPack.boards} boards`, `${battenStock}" each`, battenStock > 96 ? `Longest batten ${ES.fmtShort(Math.max(...vertPieces))} does not fit 96" stock — buy ${battenStock}" boards or splice` : 'Piece-packed incl. 1/8" kerf; add a spare for defects']);
      renderCutRows('cutListBody', rows);
    }

    renderObsList();
    bindInputs(['bbWidth', 'bbHeight', 'bbBattenW', 'bbCount', 'bbBaseH', 'bbTopH', 'bbTrimH', 'bbEdges'], calc);
    bindExports('blueprintSvg', 'board-and-batten-blueprint.svg', () => lastMarksText);
    calc();
  }

  // =========================================================================
  // 2. WOOD SLAT ACCENT WALL SPACING CALCULATOR
  // =========================================================================
  function initSlatWall() {
    let lastText = '';
    function calc() {
      const check = validateInputs([
        { id: 'swWidth', label: 'Wall width (in)' },
        { id: 'swHeight', label: 'Wall height (in)' },
        { id: 'swSlatW', label: 'Slat face width (in)', positive: true },
        { id: 'swTargetGap', label: 'Target gap (in)', positive: true },
        { id: 'swWaste', label: 'Waste buffer (%)' }
      ]);
      if (!check.ok) { showInputErrors(check.errors, { kpiIds: ['kpiCount', 'kpiGap', 'kpiPitch', 'kpiBoards'] }); lastText = ''; return; }
      const W = check.values.swWidth, H = check.values.swHeight;
      const slatW = check.values.swSlatW, targetGap = check.values.swTargetGap;
      const orient = $('swOrient') ? $('swOrient').value : 'vertical';
      const waste = check.values.swWaste;
      const felt = chk('swFelt');

      const span = orient === 'vertical' ? W : H;
      const slatLen = orient === 'vertical' ? H : W;
      const count = Math.max(2, Math.round((span + targetGap) / (slatW + targetGap)));
      const exactGap = (span - count * slatW) / Math.max(1, count - 1);
      if (!(exactGap > 0)) {
        showInputErrors([{ message: 'Those slats do not fit this span with a positive gap -- use narrower slats or a wider wall.' }], { kpiIds: ['kpiCount', 'kpiGap', 'kpiPitch', 'kpiBoards'] });
        lastText = ''; return;
      }
      const pitch = slatW + exactGap;
      const totalLinFt = (count * slatLen) / 12;
      // Piece packing, not linear feet: a 60" slat uses a whole 96" board.
      // 1/8" kerf is allowed between pieces cut from the same board.
      const STOCK = 96, KERF = 0.125;
      const perBoard = len => Math.max(1, Math.floor((STOCK + KERF) / (len + KERF)));
      let baseBoards, stockNote;
      if (slatLen <= STOCK) {
        const each = perBoard(slatLen);
        baseBoards = Math.ceil(count / each);
        stockNote = `${each} slat${each > 1 ? 's' : ''} per 96" board (1/8" kerf allowed), ${baseBoards} boards before waste`;
      } else {
        // Longer than 8 ft: full boards plus a remainder piece per slat,
        // remainders packed together. This is a spliced layout, disclosed.
        const fullPieces = Math.floor(slatLen / STOCK);
        const rem = slatLen - fullPieces * STOCK;
        baseBoards = count * fullPieces + (rem > 0 ? Math.ceil(count / perBoard(rem)) : 0);
        stockNote = `${ES.fmtLen(slatLen)} slats cannot come from single 96" boards: buy stock at least ${ES.fmtLen(slatLen)} long for one-piece slats, or splice 96" boards${rem > 0 ? ` + ${ES.fmtShort(rem)} pieces` : ''} with butt joints staggered and backed (count below is that spliced 8-ft plan, ${baseBoards} boards before waste)`;
      }
      const boards8ft = Math.ceil(baseBoards * (1 + waste / 100));
      const feltSheets = felt ? Math.ceil((W * H) / (48 * 96)) : 0;
      // A jig cut to the rounded 1/16" fraction drifts over many gaps.
      const roundedGap = Math.round(exactGap * 16) / 16;
      const drift = Math.abs((roundedGap - exactGap) * (count - 1));
      const spacerNote = drift >= 0.02
        ? `Cut the jig to the decimal ${exactGap.toFixed(3)}", not ${ES.fmtShort(roundedGap)}: a ${ES.fmtShort(roundedGap)} jig over ${count - 1} gaps accumulates ${drift.toFixed(3)}" of error. Check the tape marks every 5 slats.`
        : `Cut scrap wood to this decimal gap and check the tape marks every 5 slats.`;

      if ($('swWidthOut')) $('swWidthOut').textContent = ES.fmtLen(W, true);
      if ($('swHeightOut')) $('swHeightOut').textContent = ES.fmtLen(H, true);

      setKPI('kpiCount', `${count} slats`, `Span: ${ES.fmtLen(span)}`);
      setKPI('kpiGap', ES.fmtPrecise(exactGap), `Target was ${ES.fmtShort(targetGap)}; decimal controls`);
      setKPI('kpiPitch', ES.fmtPrecise(pitch), 'Slat start to slat start');
      setKPI('kpiBoards', `${boards8ft} boards`, `8-ft stock (+${waste}% waste)${slatLen > STOCK ? ', spliced' : ''}`);

      const vbW = 760, vbH = 420, padX = 50, padTop = 56, padBot = 30;
      const scale = Math.min((vbW - padX * 2) / W, (vbH - padTop - padBot) / H);
      const drawW = W * scale, drawH = H * scale;
      const ox = (vbW - drawW) / 2, oy = padTop + (vbH - padTop - padBot - drawH) / 2;

      let svg = ES.drawRuler(ox, oy, drawW, W, '#FCFBF8');
      svg += `<rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}" fill="${felt ? '#1B1D1E' : 'rgba(255,255,255,0.08)'}" stroke="#FCFBF8" stroke-width="2"/>`;

      const marks = [];
      for (let i = 0; i < count; i++) {
        const pos = i * pitch;
        marks.push(pos);
        if (orient === 'vertical') {
          const sx = ox + pos * scale, sw = Math.max(1.5, slatW * scale);
          svg += `<rect x="${sx.toFixed(1)}" y="${oy.toFixed(1)}" width="${sw.toFixed(1)}" height="${drawH.toFixed(1)}" fill="#C68B59" stroke="#7A4F2B" stroke-width="0.4"/>`;
        } else {
          const sy = oy + pos * scale, sh = Math.max(1.5, slatW * scale);
          svg += `<rect x="${ox.toFixed(1)}" y="${sy.toFixed(1)}" width="${drawW.toFixed(1)}" height="${sh.toFixed(1)}" fill="#C68B59" stroke="#7A4F2B" stroke-width="0.4"/>`;
        }
      }
      svg += `<text x="${ox - 12}" y="${oy + drawH/2}" transform="rotate(-90 ${ox - 12} ${oy + drawH/2})" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="10.5" font-weight="700" fill="#FCFBF8">HEIGHT: ${ES.fmtLen(H)}</text>`;
      $('blueprintSvg').innerHTML = svg;

      const sampleMarks = marks.slice(0, 24);
      $('tapeMarks').innerHTML = sampleMarks.map((m, i) => `<span class="mark-pill">#${i + 1}: ${ES.fmtShort(m)}</span>`).join('') + (marks.length > 24 ? `<span class="mark-pill">+ ${marks.length - 24} more (spacer ${exactGap.toFixed(3)}" decimal; check tape marks)</span>` : '');
      lastText = `Wood Slat Wall Layout (${orient}, ${count} slats, Exact Gap ${ES.fmtPrecise(exactGap)}, Pitch ${ES.fmtPrecise(pitch)}):\n${spacerNote}\n${stockNote}\n` + marks.map((m, i) => `Slat #${i + 1} Start: ${ES.fmtShort(m)}`).join('\n');

      const rows = [
        ['Wood Slats', `${count} pcs`, ES.fmtLen(slatLen), `${ES.fmtShort(slatW)} wide × ${orient}`],
        ['Spacer Block (Jig)', '2 pcs', ES.fmtPrecise(exactGap), spacerNote],
        ['8-ft Lumber / Battens', `${boards8ft} boards`, '96" each', `${totalLinFt.toFixed(1)} net lin ft; ${stockNote}; +${waste}% waste`]
      ];
      if (felt) rows.push(['Acoustic Felt Backing', `${feltSheets} sheets`, '4 ft × 8 ft', 'Black PET acoustic felt behind slats']);
      renderCutRows('cutListBody', rows);
    }
    bindInputs(['swWidth', 'swHeight', 'swSlatW', 'swTargetGap', 'swOrient', 'swWaste', 'swFelt'], calc);
    bindExports('blueprintSvg', 'wood-slat-wall-blueprint.svg', () => lastText);
    calc();
  }

  // =========================================================================
  // 3. PICTURE FRAME / BOX MOLDING CALCULATOR
  // =========================================================================
  function initFrameMolding() {
    let lastText = '';
    function calc() {
      const errs = bInputErrors([['fmWidth','Wall width'],['fmHeight','Wall height'],['fmCols','Columns'],['fmMargin','Margin',1],['fmChairH','Chair-rail height'],['fmBaseH','Base height',1],['fmCrownH','Crown height',1]]);
      const W = val('fmWidth', 132), H = val('fmHeight', 96), cols = Math.round(val('fmCols', 3));
      const rowsMode = $('fmRows') ? $('fmRows').value : '2';
      const margin = val('fmMargin', 4), chairH = val('fmChairH', 36), baseH = val('fmBaseH', 5.5), crownH = val('fmCrownH', 3.5);
      const fmKpis = ['kpiBoxW','kpiUpperH','kpiTotalBoxes','kpiSticks'];
      if (errs.length) { lastText = bRefuse('fmAlert', errs.join('; ') + '.', fmKpis); return; }

      if ($('fmChairH')) {
        $('fmChairH').disabled = (rowsMode !== '2');
        $('fmChairH').style.opacity = (rowsMode !== '2') ? '0.45' : '1';
      }
      const boxW = (W - (cols + 1) * margin) / cols;
      const lowerH = rowsMode === '2' ? chairH - baseH - 2 * margin : 0; // chairH = bottom of the 2" chair rail
      const upperH = rowsMode === '2' ? (H - crownH) - (chairH + 2) - 2 * margin : (H - crownH) - baseH - 2 * margin;
      const totalBoxes = rowsMode === '2' ? cols * 2 : cols;
      if (boxW <= 0) { lastText = bRefuse('fmAlert', `${cols} columns with ${ES.fmtShort(margin)} margins do not fit a ${ES.fmtShort(W)} wall. Reduce columns or margin.`, fmKpis); return; }
      if (rowsMode === '2' && lowerH <= 0) { lastText = bRefuse('fmAlert', 'baseboard plus margins leave no room for a lower box below the chair rail. Raise the chair rail or reduce margin/base.', fmKpis); return; }
      if (upperH <= 0) { lastText = bRefuse('fmAlert', 'crown, margins and the chair rail/base leave no room for an upper box. Reduce margin or crown.', fmKpis); return; }
      bAlert('fmAlert', '');
      // Piece packing incl. kerf (miter lengths are outside-to-outside); chair rail is its own profile
      const moldPieces = [...Array(totalBoxes * 2).fill(boxW), ...Array(cols * 2).fill(upperH), ...(rowsMode === '2' ? Array(cols * 2).fill(lowerH) : [])];
      const moldStock = bStockFor(moldPieces);
      if (!moldStock) { lastText = bRefuse('fmAlert', 'a molding piece is longer than 16-ft stock; no stock count is given.', fmKpis); return; }
      const moldPack = bPack(moldPieces, moldStock);
      const chairPack = rowsMode === '2' ? bPack(bSpliceSegs(W, 96), 96) : null;
      const sticks8ft = moldPack.boards;

      if ($('fmWidthOut')) $('fmWidthOut').textContent = ES.fmtLen(W, true);
      if ($('fmHeightOut')) $('fmHeightOut').textContent = ES.fmtLen(H, true);

      setKPI('kpiBoxW', ES.fmtShort(boxW), `${cols} equal columns`);
      setKPI('kpiUpperH', ES.fmtShort(upperH), rowsMode === '2' ? `Lower box: ${ES.fmtShort(lowerH)}` : 'Single full-height row');
      setKPI('kpiTotalBoxes', `${totalBoxes} frames`, `Uniform ${ES.fmtShort(margin)} margin`);
      setKPI('kpiSticks', `${sticks8ft} sticks`, `${moldStock}" molding, piece-packed incl. kerf${chairPack ? ` + ${chairPack.boards} chair-rail` : ''}`);

      const vbW = 760, vbH = 430, padX = 52, padTop = 56, padBot = 30;
      const scale = Math.min((vbW - padX * 2) / W, (vbH - padTop - padBot) / H);
      const drawW = W * scale, drawH = H * scale;
      const ox = (vbW - drawW) / 2, oy = padTop + (vbH - padTop - padBot - drawH) / 2;
      const yF = inches => oy + drawH - inches * scale;

      let svg = ES.drawRuler(ox, oy, drawW, W, '#FCFBF8');
      svg += `<rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}" fill="rgba(255,255,255,0.06)" stroke="#FCFBF8" stroke-width="2"/>`;
      if (baseH > 0) svg += `<rect x="${ox}" y="${yF(baseH)}" width="${drawW}" height="${baseH * scale}" fill="#EDE6D8"/>`;
      if (crownH > 0) svg += `<rect x="${ox}" y="${oy}" width="${drawW}" height="${crownH * scale}" fill="#EDE6D8"/>`;
      if (rowsMode === '2') svg += `<rect x="${ox}" y="${yF(chairH + 2)}" width="${drawW}" height="${2 * scale}" fill="#D9822B"/>`;

      const xMarks = [];
      for (let c = 0; c < cols; c++) {
        const lx = margin + c * (boxW + margin);
        xMarks.push({ c: c + 1, left: lx, right: lx + boxW });
        const sx = ox + lx * scale, sw = boxW * scale;
        // Upper box
        const uBot = rowsMode === '2' ? chairH + 2 + margin : baseH + margin;
        const uy = yF(uBot + upperH), uh = upperH * scale;
        svg += `<rect x="${sx.toFixed(1)}" y="${uy.toFixed(1)}" width="${sw.toFixed(1)}" height="${uh.toFixed(1)}" fill="none" stroke="#FCFBF8" stroke-width="3.2"/><rect x="${(sx+4).toFixed(1)}" y="${(uy+4).toFixed(1)}" width="${Math.max(2, sw-8).toFixed(1)}" height="${Math.max(2, uh-8).toFixed(1)}" fill="none" stroke="#FCFBF8" stroke-width="0.9" opacity="0.6"/>`;
        if (c === 0) svg += `<text x="${(sx+sw/2).toFixed(1)}" y="${(uy+uh/2+4).toFixed(1)}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="10" font-weight="700" fill="#FCFBF8">${ES.fmtShort(boxW)} × ${ES.fmtShort(upperH)}</text>`;
        if (rowsMode === '2') {
          const ly = yF(baseH + margin + lowerH), lh = lowerH * scale;
          svg += `<rect x="${sx.toFixed(1)}" y="${ly.toFixed(1)}" width="${sw.toFixed(1)}" height="${lh.toFixed(1)}" fill="none" stroke="#FCFBF8" stroke-width="3.2"/>`;
          if (c === 0) svg += `<text x="${(sx+sw/2).toFixed(1)}" y="${(ly+lh/2+4).toFixed(1)}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="9.5" font-weight="700" fill="#FCFBF8">${ES.fmtShort(boxW)} × ${ES.fmtShort(lowerH)}</text>`;
        }
      }
      $('blueprintSvg').innerHTML = svg;

      $('tapeMarks').innerHTML = xMarks.map(m => `<span class="mark-pill">Col ${m.c}: ${ES.fmtShort(m.left)} → ${ES.fmtShort(m.right)}</span>`).join('');
      lastText = `Picture Frame Molding Cut List (${cols} cols, Margin ${ES.fmtShort(margin)}):\nHorizontal Rails: ${totalBoxes * 2} pcs @ ${ES.fmtShort(boxW)} (45° outside miter)\nUpper Vertical Stiles: ${cols * 2} pcs @ ${ES.fmtShort(upperH)}` + (rowsMode === '2' ? `\nLower Vertical Stiles: ${cols * 2} pcs @ ${ES.fmtShort(lowerH)}` : '');

      const rows = [
        ['Horizontal Top & Bottom Rails', `${totalBoxes * 2} pcs`, ES.fmtShort(boxW), '45° outside-to-outside miter cuts'],
        ['Upper Vertical Stiles', `${cols * 2} pcs`, ES.fmtShort(upperH), '45° outside-to-outside miter cuts']
      ];
      if (rowsMode === '2') {
        rows.push(['Lower Vertical Stiles', `${cols * 2} pcs`, ES.fmtShort(lowerH), 'Below chair rail (45° miters)']);
        rows.push(['Chair Rail Trim', '1 run', ES.fmtLen(W), `2" rail, bottom at ${ES.fmtShort(chairH)}, top edge at ${ES.fmtShort(chairH + 2)}; ${chairPack.boards} × 96" stock${W > 96 ? ' (scarf splice needed)' : ''}`]);
      }
      rows.push([`Panel Molding Sticks`, `${sticks8ft} sticks`, `${moldStock}" each`, `All ${moldPieces.length} pieces packed incl. 1/8" kerf${moldStock > 96 ? '; longest piece does not fit 96" stock' : ''}; add a spare for miter mistakes`]);
      renderCutRows('cutListBody', rows);
    }
    bindInputs(['fmWidth', 'fmHeight', 'fmCols', 'fmRows', 'fmMargin', 'fmChairH', 'fmBaseH', 'fmCrownH'], calc);
    bindExports('blueprintSvg', 'picture-frame-molding-blueprint.svg', () => lastText);
    calc();
  }

  // =========================================================================
  // 4. GALLERY WALL LAYOUT & NAIL-MARK GENERATOR
  // =========================================================================
  function initGalleryWall() {
    let lastText = '';
    function calc() {
      const errs = bInputErrors([['gwWidth','Wall width'],['gwHeight','Wall height'],['gwGap','Gap',1],['gwCenterY','Centre height'],['gwHookDrop','Hook drop',1]]);
      const W = val('gwWidth', 108), H = val('gwHeight', 96);
      const preset = $('gwPreset') ? $('gwPreset').value : 'grid6';
      const gap = val('gwGap', 2.5), eyeCenter = val('gwCenterY', 58), hookDrop = val('gwHookDrop', 2);
      const gwKpis = ['kpiSpan','kpiHeight','kpiFrames','kpiSideMargin'];
      if (errs.length) { lastText = bRefuse('gwAlert', errs.join('; ') + '.', gwKpis); return; }

      let frames = [];
      if (preset === 'grid6') {
        const fw = 16, fh = 20;
        for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) frames.push({ w: fw, h: fh, gx: c * (fw + gap), gy: r * (fh + gap) });
      } else if (preset === 'triptych') {
        const fw = 24, fh = 32;
        for (let c = 0; c < 3; c++) frames.push({ w: fw, h: fh, gx: c * (fw + gap), gy: 0 });
      } else if (preset === 'grid9') {
        const fw = 12, fh = 12;
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) frames.push({ w: fw, h: fh, gx: c * (fw + gap), gy: r * (fh + gap) });
      } else {
        // Salon asymmetrical balanced cluster (real standard US frame sizes, zero overlap at any gap)
        frames = [
          { w: 16, h: 20, gx: 0, gy: 0 },
          { w: 11, h: 14, gx: 16 + gap, gy: 0 },
          { w: 11, h: 14, gx: 16 + gap, gy: 14 + gap },
          { w: 16, h: 20, gx: 27 + 2 * gap, gy: 0 },
          { w: 16, h: 10, gx: 0, gy: 20 + gap },
          { w: 16, h: 10, gx: 27 + 2 * gap, gy: 20 + gap }
        ];
      }

      const maxX = Math.max(...frames.map(f => f.gx + f.w));
      const maxY = Math.max(...frames.map(f => f.gy + f.h));
      const startX = (W - maxX) / 2;
      const topYFromFloor = eyeCenter + maxY / 2;

      const placed = frames.map((f, i) => {
        const left = startX + f.gx;
        const topFromFloor = topYFromFloor - f.gy;
        const nailX = left + f.w / 2;
        const nailY = topFromFloor - hookDrop;
        return { num: i + 1, ...f, left, topFromFloor, nailX, nailY };
      });

      if (maxX > W || topYFromFloor > H || topYFromFloor - maxY < 0 || placed.some(f => f.nailX < 0 || f.nailX > W || f.nailY < 0 || f.nailY > H)) {
        lastText = bRefuse('gwAlert', `this ${ES.fmtShort(maxX)} × ${ES.fmtShort(maxY)} arrangement centred at ${ES.fmtShort(eyeCenter)} does not fit on a ${ES.fmtShort(W)} × ${ES.fmtShort(H)} wall (frames or nails would fall off the wall). Choose a smaller preset, reduce the gap, or move the centre height.`, gwKpis); return;
      }
      bAlert('gwAlert', `Assumptions: fixed preset frame sizes, one centred nail per frame, hook drop ${ES.fmtShort(hookDrop)} as entered. Check your real frames and wire before drilling.`, 'alert-ok');
      if ($('gwWidthOut')) $('gwWidthOut').textContent = ES.fmtLen(W, true);
      if ($('gwCenterOut')) $('gwCenterOut').textContent = ES.fmtShort(eyeCenter);

      setKPI('kpiSpan', ES.fmtLen(maxX), `${Math.round((maxX / W) * 100)}% of wall width`);
      setKPI('kpiHeight', ES.fmtLen(maxY), `Bottom edge at ${ES.fmtShort(topYFromFloor - maxY)}`);
      setKPI('kpiFrames', `${placed.length} frames`, `${ES.fmtShort(gap)} uniform gap`);
      setKPI('kpiSideMargin', ES.fmtShort(startX), 'Equal left & right margin');

      const vbW = 760, vbH = 420, padX = 50, padTop = 56, padBot = 30;
      const scale = Math.min((vbW - padX * 2) / W, (vbH - padTop - padBot) / H);
      const drawW = W * scale, drawH = H * scale;
      const ox = (vbW - drawW) / 2, oy = padTop + (vbH - padTop - padBot - drawH) / 2;
      const yF = inches => oy + drawH - inches * scale;

      let svg = ES.drawRuler(ox, oy, drawW, W, '#FCFBF8');
      svg += `<rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}" fill="rgba(255,255,255,0.06)" stroke="#FCFBF8" stroke-width="2"/>`;
      // Eye-level centerline
      svg += `<line x1="${ox}" y1="${yF(eyeCenter)}" x2="${ox + drawW}" y2="${yF(eyeCenter)}" stroke="#D9822B" stroke-width="1.2" stroke-dasharray="5,4"/>`;
      svg += `<text x="${ox + 8}" y="${yF(eyeCenter) - 5}" font-family="JetBrains Mono,monospace" font-size="9.5" fill="#D9822B">CENTERLINE ${ES.fmtShort(eyeCenter)}</text>`;

      placed.forEach(f => {
        const fx = ox + f.left * scale, fy = yF(f.topFromFloor), fw = f.w * scale, fh = f.h * scale;
        const nx = ox + f.nailX * scale, ny = yF(f.nailY);
        svg += `<rect x="${fx.toFixed(1)}" y="${fy.toFixed(1)}" width="${fw.toFixed(1)}" height="${fh.toFixed(1)}" fill="#FCFBF8" stroke="#1E1C1A" stroke-width="2.5"/>`;
        svg += `<rect x="${(fx+5).toFixed(1)}" y="${(fy+5).toFixed(1)}" width="${Math.max(4, fw-10).toFixed(1)}" height="${Math.max(4, fh-10).toFixed(1)}" fill="#EFE9DD" stroke="#C8BCA6" stroke-width="1"/>`;
        // Red nail crosshair
        svg += `<circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="4" fill="#C84B31"/><line x1="${nx-7}" y1="${ny}" x2="${nx+7}" y2="${ny}" stroke="#C84B31" stroke-width="1.3"/><line x1="${nx}" y1="${ny-7}" x2="${nx}" y2="${ny+7}" stroke="#C84B31" stroke-width="1.3"/>`;
        svg += `<text x="${(fx+fw/2).toFixed(1)}" y="${(fy+fh/2+6).toFixed(1)}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="11" font-weight="800" fill="#1B4D45">#${f.num}</text>`;
      });
      $('blueprintSvg').innerHTML = svg;

      $('tapeMarks').innerHTML = placed.map(f => `<span class="mark-pill">#${f.num} Nail: X ${ES.fmtShort(f.nailX)} · Y ${ES.fmtShort(f.nailY)}</span>`).join('');
      lastText = `Gallery Wall Nail-Mark Coordinates (From Left Wall, From Floor — Hook Drop ${ES.fmtShort(hookDrop)}):\n` + placed.map(f => `Frame #${f.num} (${f.w}"×${f.h}"): Nail X = ${ES.fmtShort(f.nailX)}, Nail Y = ${ES.fmtShort(f.nailY)}`).join('\n');

      renderCutRows('cutListBody', placed.map(f => [`Frame #${f.num} (${f.w}" × ${f.h}")`, `X: ${ES.fmtShort(f.nailX)}`, `Y: ${ES.fmtShort(f.nailY)}`, `Top edge at ${ES.fmtShort(f.topFromFloor)} from floor`]));
    }
    bindInputs(['gwWidth', 'gwHeight', 'gwPreset', 'gwGap', 'gwCenterY', 'gwHookDrop'], calc);
    bindExports('blueprintSvg', 'gallery-wall-nail-blueprint.svg', () => lastText);
    calc();
  }

  // =========================================================================
  // 5. WAINSCOTING & CHAIR RAIL PANEL CALCULATOR
  // =========================================================================
  function initWainscoting() {
    let lastText = '';
    function calc() {
      const errs = bInputErrors([['wcWidth','Wall width'],['wcCeilH','Ceiling height'],['wcCustomH','Custom height'],['wcBaseH','Base height',1],['wcTopRailH','Top rail height'],['wcStileW','Stile width'],['wcPanels','Panels']]);
      const W = val('wcWidth', 144), ceilH = val('wcCeilH', 96);
      const ratioMode = $('wcRatio') ? $('wcRatio').value : 'third';
      const customH = val('wcCustomH', 36);
      const wainH = ratioMode === 'third' ? Math.round((ceilH / 3) * 2) / 2 : ratioMode === 'twofifths' ? Math.round((ceilH * 0.4) * 2) / 2 : customH; // top of chair cap
      const baseH = val('wcBaseH', 5.5), topRailH = val('wcTopRailH', 3.5), stileW = val('wcStileW', 3.5);
      const panels = Math.round(val('wcPanels', 5));
      const wcKpis = ['kpiWainH','kpiPanelW','kpiPanelH','kpiBoards'];
      if (errs.length) { lastText = bRefuse('wcAlert', errs.join('; ') + '.', wcKpis); return; }
      const CAP_H = 1.2; // chair cap included inside wainH, so its top is exactly the stated height
      const numStiles = panels + 1;
      const panelW = (W - numStiles * stileW) / panels;
      const panelH = wainH - CAP_H - baseH - topRailH;
      if (panelW <= 0) { lastText = bRefuse('wcAlert', `${panels} panels with ${numStiles} stiles at ${ES.fmtShort(stileW)} do not fit a ${ES.fmtShort(W)} wall. Reduce panels or stile width.`, wcKpis); return; }
      if (panelH <= 0 || wainH > ceilH) { lastText = bRefuse('wcAlert', 'base, top rail and chair cap leave no panel height (or the wainscoting is above the ceiling). Raise the wainscoting or reduce the rails.', wcKpis); return; }
      bAlert('wcAlert', '');
      // Packed by profile incl. kerf; all THREE horizontal runs (top rail, chair cap, baseboard)
      const stilePack = bPack(Array(numStiles).fill(panelH), bStockFor([panelH]) || 96);
      const runPack = () => bPack(bSpliceSegs(W, 96), 96);
      const topPack = runPack(), capPack = runPack(), basePack = baseH > 0 ? runPack() : { boards: 0 };
      const boards8ft = stilePack.boards + topPack.boards + capPack.boards + basePack.boards;

      if ($('wcWidthOut')) $('wcWidthOut').textContent = ES.fmtLen(W, true);
      if ($('wcCeilOut')) $('wcCeilOut').textContent = ES.fmtLen(ceilH, true);

      setKPI('kpiWainH', ES.fmtShort(wainH), `${Math.round((wainH / ceilH) * 100)}% of ceiling height`);
      setKPI('kpiPanelW', ES.fmtShort(panelW), `${panels} equal recessed panels`);
      setKPI('kpiPanelH', ES.fmtShort(panelH), 'Stile cut length');
      setKPI('kpiBoards', `${boards8ft} boards`, 'Packed by profile incl. chair cap — see cut list');

      const vbW = 760, vbH = 420, padX = 50, padTop = 56, padBot = 30;
      const scale = Math.min((vbW - padX * 2) / W, (vbH - padTop - padBot) / ceilH);
      const drawW = W * scale, drawH = ceilH * scale;
      const ox = (vbW - drawW) / 2, oy = padTop + (vbH - padTop - padBot - drawH) / 2;
      const yF = inches => oy + drawH - inches * scale;

      let svg = ES.drawRuler(ox, oy, drawW, W, '#FCFBF8');
      svg += `<rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}" fill="rgba(255,255,255,0.06)" stroke="#FCFBF8" stroke-width="2"/>`;
      // Wainscoting background band
      svg += `<rect x="${ox}" y="${yF(wainH)}" width="${drawW}" height="${wainH * scale}" fill="#EDE6D8" fill-opacity="0.22"/>`;
      // Baseboard & top rail & chair cap
      svg += `<rect x="${ox}" y="${yF(baseH)}" width="${drawW}" height="${baseH * scale}" fill="#FCFBF8" stroke="#1E1C1A" stroke-width="1"/>`;
      svg += `<rect x="${ox}" y="${yF(wainH - CAP_H)}" width="${drawW}" height="${topRailH * scale}" fill="#FCFBF8" stroke="#1E1C1A" stroke-width="1"/>`;
      svg += `<rect x="${ox - 2}" y="${yF(wainH)}" width="${drawW + 4}" height="${CAP_H * scale}" fill="#D9822B"/>`;

      const marks = [];
      for (let i = 0; i < numStiles; i++) {
        const left = i * (stileW + panelW);
        marks.push({ i: i + 1, left, center: left + stileW / 2 });
        svg += `<rect x="${(ox + left * scale).toFixed(1)}" y="${yF(wainH - CAP_H - topRailH).toFixed(1)}" width="${(stileW * scale).toFixed(1)}" height="${(panelH * scale).toFixed(1)}" fill="#FCFBF8" stroke="#1E1C1A" stroke-width="1"/>`;
      }
      // First panel callout
      const px = ox + (stileW + panelW / 2) * scale, py = yF(baseH + panelH / 2);
      svg += `<text x="${px.toFixed(1)}" y="${py.toFixed(1)}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="10" font-weight="700" fill="#FCFBF8">${ES.fmtShort(panelW)}</text>`;
      $('blueprintSvg').innerHTML = svg;

      $('tapeMarks').innerHTML = marks.map(m => `<span class="mark-pill">Stile #${m.i}: ${ES.fmtShort(m.center)}</span>`).join('');
      lastText = `Wainscoting Layout (${ES.fmtLen(W)} wall, Chair Rail ${ES.fmtShort(wainH)}, ${panels} panels @ ${ES.fmtShort(panelW)}):\n` + marks.map(m => `Stile #${m.i} Center: ${ES.fmtShort(m.center)}`).join('\n');

      renderCutRows('cutListBody', [
        ['Vertical Stiles', `${numStiles} pcs`, ES.fmtShort(panelH), `${bNominal(stileW)}; ${stilePack.boards} × ${stilePack.stock}" stock`],
        ['Upper Rail', '1 run', ES.fmtLen(W), `${ES.fmtShort(topRailH)} tall; ${topPack.boards} × 96" stock${W > 96 ? ' (scarf splice)' : ''}`],
        ['Chair Cap', '1 run', ES.fmtLen(W), `Cap top at exactly ${ES.fmtShort(wainH)} from floor; ${capPack.boards} × 96" stock${W > 96 ? ' (scarf splice)' : ''}`],
        ...(baseH > 0 ? [['Bottom Baseboard Rail', '1 run', ES.fmtLen(W), `${ES.fmtShort(baseH)} tall; ${basePack.boards} × 96" stock${W > 96 ? ' (scarf splice)' : ''}`]] : []),
        ['Trim Stock Needed (all profiles)', `${boards8ft} boards`, 'See rows above', 'Piece-packed incl. 1/8" kerf; add a spare for defects']
      ]);
    }
    if ($('wcCustomH') && $('wcRatio')) {
      $('wcCustomH').addEventListener('input', () => { $('wcRatio').value = 'custom'; });
    }
    bindInputs(['wcWidth', 'wcCeilH', 'wcRatio', 'wcCustomH', 'wcBaseH', 'wcTopRailH', 'wcStileW', 'wcPanels'], calc);
    bindExports('blueprintSvg', 'wainscoting-blueprint.svg', () => lastText);
    calc();
  }

  // =========================================================================
  // 6. SHIPLAP PLANK LAYOUT CALCULATOR (Auto-Center Sliver Prevention)
  // =========================================================================
  function initShiplap() {
    let lastText = '';
    function calc() {
      const check = validateInputs([
        { id: 'shWidth', label: 'Wall width (in)' },
        { id: 'shHeight', label: 'Wall height (in)' },
        { id: 'shPlankW', label: 'Exposed plank width (in)', positive: true },
        { id: 'shGap', label: 'Reveal gap (in)', min: 0 }
      ]);
      if (!check.ok) { showInputErrors(check.errors, { alertId: 'shAlert', kpiIds: ['kpiRows', 'kpiFirst', 'kpiLast', 'kpiPlanks'] }); lastText = ''; return; }
      const W = check.values.shWidth, H = check.values.shHeight;
      const plankW = check.values.shPlankW, gap = check.values.shGap;
      const orient = $('shOrient') ? $('shOrient').value : 'horizontal';
      const autoCenter = chk('shCenter');

      const span = orient === 'horizontal' ? H : W;
      const runLen = orient === 'horizontal' ? W : H;
      // True course model: widths + (courses - 1) gaps = span. There is no
      // trailing gap after the final course.
      let totalRows = Math.max(1, Math.ceil((span + gap) / (plankW + gap) - 1e-9));
      let firstStrip = plankW;
      let lastStrip = span - (totalRows - 1) * (plankW + gap);
      let effectiveGap = gap, exactNote = '';
      if (totalRows === 1) {
        firstStrip = lastStrip = span;
      } else if (lastStrip <= 1e-6) {
        // Exact pitch multiple (e.g. 90" / 5.5" / 1/8"): the extra course
        // would be 0" wide. Drop it and spread the leftover (one nominal
        // gap) over the real gaps instead of praising a 0" course.
        totalRows -= 1;
        lastStrip = plankW;
        if (totalRows > 1) effectiveGap = (span - totalRows * plankW) / (totalRows - 1);
        if (Math.abs(effectiveGap - gap) > 1e-6) {
          exactNote = ` ${totalRows} full planks leave ${ES.fmtShort(span - totalRows * plankW - (totalRows - 1) * gap)} over at the nominal ${ES.fmtShort(gap)} gap, spread evenly here as a ${effectiveGap.toFixed(3)}" gap -- no 0" final course.`;
        }
      } else if (autoCenter && lastStrip < plankW * 0.45) {
        const edgeStrip = (lastStrip + plankW) / 2;
        firstStrip = edgeStrip;
        lastStrip = edgeStrip;
      }

      const isSliver = totalRows > 1 && Math.min(firstStrip, lastStrip) < 1.75;
      const alertEl = $('shAlert');
      if (isSliver) {
        alertEl.className = 'alert-box alert-danger';
        alertEl.innerHTML = `<div><strong>Sliver Cut Warning (${ES.fmtShort(Math.min(firstStrip, lastStrip))}):</strong> Starting with a full plank leaves a thin ${ES.fmtShort(lastStrip)} strip at the end. Enable <strong>Auto-Center Layout</strong> to balance both edges cleanly.</div>`;
      } else {
        alertEl.className = 'alert-box alert-ok';
        alertEl.innerHTML = `<div><strong>Balanced Plank Layout:</strong> First edge is ${ES.fmtShort(firstStrip)} and last edge is ${ES.fmtShort(lastStrip)} — no ugly thin sliver strips.${exactNote}</div>`;
      }

      const sqFt = (W * H) / 144;
      const planks8ft = Math.ceil(((totalRows * runLen) / 96) * 1.12);
      const stockNote = runLen > 96
        ? `${ES.fmtLen(runLen)} courses cannot come from single 96" planks: buy stock at least ${ES.fmtLen(runLen)} long for one piece per course, or splice 8-ft planks with butt joints staggered by at least 24" and landed on studs/backing. This count is the spliced 8-ft plan (linear length + 12%, offcuts reused).`
        : `${sqFt.toFixed(1)} sq ft net + 12% stagger waste, offcuts reused in later courses`;

      if ($('shWidthOut')) $('shWidthOut').textContent = ES.fmtLen(W, true);
      if ($('shHeightOut')) $('shHeightOut').textContent = ES.fmtLen(H, true);

      setKPI('kpiRows', `${totalRows} courses`, `${orient} shiplap`);
      setKPI('kpiFirst', ES.fmtShort(firstStrip), 'Start edge rip width');
      setKPI('kpiLast', ES.fmtShort(lastStrip), isSliver ? 'Sliver alert!' : 'Clean finish strip');
      setKPI('kpiPlanks', `${planks8ft} planks`, `8-ft boards (${sqFt.toFixed(0)} sq ft +12%)${runLen > 96 ? ', spliced' : ''}`);

      const vbW = 760, vbH = 420, padX = 50, padTop = 56, padBot = 30;
      const scale = Math.min((vbW - padX * 2) / W, (vbH - padTop - padBot) / H);
      const drawW = W * scale, drawH = H * scale;
      const ox = (vbW - drawW) / 2, oy = padTop + (vbH - padTop - padBot - drawH) / 2;

      let svg = ES.drawRuler(ox, oy, drawW, W, '#FCFBF8');
      svg += `<rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}" fill="#1E1C1A" stroke="#FCFBF8" stroke-width="2"/>`;

      let cursor = 0;
      const marks = [];
      for (let i = 0; i < totalRows; i++) {
        const wStrip = i === 0 ? firstStrip : (i === totalRows - 1 ? lastStrip : plankW);
        marks.push({ n: i + 1, pos: cursor, w: wStrip });
        const fill = (i === totalRows - 1 && isSliver) ? '#EF4444' : '#FCFBF8';
        if (orient === 'horizontal') {
          const y = oy + drawH - (cursor + wStrip) * scale;
          svg += `<rect x="${ox.toFixed(1)}" y="${y.toFixed(1)}" width="${drawW.toFixed(1)}" height="${Math.max(1.5, wStrip * scale - 1).toFixed(1)}" fill="${fill}" stroke="#C8BCA6" stroke-width="0.6"/>`;
        } else {
          const x = ox + cursor * scale;
          svg += `<rect x="${x.toFixed(1)}" y="${oy.toFixed(1)}" width="${Math.max(1.5, wStrip * scale - 1).toFixed(1)}" height="${drawH.toFixed(1)}" fill="${fill}" stroke="#C8BCA6" stroke-width="0.6"/>`;
        }
        cursor += wStrip + effectiveGap;
      }
      $('blueprintSvg').innerHTML = svg;

      $('tapeMarks').innerHTML = marks.slice(0, 20).map(m => `<span class="mark-pill">Row ${m.n}: ${ES.fmtShort(m.pos)} (${ES.fmtShort(m.w)})</span>`).join('');
      const gapText = Math.abs(effectiveGap - gap) > 1e-6 ? `${effectiveGap.toFixed(3)}" (nominal ${ES.fmtShort(gap)}, leftover spread evenly)` : ES.fmtShort(gap);
      lastText = `Shiplap Layout (${orient}, ${totalRows} courses, Gap ${gapText}):\n${stockNote}\n` + marks.map(m => `Course #${m.n}: Start ${ES.fmtShort(m.pos)} — Width ${ES.fmtShort(m.w)}`).join('\n');

      const cutRows = [
        ['First Course Rip', '1 row', ES.fmtShort(firstStrip), firstStrip < plankW - 1e-6 ? 'Balanced starter strip' : 'Full factory plank']
      ];
      if (totalRows > 2) cutRows.push(['Full-Width Courses', `${totalRows - 2} rows`, ES.fmtShort(plankW), `Reveal gap: ${gapText}`]);
      if (totalRows > 1) cutRows.push(['Final Course Rip', '1 row', ES.fmtShort(lastStrip), isSliver ? 'Warning: sliver cut!' : 'Clean final rip']);
      cutRows.push(['8-ft Shiplap Planks', `${planks8ft} boards`, '96" each', stockNote]);
      renderCutRows('cutListBody', cutRows);
    }
    bindInputs(['shWidth', 'shHeight', 'shPlankW', 'shGap', 'shOrient', 'shCenter'], calc);
    bindExports('blueprintSvg', 'shiplap-wall-blueprint.svg', () => lastText);
    calc();
  }

  // =========================================================================
  // 7. TILE LAYOUT CENTERING & EDGE-CUT VISUALIZER
  // =========================================================================
  function initTileLayout() {
    let lastText = '';
    function calc() {
      const check = validateInputs([
        { id: 'tlWidth', label: 'Surface width (in)' },
        { id: 'tlHeight', label: 'Surface height (in)' },
        { id: 'tlTileW', label: 'Tile width (in)' },
        { id: 'tlTileH', label: 'Tile height (in)' },
        { id: 'tlGrout', label: 'Grout joint (in)', positive: true }
      ]);
      if (!check.ok) { showInputErrors(check.errors, { alertId: 'tlAlert', kpiIds: ['kpiSideCut', 'kpiVertCut', 'kpiTiles', 'kpiArea'] }); lastText = ''; return; }
      const W = check.values.tlWidth, H = check.values.tlHeight;
      const tw = check.values.tlTileW, th = check.values.tlTileH;
      const grout = check.values.tlGrout;
      const pattern = $('tlPattern') ? $('tlPattern').value : 'brick';
      const centerMode = $('tlCenterMode') ? $('tlCenterMode').value : 'grout'; // 'grout' | 'tile'

      /*
       * One geometry model feeds the KPIs, the SVG, the cut list and the
       * piece count, so they cannot disagree. Convention: no perimeter
       * grout is added; center-on-grout puts a joint of width `grout`
       * centred on the centreline (half the joint each side), center-on-tile
       * centres a tile. Pattern rows shift by a fraction of the pitch
       * (tile + grout), anchored on the centre row, and every installed
       * piece is the true clipped rectangle. A row can therefore start with
       * a small perimeter gap when full tiles land that way -- that gap is
       * reported, not hidden.
       */
      const EPS = 1e-9;
      function segments(span, tileDim, shift) {
        const pitch = tileDim + grout;
        const ref = (centerMode === 'grout' ? span / 2 + grout / 2 : span / 2 - tileDim / 2) + (shift || 0);
        const out = [];
        for (let k = Math.floor((-tileDim - ref) / pitch) + 1; ; k++) {
          const raw = ref + k * pitch;
          if (raw >= span - EPS) break;
          const start = Math.max(0, raw), size = Math.min(span, raw + tileDim) - start;
          if (size > EPS) out.push({ start, size, k });
        }
        return out;
      }
      const offsetOf = k => pattern === 'brick' ? (((k % 2) + 2) % 2) * 0.5
        : pattern === 'third' ? (((k % 3) + 3) % 3) / 3 : 0;
      const offsetName = f => f === 0 ? (pattern === 'grid' ? 'Every row' : 'Non-offset rows')
        : Math.abs(f - 0.5) < EPS ? '50% offset rows'
        : Math.abs(f - 1 / 3) < 1e-6 ? '1/3 offset rows' : '2/3 offset rows';

      const rowSegs = segments(H, th, 0);
      const rows = rowSegs.map((r, i) => {
        const f = offsetOf(r.k);
        return { y: r.start, h: r.size, offset: f, cols: segments(W, tw, f * (tw + grout)), top: i === 0, bottom: i === rowSegs.length - 1 };
      });
      const pieceCount = rows.reduce((n, r) => n + r.cols.length, 0);
      const sideThreshold = Math.min(2.5, tw * 0.25);
      const vertThreshold = Math.min(2, th * 0.25);
      const isCut = (size, dim) => size < dim - 1e-6;

      // Unique row types (by offset), in offset order, each described from
      // its real pieces: single tile, full tiles with a perimeter gap, or
      // left/right edge cuts.
      function describeRow(cols) {
        const left = cols[0], right = cols[cols.length - 1];
        const leftGap = left.start, rightGap = W - (right.start + right.size);
        if (cols.length === 1) return { text: `one ${ES.fmtShort(left.size)} tile across`, main: left.size, sliver: false };
        const sliver = (isCut(left.size, tw) && left.size < sideThreshold) || (isCut(right.size, tw) && right.size < sideThreshold);
        if (!isCut(left.size, tw) && !isCut(right.size, tw)) {
          const gapText = leftGap > 1e-6 || rightGap > 1e-6
            ? `, ${ES.fmtShort(Math.max(leftGap, rightGap))} perimeter gap${Math.abs(leftGap - rightGap) < 1e-6 ? ' each side' : ''}` : '';
          return { text: `full ${ES.fmtShort(tw)} tiles${gapText}`, main: tw, sliver: false };
        }
        const text = Math.abs(left.size - right.size) < 1e-6
          ? `${ES.fmtShort(left.size)} edge cuts both sides`
          : `${ES.fmtShort(left.size)} left / ${ES.fmtShort(right.size)} right edge cuts`;
        return { text, main: left.size, sliver };
      }
      const rowTypes = [];
      rows.forEach(r => { if (!rowTypes.some(t => Math.abs(t.offset - r.offset) < EPS)) rowTypes.push({ offset: r.offset, cols: r.cols, ...describeRow(r.cols) }); });
      rowTypes.sort((a, b) => a.offset - b.offset);
      const baseType = rowTypes[0];
      const offsetTypes = rowTypes.slice(1);

      const topH = rows[0].h, botH = rows[rows.length - 1].h;
      const vertSliver = rows.length > 1 && ((isCut(topH, th) && topH < vertThreshold) || (isCut(botH, th) && botH < vertThreshold));
      const vertText = rows.length === 1 ? `one ${ES.fmtShort(topH)} tile high`
        : !isCut(topH, th) && !isCut(botH, th) ? `full ${ES.fmtShort(th)} tiles top and bottom`
        : Math.abs(topH - botH) < 1e-6 ? `${ES.fmtShort(topH)} cuts top and bottom`
        : `${ES.fmtShort(topH)} top / ${ES.fmtShort(botH)} bottom cuts`;
      const sliverTypes = rowTypes.filter(t => t.sliver);

      const alertEl = $('tlAlert');
      if (sliverTypes.length || vertSliver) {
        alertEl.className = 'alert-box alert-warn';
        alertEl.innerHTML = `<div><strong>Sliver Edge Cut Detected:</strong> ${sliverTypes.map(t => `${offsetName(t.offset)} leave ${t.text}.`).join(' ')}${vertSliver ? ` Top/bottom: ${vertText}.` : ''} Try switching Centering Mode between <strong>Center on Grout</strong> and <strong>Center on Tile</strong>, or a different pattern.</div>`;
      } else {
        alertEl.className = 'alert-box alert-ok';
        alertEl.innerHTML = `<div><strong>Balanced Cuts:</strong> ${rowTypes.map(t => `${offsetName(t.offset)}: ${t.text}`).join('; ')}; top/bottom: ${vertText} — no thin sliver cuts.</div>`;
      }

      const sqFt = (W * H) / 144;
      const wastePct = pattern === 'brick' ? 12 : pattern === 'third' ? 15 : 10;
      // Piece-based and conservative: every installed piece in the layout
      // above counts as one tile (no offcut reuse assumed), plus waste.
      // The order can therefore never be below the pieces actually drawn.
      const tilesNeeded = Math.ceil(pieceCount * (1 + wastePct / 100));

      if ($('tlWidthOut')) $('tlWidthOut').textContent = ES.fmtLen(W, true);
      if ($('tlHeightOut')) $('tlHeightOut').textContent = ES.fmtLen(H, true);

      setKPI('kpiSideCut', ES.fmtShort(baseType.main),
        offsetTypes.length ? `${offsetName(0)}; ${offsetTypes.map(t => `${offsetName(t.offset)}: ${t.text}`).join('; ')}` : baseType.text);
      setKPI('kpiVertCut', ES.fmtShort(topH), vertText);
      setKPI('kpiTiles', `${tilesNeeded} tiles`, `${pieceCount} pieces in layout + ${wastePct}% waste`);
      setKPI('kpiArea', ES.fmtArea(W * H), `Centerline X: ${ES.fmtShort(W / 2)}`);

      const vbW = 760, vbH = 430, padX = 50, padTop = 56, padBot = 30;
      const scale = Math.min((vbW - padX * 2) / W, (vbH - padTop - padBot) / H);
      const drawW = W * scale, drawH = H * scale;
      const ox = (vbW - drawW) / 2, oy = padTop + (vbH - padTop - padBot - drawH) / 2;

      let svg = ES.drawRuler(ox, oy, drawW, W, '#FCFBF8');
      svg += `<defs><clipPath id="tileClip"><rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}"/></clipPath></defs>`;
      svg += `<rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}" fill="#2F3735" stroke="#FCFBF8" stroke-width="2"/>`;
      svg += `<g clip-path="url(#tileClip)">`;
      rows.forEach(r => {
        r.cols.forEach((c, i) => {
          const edgeCol = i === 0 || i === r.cols.length - 1;
          const sliverPiece = (edgeCol && r.cols.length > 1 && isCut(c.size, tw) && c.size < sideThreshold)
            || ((r.top || r.bottom) && rows.length > 1 && isCut(r.h, th) && r.h < vertThreshold);
          const fill = sliverPiece ? '#F9A8A8' : (edgeCol || r.top || r.bottom) ? '#E8DCC8' : '#FCFBF8';
          svg += `<rect x="${(ox + c.start * scale).toFixed(2)}" y="${(oy + r.y * scale).toFixed(2)}" width="${(c.size * scale).toFixed(2)}" height="${(r.h * scale).toFixed(2)}" fill="${fill}" stroke="#3F4745" stroke-width="0.7"/>`;
        });
      });
      svg += `</g>`;
      // Center laser lines
      svg += `<line x1="${ox + drawW/2}" y1="${oy}" x2="${ox + drawW/2}" y2="${oy + drawH}" stroke="#C84B31" stroke-width="1.6" stroke-dasharray="5,3"/>`;
      svg += `<line x1="${ox}" y1="${oy + drawH/2}" x2="${ox + drawW}" y2="${oy + drawH/2}" stroke="#C84B31" stroke-width="1.6" stroke-dasharray="5,3"/>`;
      $('blueprintSvg').innerHTML = svg;

      $('tapeMarks').innerHTML = `<span class="mark-pill">Vertical Centerline: ${ES.fmtShort(W / 2)}</span><span class="mark-pill">Horizontal Centerline: ${ES.fmtShort(H / 2)}</span>`
        + rowTypes.map(t => `<span class="mark-pill">${offsetName(t.offset)}: ${t.text}</span>`).join('')
        + `<span class="mark-pill">Top/Bottom: ${vertText}</span>`;
      lastText = `Tile Centering Layout (${ES.fmtLen(W)} × ${ES.fmtLen(H)}, ${tw}"×${th}" tile, ${pattern}, ${centerMode}):\nVertical Laser Line: ${ES.fmtShort(W/2)}\nHorizontal Laser Line: ${ES.fmtShort(H/2)}\n`
        + rowTypes.map(t => `${offsetName(t.offset)}: ${t.text}`).join('\n')
        + `\nTop/Bottom: ${vertText}\nPieces in layout: ${pieceCount}\nTotal Tiles (+${wastePct}%, no offcut reuse assumed): ${tilesNeeded}`;

      renderCutRows('cutListBody', [
        ['Total Tiles to Order', `${tilesNeeded} tiles`, `${tw}" × ${th}"`, `${pieceCount} pieces in the drawn layout + ${wastePct}% breakage & cut waste; conservative, no offcut reuse assumed`],
        ...rowTypes.map(t => [`${offsetName(t.offset)} Edge Cuts`, `${t.cols.length} pieces/row`, t.text, t.sliver ? 'Sliver -- consider switching centering mode or pattern' : 'As drawn in the blueprint']),
        ['Top & Bottom Edge Cuts', `${rows.length} rows`, vertText, vertSliver ? 'Sliver -- consider shifting the horizontal line' : 'As drawn in the blueprint'],
        ['Grout Joint Width', ES.fmtShort(grout), pattern, `${sqFt.toFixed(1)} sq ft net coverage; no perimeter grout added`]
      ]);
    }
    bindInputs(['tlWidth', 'tlHeight', 'tlTileW', 'tlTileH', 'tlGrout', 'tlPattern', 'tlCenterMode'], calc);
    bindExports('blueprintSvg', 'tile-centering-blueprint.svg', () => lastText);
    calc();
  }

  // =========================================================================
  // 8. FENCE POST & PICKET EQUAL-SPACING CALCULATOR
  // =========================================================================
  function initFencePost() {
    let lastText = '';
    function calc() {
      const check = validateInputs([
        { id: 'fpRunFt', label: 'Fence run (ft)', positive: true },
        { id: 'fpMaxSpan', label: 'Maximum span', positive: true },
        { id: 'fpHeight', label: 'Fence height', positive: true },
        { id: 'fpPostW', label: 'Post width', positive: true },
        { id: 'fpPicketW', label: 'Picket width', positive: true },
        { id: 'fpGap', label: 'Picket gap', min: 0 }]);
      if (!check.ok) { showInputErrors(check.errors, { kpiIds: ['kpiPosts','kpiSpan','kpiPickets','kpiConcrete'] }); lastText = ''; return; }
      const runFt = check.values.fpRunFt;
      const runIn = runFt * 12;
      const maxSpanFt = check.values.fpMaxSpan;
      const fenceH = check.values.fpHeight;
      const postW = check.values.fpPostW;
      const picketW = check.values.fpPicketW;
      const picketGap = check.values.fpGap;

      const sections = Math.ceil(runFt / maxSpanFt);
      const posts = sections + 1;
      const exactSpanIn = runIn / sections;
      // Count and gap must fit the run exactly. For a target gap > 0, take the
      // nearest whole count that fits and report the resulting fitted gap.
      // At 0" the final picket may need ripping; that width is disclosed.
      let pickets, fittedGap, lastPicketW = picketW;
      if (picketGap === 0) {
        pickets = Math.ceil(runIn / picketW - 1e-9);
        fittedGap = 0;
        lastPicketW = runIn - (pickets - 1) * picketW;
      } else {
        pickets = Math.max(2, Math.min(Math.floor(runIn / picketW), Math.round((runIn + picketGap) / (picketW + picketGap))));
        fittedGap = (runIn - pickets * picketW) / (pickets - 1);
      }
      const railsPerSec = fenceH >= 60 ? 3 : 2;
      const totalRails = sections * railsPerSec;
      // Page-table assumptions (4x4): depth/stock by height. A 6x6 is assumed
      // to go in a 12" hole instead of 10", estimated at +1 50-lb bag/post.
      // Planning estimate only: bag yield, soil and frost depth vary locally.
      const postSpec = fenceH >= 96 ? { depth: 36, stockFt: 12, bags: 3 }
        : fenceH >= 72 ? { depth: 24, stockFt: 8, bags: 2 }
        : fenceH >= 60 ? { depth: 24, stockFt: 8, bags: 2 }
        : { depth: 24, stockFt: 6, bags: 2 };
      const is66 = postW > 4.5;
      const postLabel = is66 ? '6×6' : '4×4';
      const holeDia = is66 ? 12 : 10;
      const bagsPerPost = postSpec.bags + (is66 ? 1 : 0);
      const concreteBags = posts * bagsPerPost;

      if ($('fpRunOut')) $('fpRunOut').textContent = `${runFt} ft (${ES.fmtLen(runIn)})`;

      setKPI('kpiPosts', `${posts} posts`, `${sections} equal bays`);
      setKPI('kpiSpan', ES.fmtLen(exactSpanIn, true), 'Equal post center-to-center');
      setKPI('kpiPickets', `${pickets} pickets`, picketGap === 0 ? `${ES.fmtShort(picketW)} wide + 0" gap (tight)` : `${ES.fmtShort(picketW)} wide + ${fittedGap.toFixed(3)}" fitted gap`);
      setKPI('kpiConcrete', `${concreteBags} bags`, `${bagsPerPost} x 50-lb/post, ${holeDia}" hole assumed`);

      const vbW = 760, vbH = 380, padX = 48, padTop = 58, groundY = 278;
      const drawW = vbW - padX * 2;
      const bayDrawH = 140;
      const ox = padX, oy = groundY - bayDrawH;

      let svg = ES.drawRuler(ox, oy, drawW, runIn, '#FCFBF8');
      // Ground line & soil
      svg += `<rect x="${ox - 16}" y="${groundY}" width="${drawW + 32}" height="74" fill="#3B2F24" opacity="0.72"/><line x1="${ox - 16}" y1="${groundY}" x2="${ox + drawW + 16}" y2="${groundY}" stroke="#A3B18A" stroke-width="3"/>`;

      // Horizontal rails
      const railYs = railsPerSec === 3 ? [oy + 22, oy + bayDrawH / 2, oy + bayDrawH - 22] : [oy + 26, oy + bayDrawH - 26];
      railYs.forEach(ry => { svg += `<rect x="${ox}" y="${ry}" width="${drawW}" height="8" fill="#B08968" opacity="0.85"/>`; });

      // Pickets preview (capped visually for crisp rendering)
      const visPickets = Math.min(pickets, 90);
      const pStep = drawW / visPickets;
      for (let i = 0; i < visPickets; i++) {
        const px = ox + i * pStep;
        svg += `<rect x="${px.toFixed(1)}" y="${(oy - 6).toFixed(1)}" width="${Math.max(2, pStep - 1.4).toFixed(1)}" height="${bayDrawH}" fill="#DEC3A1" stroke="#6B4F35" stroke-width="0.4" opacity="0.82"/>`;
      }

      // Posts + concrete footings
      const marks = [];
      for (let i = 0; i < posts; i++) {
        const centerIn = i * exactSpanIn;
        marks.push({ n: i + 1, pos: centerIn });
        const px = ox + (i / sections) * drawW;
        const postPx = 10 * postW / 3.5, holePx = 20 * holeDia / 10;
        svg += `<rect x="${(px - holePx / 2).toFixed(1)}" y="${groundY}" width="${holePx.toFixed(1)}" height="58" rx="4" fill="#8C8C88" opacity="0.85"/>`;
        svg += `<rect x="${(px - postPx / 2).toFixed(1)}" y="${(oy - 10).toFixed(1)}" width="${postPx.toFixed(1)}" height="${bayDrawH + 62}" fill="#7F5539" stroke="#1E1C1A" stroke-width="1.2"/>`;
        svg += `<text x="${px.toFixed(1)}" y="${groundY + 70}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="9" font-weight="700" fill="#FCFBF8">P${i + 1}</text>`;
      }
      $('blueprintSvg').innerHTML = svg;

      $('tapeMarks').innerHTML = marks.map(m => `<span class="mark-pill">Post #${m.n}: ${ES.fmtLen(m.pos, true)}</span>`).join('');
      lastText = `Fence Post Layout (${runFt} ft run, ${sections} equal spans @ ${ES.fmtLen(exactSpanIn, true)}):\n` + marks.map(m => `Post #${m.n}: ${ES.fmtLen(m.pos, true)}`).join('\n');

      renderCutRows('cutListBody', [
        [`Fence Posts (${postLabel}, ${postW}" actual)`, `${posts} posts`, `${postSpec.stockFt} ft stock`, `Assumes ${postSpec.depth}" burial; go deeper/longer if local frost depth requires it, trim tops to line`],
        ['Horizontal Rails (2×4)', `${totalRails} rails`, `${maxSpanFt} ft`, `${railsPerSec} rails per bay assumed`],
        ['Fence Pickets', `${Math.ceil(pickets * 1.05)} pickets`, ES.fmtShort(fenceH), picketGap === 0
          ? `${pickets} net at 0" gap + 5% spare; final picket ${lastPicketW.toFixed(3)}" wide. Continuous run assumed - gates/corners not deducted`
          : `${pickets} net + 5% spare; ${fittedGap.toFixed(3)}" fitted gap fits the ${runIn}" run exactly. Continuous run assumed - gates/corners not deducted`],
        ['Concrete Mix (50-lb)', `${concreteBags} bags`, `${bagsPerPost} bags/post`, `Estimate for a ${holeDia}" hole, ${postSpec.depth}" deep; check bag yield and local frost depth`]
      ]);
    }
    bindInputs(['fpRunFt', 'fpMaxSpan', 'fpHeight', 'fpPostW', 'fpPicketW', 'fpGap'], calc);
    bindExports('blueprintSvg', 'fence-post-layout-blueprint.svg', () => lastText);
    calc();
  }

  // =========================================================================
  // 9. DECK JOIST & DECKING BOARD SPACING BLUEPRINT
  // =========================================================================
  function initDeckJoist() {
    let lastText = '';
    function calc() {
      const check = validateInputs([
        { id: 'djWidthFt', label: 'Deck width (ft)', positive: true },
        { id: 'djDepthFt', label: 'Deck depth (ft)', positive: true },
        { id: 'djOC', label: 'Joist spacing', positive: true },
        { id: 'djBoardW', label: 'Board width', positive: true },
        { id: 'djGap', label: 'Board gap', min: 0 }]);
      if (!check.ok) { showInputErrors(check.errors, { kpiIds: ['kpiJoists','kpiHangers','kpiDeckBoards','kpiLastBoard'] }); lastText = ''; return; }
      const Wft = check.values.djWidthFt;
      const Dft = check.values.djDepthFt;
      const Win = Wft * 12, Din = Dft * 12;
      const oc = check.values.djOC;
      const boardW = check.values.djBoardW;
      const gap = check.values.djGap;

      const joistMarks = [0];
      for (let x = oc; x < Win - 1.5; x += oc) joistMarks.push(x);
      joistMarks.push(Win - 1.5);
      const joistCount = joistMarks.length;

      const boardPitch = boardW + gap;
      // n boards cover n*boardW + (n-1)*gap (no trailing gap is counted).
      let totalBoards = Math.ceil((Din + gap) / boardPitch - 1e-9);
      let lastBoardW = Din - (totalBoards - 1) * boardPitch;
      if (lastBoardW <= 1e-6) { totalBoards -= 1; lastBoardW = boardW; }
      const finalBay = joistMarks[joistMarks.length - 1] - joistMarks[joistMarks.length - 2];
      const finalClear = finalBay - 1.5;
      const deckStockFt = [8, 10, 12, 14, 16, 20].find(ft => ft >= Wft) || 0;

      if ($('djWidthOut')) $('djWidthOut').textContent = `${Wft} ft (${ES.fmtLen(Win)})`;
      if ($('djDepthOut')) $('djDepthOut').textContent = `${Dft} ft (${ES.fmtLen(Din)})`;

      setKPI('kpiJoists', `${joistCount} positions`, `${oc}" marks + end joist; final bay ${finalBay.toFixed(2)}" mark-to-mark (${finalClear.toFixed(2)}" clear)`);
      setKPI('kpiHangers', 'Layout only', 'No joist size, span, beam, post or footing design');
      setKPI('kpiDeckBoards', `${totalBoards} rows`, `${ES.fmtShort(boardW)} wide + ${ES.fmtShort(gap)} gap`);
      setKPI('kpiLastBoard', ES.fmtShort(lastBoardW), lastBoardW < boardW - 1e-6 ? (lastBoardW < 2 ? 'Narrow final rip!' : 'Ripped final board') : 'Full-width final board');

      const vbW = 760, vbH = 420, padX = 50, padTop = 58, padBot = 30;
      const scale = Math.min((vbW - padX * 2) / Win, (vbH - padTop - padBot) / Din);
      const drawW = Win * scale, drawH = Din * scale;
      const ox = (vbW - drawW) / 2, oy = padTop + (vbH - padTop - padBot - drawH) / 2;

      let svg = ES.drawRuler(ox, oy, drawW, Win, '#FCFBF8');
      // Ledger board at top
      svg += `<rect x="${ox}" y="${oy - 4}" width="${drawW}" height="8" fill="#C84B31"/><text x="${ox + drawW/2}" y="${oy + 16}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="9.5" font-weight="700" fill="#FBEAE6">LAYOUT REFERENCE EDGE</text>`;
      // Deck outline
      svg += `<rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}" fill="rgba(255,255,255,0.06)" stroke="#FCFBF8" stroke-width="2"/>`;
      // Decking lines faint
      for (let r = 1; r < totalBoards; r++) {
        const y = oy + (r * boardPitch) * scale;
        if (y < oy + drawH) svg += `<line x1="${ox}" y1="${y.toFixed(1)}" x2="${ox + drawW}" y2="${y.toFixed(1)}" stroke="#FCFBF8" stroke-width="0.45" opacity="0.35"/>`;
      }
      // Safe scope: no beam, cantilever, post or footing is drawn or implied.
      // Joists
      joistMarks.forEach((m, i) => {
        const jx = ox + m * scale;
        svg += `<rect x="${jx.toFixed(1)}" y="${oy.toFixed(1)}" width="${Math.max(2.5, 1.5 * scale).toFixed(1)}" height="${drawH.toFixed(1)}" fill="#FCFBF8" stroke="#1E1C1A" stroke-width="0.6"/>`;
      });
      svg += `<text x="${ox - 12}" y="${oy + drawH/2}" transform="rotate(-90 ${ox - 12} ${oy + drawH/2})" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="10" font-weight="700" fill="#FCFBF8">DEPTH: ${ES.fmtLen(Din)}</text>`;
      $('blueprintSvg').innerHTML = svg;

      $('tapeMarks').innerHTML = `<span class="mark-pill">Layout only - not a structural design or allowable span. Verify local code / a qualified professional before building.</span>`
        + joistMarks.map((m, i) => `<span class="mark-pill">J${i + 1} left edge: ${ES.fmtShort(m)}</span>`).join('')
        + `<span class="mark-pill">Final bay: ${finalBay.toFixed(2)}" mark-to-mark, ${finalClear.toFixed(2)}" clear (end joist is flush, so it is not a full ${oc}" bay)</span>`;
      lastText = `Deck Joist Layout Only (${Wft}' x ${Dft}', ${oc}" marks; not a structural design):\n` + joistMarks.map((m, i) => `Joist #${i + 1} left edge: ${ES.fmtShort(m)}`).join('\n');

      renderCutRows('cutListBody', [
        ['Joist positions (count only)', `${joistCount} positions`, `${Dft} ft layout depth`, 'Not a lumber order: joist size, species, grade, span, beam, posts, footings and connectors must come from an approved design / local code'],
        ['Hangers & connectors', 'Not calculated', '—', 'Depends on the approved ledger/beam design, which this layout tool does not choose'],
        deckStockFt
          ? [`Decking Boards (${boardW}" wide)`, `${Math.ceil(totalBoards * 1.1)} boards`, `${deckStockFt} ft stock`, `${totalBoards} rows + 10% waste; one board per row assumed - verify stock availability and actual board width`]
          : [`Decking Rows (${boardW}" wide)`, `${totalBoards} rows`, `${Wft} ft wide`, 'Wider than the 20 ft single-board stock assumed here: seam/splice layout and board count are not calculated - plan stock with your supplier'],
        ['Scope warning', 'Layout only', '—', 'Depth entered is a layout dimension, not a checked or allowable joist span. Do not build from this drawing alone']
      ]);
    }
    bindInputs(['djWidthFt', 'djDepthFt', 'djOC', 'djBoardW', 'djGap'], calc);
    bindExports('blueprintSvg', 'deck-joist-blueprint.svg', () => lastText);
    calc();
  }

  // =========================================================================
  // 10. TV MOUNTING HEIGHT & CURTAIN ROD PLACEMENT CALCULATOR
  // =========================================================================
  function initTvCurtain() {
    let lastText = '';
    function calc() {
      const errs = bInputErrors([['tcCeilH','Ceiling height'],['tcTvDiag','TV size'],['tcEyeH','Eye height'],['tcConsoleH','Console height',1],['tcWinW','Window width'],['tcWinH','Window height'],['tcWinSill','Sill height',1],['tcRodExt','Rod extension',1]]);
      const tcKpis = ['kpiTvCenter','kpiTvDist','kpiRodY','kpiRodW'];
      if (errs.length) { lastText = bRefuse('tcAlert', errs.join('; ') + '.', tcKpis); return; }
      const ceilH = val('tcCeilH', 96);
      const tvDiag = val('tcTvDiag', 65);
      const eyeH = val('tcEyeH', 42);
      const consoleH = val('tcConsoleH', 26);
      const winW = val('tcWinW', 60);
      const winH = val('tcWinH', 60);
      const winSill = val('tcWinSill', 24);
      const rodExtend = val('tcRodExt', 10);

      // 16:9 TV dimensions
      const tvW = tvDiag * 0.8716;
      const tvH = tvDiag * 0.4903;
      const minBottom = consoleH + 6;
      const tvCenter = Math.max(eyeH, minBottom + tvH / 2);
      const tvBottom = tvCenter - tvH / 2;
      const tvTop = tvCenter + tvH / 2;
      const idealDistFt = (tvDiag * 1.45) / 12;

      // Curtain rod math ("High & Wide" designer rule)
      const winTop = winSill + winH;
      if (winTop >= ceilH - 2) { lastText = bRefuse('tcAlert', `the window top (${ES.fmtShort(winTop)} = sill ${ES.fmtShort(winSill)} + window ${ES.fmtShort(winH)}) leaves no room for a rod above it under a ${ES.fmtShort(ceilH)} ceiling. Check the sill, window and ceiling measurements.`, tcKpis); return; }
      if (tvTop > ceilH) { lastText = bRefuse('tcAlert', `the TV top (${ES.fmtShort(tvTop)}) is above the ${ES.fmtShort(ceilH)} ceiling at this console/eye height. Lower the console or choose a smaller TV.`, tcKpis); return; }
      bAlert('tcAlert', '');
      const spaceAbove = ceilH - winTop;
      const rodY = Math.min(ceilH - 2, winTop + Math.max(4, Math.min(8, spaceAbove * 0.6)));
      const rodW = winW + rodExtend * 2;
      // Panel length from the actual rod: top of panel at the rod, 1/2" floor clearance.
      // Heading (rings/clips/pocket) shifts the drop, so this is a hem-to length to verify.
      const panelLen = rodY - 0.5;
      const stdPanel = [63, 72, 84, 96, 108, 120, 132].find(x => x >= panelLen);
      const recCurtain = ES.fmtShort(panelLen);

      setKPI('kpiTvCenter', ES.fmtShort(tvCenter), `Bottom edge: ${ES.fmtShort(tvBottom)}`);
      setKPI('kpiTvDist', ES.getUnit() === 'metric' ? `${(idealDistFt * 0.3048).toFixed(2)} m` : `${idealDistFt.toFixed(1)} ft`, `${tvDiag}" 4K optimal seating`);
      setKPI('kpiRodY', ES.fmtShort(rodY), `${ES.fmtShort(rodY - winTop)} above window`);
      setKPI('kpiRodW', ES.fmtShort(rodW), `Panels hemmed to ${recCurtain} (1/2" floor clearance)`);

      const vbW = 760, vbH = 420, roomW = 192, padX = 46, padTop = 46, padBot = 30;
      const scale = Math.min((vbW - padX * 2) / roomW, (vbH - padTop - padBot) / ceilH);
      const drawW = roomW * scale, drawH = ceilH * scale;
      const ox = (vbW - drawW) / 2, oy = padTop + (vbH - padTop - padBot - drawH) / 2;
      const yF = inches => oy + drawH - inches * scale;

      let svg = `<rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}" fill="rgba(255,255,255,0.06)" stroke="#FCFBF8" stroke-width="2"/>`;
      // Left half: TV + Console
      const tvCenterX = ox + drawW * 0.28;
      const cw = (tvW * 1.18) * scale;
      svg += `<rect x="${(tvCenterX - cw/2).toFixed(1)}" y="${yF(consoleH).toFixed(1)}" width="${cw.toFixed(1)}" height="${(consoleH * scale).toFixed(1)}" fill="#8D6E63" stroke="#FCFBF8" stroke-width="1.2"/>`;
      svg += `<rect x="${(tvCenterX - (tvW*scale)/2).toFixed(1)}" y="${yF(tvTop).toFixed(1)}" width="${(tvW*scale).toFixed(1)}" height="${(tvH*scale).toFixed(1)}" rx="3" fill="#141618" stroke="#FCFBF8" stroke-width="2"/>`;
      svg += `<line x1="${ox}" y1="${yF(tvCenter)}" x2="${ox + drawW*0.52}" y2="${yF(tvCenter)}" stroke="#D9822B" stroke-width="1.2" stroke-dasharray="4,3"/>`;
      svg += `<text x="${tvCenterX.toFixed(1)}" y="${yF(tvCenter) + 4}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="10.5" font-weight="700" fill="#FCFBF8">${tvDiag}" TV · CENTER ${ES.fmtShort(tvCenter)}</text>`;

      // Right half: Window + Curtain Rod + Panels
      const winCenterX = ox + drawW * 0.74;
      const wDrawW = winW * scale, wDrawH = winH * scale;
      svg += `<rect x="${(winCenterX - wDrawW/2).toFixed(1)}" y="${yF(winTop).toFixed(1)}" width="${wDrawW.toFixed(1)}" height="${wDrawH.toFixed(1)}" fill="#8ECAE6" fill-opacity="0.32" stroke="#FCFBF8" stroke-width="2"/>`;
      // Curtains flanking
      const rDrawW = rodW * scale, panelDrawW = Math.max(12, rodExtend * scale * 1.15);
      svg += `<rect x="${(winCenterX - rDrawW/2).toFixed(1)}" y="${yF(rodY).toFixed(1)}" width="${panelDrawW.toFixed(1)}" height="${(rodY * scale).toFixed(1)}" fill="#F4EFE6" fill-opacity="0.72"/>`;
      svg += `<rect x="${(winCenterX + rDrawW/2 - panelDrawW).toFixed(1)}" y="${yF(rodY).toFixed(1)}" width="${panelDrawW.toFixed(1)}" height="${(rodY * scale).toFixed(1)}" fill="#F4EFE6" fill-opacity="0.72"/>`;
      // Rod bar
      svg += `<line x1="${(winCenterX - rDrawW/2 - 6).toFixed(1)}" y1="${yF(rodY).toFixed(1)}" x2="${(winCenterX + rDrawW/2 + 6).toFixed(1)}" y2="${yF(rodY).toFixed(1)}" stroke="#C84B31" stroke-width="4" stroke-linecap="round"/>`;
      svg += `<text x="${winCenterX.toFixed(1)}" y="${yF(rodY) - 8}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="10" font-weight="700" fill="#FCFBF8">ROD: ${ES.fmtShort(rodY)} H · ${ES.fmtShort(rodW)} W</text>`;
      $('blueprintSvg').innerHTML = svg;

      $('tapeMarks').innerHTML = `<span class="mark-pill">TV Center: ${ES.fmtShort(tvCenter)}</span><span class="mark-pill">TV Bottom: ${ES.fmtShort(tvBottom)}</span><span class="mark-pill">Rod Bracket Y: ${ES.fmtShort(rodY)}</span><span class="mark-pill">Rod Bracket Span: ${ES.fmtShort(rodW)}</span>`;
      lastText = `Living Room Mounting Blueprint:\nTV (${tvDiag}"): Center ${ES.fmtShort(tvCenter)}, Bottom ${ES.fmtShort(tvBottom)}, Top ${ES.fmtShort(tvTop)}\nCurtain Rod: Height ${ES.fmtShort(rodY)} from floor, Total Width ${ES.fmtShort(rodW)}, Panel Length ${recCurtain}`;

      renderCutRows('cutListBody', [
        [`${tvDiag}" TV Dimensions`, `${ES.fmtShort(tvW)} W`, `${ES.fmtShort(tvH)} H`, `Clearance above console: ${ES.fmtShort(tvBottom - consoleH)}`],
        ['TV Center Mount Height', ES.fmtShort(tvCenter), `Bottom: ${ES.fmtShort(tvBottom)}`, `Seated eye level: ${ES.fmtShort(eyeH)}`],
        ['Curtain Rod Brackets', ES.fmtShort(rodY), `Span: ${ES.fmtShort(rodW)}`, `Extends ${ES.fmtShort(rodExtend)} past each side`],
        ['Curtain Panel Length', recCurtain, '2× fullness', `Rod ${ES.fmtShort(rodY)} minus 1/2" clearance${stdPanel ? `; nearest standard ${stdPanel}" panel hemmed down ${ES.fmtShort(stdPanel - panelLen)}` : '; custom length'} — rings/clips change the drop, measure your heading first`]
      ]);
    }
    bindInputs(['tcCeilH', 'tcTvDiag', 'tcEyeH', 'tcConsoleH', 'tcWinW', 'tcWinH', 'tcWinSill', 'tcRodExt'], calc);
    bindExports('blueprintSvg', 'tv-curtain-placement-blueprint.svg', () => lastText);
    calc();
  }

  // =========================================================================
  // 11. PAVER PATIO PATTERN & EDGE-CUT PLANNER
  // =========================================================================
  function initPaverPatio() {
    let lastText = '';
    function calc() {
      const check = validateInputs([
        { id: 'ppLenFt', label: 'Patio length (ft)', positive: true },
        { id: 'ppWidFt', label: 'Patio width (ft)', positive: true }]);
      if (!check.ok) { showInputErrors(check.errors, { kpiIds: ['kpiPavers','kpiArea','kpiGravel','kpiSand'] }); lastText = ''; return; }
      const Lft = check.values.ppLenFt;
      const Wft = check.values.ppWidFt;
      const Lin = Lft * 12, Win = Wft * 12;
      const sizeStr = $('ppSize') ? $('ppSize').value : '4x8';
      const [pw, pl] = sizeStr.split('x').map(Number);
      const pattern = $('ppPattern') ? $('ppPattern').value : 'running';
      const border = chk('ppBorder');
      const slopeDir = ($('ppSlopeDir') && $('ppSlopeDir').value) || 'width';
      const patternSupported = pattern === 'running' || Math.abs(pl - 2 * pw) < 1e-9;

      const areaSqFt = Lft * Wft;
      const paverAreaSqIn = pw * pl;
      const wastePct = !patternSupported ? 7 : pattern === 'herringbone' ? 12 : pattern === 'basketweave' ? 8 : 7;
      const netPavers = Math.ceil((Lin * Win) / paverAreaSqIn);
      const orderPavers = Math.ceil(netPavers * (1 + wastePct / 100));
      // Soldier course, pl deep: two full long sides + short sides between them,
      // so corners are counted once (default 168x120, 4x8: 84 + 52 = 136).
      const borderPavers = border ? 2 * Math.ceil(Lin / pw) + 2 * Math.ceil(Math.max(0, Win - 2 * pl) / pw) : 0;

      // Base materials (4" compacted crushed stone + 1" bedding sand)
      const gravelTons = ((areaSqFt * (4 / 12)) / 27) * 1.45;
      const sandBags = Math.ceil((areaSqFt * (1 / 12)) / 0.5);
      const polyBags = Math.ceil(areaSqFt / 65);

      if ($('ppLenOut')) $('ppLenOut').textContent = `${Lft} ft (${ES.fmtLen(Lin)})`;
      if ($('ppWidOut')) $('ppWidOut').textContent = `${Wft} ft (${ES.fmtLen(Win)})`;

      setKPI('kpiPavers', `${orderPavers} pavers`, `${netPavers} net + ${wastePct}% waste`);
      setKPI('kpiArea', ES.fmtArea(Lin * Win), patternSupported ? `${ES.fmtShort(pw)} × ${ES.fmtShort(pl)} ${pattern}` : `${pattern} not supported for ${pw}"x${pl}" (needs 2:1)`);
      setKPI('kpiGravel', ES.getUnit() === 'metric' ? `${(gravelTons * 0.907).toFixed(1)} tonnes` : `${gravelTons.toFixed(1)} tons`, ES.getUnit() === 'metric' ? '10 cm compacted road base' : '4" compacted road base');
      setKPI('kpiSand', `${sandBags} bags`, `1" sand + ${polyBags} poly-sand bags`);

      const vbW = 760, vbH = 420, padX = 50, padTop = 58, padBot = 30;
      const scale = Math.min((vbW - padX * 2) / Lin, (vbH - padTop - padBot) / Win);
      const drawW = Lin * scale, drawH = Win * scale;
      const ox = (vbW - drawW) / 2, oy = padTop + (vbH - padTop - padBot - drawH) / 2;

      let svg = ES.drawRuler(ox, oy, drawW, Lin, '#FCFBF8');
      svg += `<defs><clipPath id="patioClip"><rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}"/></clipPath></defs>`;
      svg += `<rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}" fill="#5D564F" stroke="#FCFBF8" stroke-width="2"/>`;
      svg += `<g clip-path="url(#patioClip)">`;

      const bInset = border ? pl : 0;
      const innerX = ox + bInset * scale, innerY = oy + bInset * scale;
      const innerW = Math.max(10, drawW - 2 * bInset * scale), innerH = Math.max(10, drawH - 2 * bInset * scale);
      // Scale step safely so SVG stays crisp and light
      const stepL = pl, stepW = pw; // draw units at their real ratio

      if (!patternSupported) {
        svg += `<text x="${(ox + drawW / 2).toFixed(1)}" y="${(oy + drawH / 2).toFixed(1)}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="13" font-weight="700" fill="#FCFBF8">Pattern not shown: ${pattern} needs a 2:1 paver</text>`;
      } else if (pattern === 'running') {
        let r = 0;
        for (let y = bInset; y < Win - bInset + stepW; y += stepW) {
          const off = (r % 2 === 1) ? stepL / 2 : 0;
          for (let x = bInset - off; x < Lin - bInset + stepL; x += stepL) {
            svg += `<rect x="${(ox + x * scale).toFixed(1)}" y="${(oy + y * scale).toFixed(1)}" width="${(stepL * scale - 1).toFixed(1)}" height="${(stepW * scale - 1).toFixed(1)}" fill="${(r % 2 ? '#D9CFC1' : '#CFC3B3')}" stroke="#5C564E" stroke-width="0.6"/>`;
          }
          r++;
        }
      } else if (pattern === 'basketweave') {
        const cell = stepL;
        for (let y = bInset, ry = 0; y < Win - bInset + cell; y += cell, ry++) {
          for (let x = bInset, rx = 0; x < Lin - bInset + cell; x += cell, rx++) {
            const horiz = (rx + ry) % 2 === 0;
            if (horiz) {
              svg += `<rect x="${(ox + x * scale).toFixed(1)}" y="${(oy + y * scale).toFixed(1)}" width="${(cell*scale - 1).toFixed(1)}" height="${(cell*scale/2 - 1).toFixed(1)}" fill="#D9CFC1" stroke="#5C564E" stroke-width="0.6"/>`;
              svg += `<rect x="${(ox + x * scale).toFixed(1)}" y="${(oy + (y + cell/2) * scale).toFixed(1)}" width="${(cell*scale - 1).toFixed(1)}" height="${(cell*scale/2 - 1).toFixed(1)}" fill="#CFC3B3" stroke="#5C564E" stroke-width="0.6"/>`;
            } else {
              svg += `<rect x="${(ox + x * scale).toFixed(1)}" y="${(oy + y * scale).toFixed(1)}" width="${(cell*scale/2 - 1).toFixed(1)}" height="${(cell*scale - 1).toFixed(1)}" fill="#DDD4C7" stroke="#5C564E" stroke-width="0.6"/>`;
              svg += `<rect x="${(ox + (x + cell/2) * scale).toFixed(1)}" y="${(oy + y * scale).toFixed(1)}" width="${(cell*scale/2 - 1).toFixed(1)}" height="${(cell*scale - 1).toFixed(1)}" fill="#C6BAA8" stroke="#5C564E" stroke-width="0.6"/>`;
            }
          }
        }
      } else {
        // True 2:1 90-degree Herringbone lattice (exact zero-overlap tiling)
        const u = pw; // supported units are 2:1, so 2u = pl
        const maxSteps = Math.ceil((Lin + Win) / u) + 4;
        for (let m = -maxSteps; m <= maxSteps; m++) {
          for (let n = -maxSteps; n <= maxSteps; n++) {
            const bx = bInset + (2 * m + n) * u;
            const by = bInset + (n - 2 * m) * u;
            if (bx > Lin + 2 * u || bx < -3 * u || by > Win + 2 * u || by < -3 * u) continue;
            svg += `<rect x="${(ox + bx * scale).toFixed(1)}" y="${(oy + by * scale).toFixed(1)}" width="${Math.max(2, 2 * u * scale - 1).toFixed(1)}" height="${Math.max(2, u * scale - 1).toFixed(1)}" fill="#D9CFC1" stroke="#5C564E" stroke-width="0.6"/>`;
            svg += `<rect x="${(ox + bx * scale).toFixed(1)}" y="${(oy + (by + u) * scale).toFixed(1)}" width="${Math.max(2, u * scale - 1).toFixed(1)}" height="${Math.max(2, 2 * u * scale - 1).toFixed(1)}" fill="#C5B9A7" stroke="#5C564E" stroke-width="0.6"/>`;
          }
        }
      }

      if (border) {
        svg += `<rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}" fill="none" stroke="#C84B31" stroke-width="${Math.max(4, pl * scale)}" opacity="0.85"/>`;
        svg += `<rect x="${innerX}" y="${innerY}" width="${innerW}" height="${innerH}" fill="none" stroke="#1E1C1A" stroke-width="1"/>`;
      }
      svg += `</g>`;
      svg += `<text x="${ox - 12}" y="${oy + drawH/2}" transform="rotate(-90 ${ox - 12} ${oy + drawH/2})" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="10" font-weight="700" fill="#FCFBF8">WIDTH: ${ES.fmtLen(Win)}</text>`;
      $('blueprintSvg').innerHTML = svg;

      const slopeFt = slopeDir === 'length' ? Lft : Wft;
      $('tapeMarks').innerHTML = `<span class="mark-pill">Patio: ${Lft}' × ${Wft}' (${areaSqFt} sq ft)</span><span class="mark-pill">Excavation Depth: ~7 3/8"</span><span class="mark-pill">Drainage Slope: ${ES.fmtShort(slopeFt * 0.25)} drop across the ${slopeFt} ft ${slopeDir} (1/4" per ft, away from structures)</span>` + (border ? `<span class="mark-pill">Border Course: ~${borderPavers} pavers (already included in the ${orderPavers} total)</span>` : '') + (patternSupported ? '' : `<span class="mark-pill">Warning: ${pattern} needs a 2:1 paver such as 4"x8"; ${pw}"x${pl}" is not supported, so no pattern is drawn and the count is an area estimate only</span>`);
      lastText = `Paver Patio Plan (${Lft}' × ${Wft}', ${pw}"×${pl}", ${pattern}):\nOrder Pavers: ${orderPavers} (+${wastePct}% waste)\nCrushed Gravel Base (4"): ${gravelTons.toFixed(1)} tons\nLeveling Sand (1"): ${sandBags} bags (0.5 cu ft)\nPolymeric Joint Sand: ${polyBags} bags`;

      renderCutRows('cutListBody', [
        ['Total Pavers to Order', `${orderPavers} pavers`, `${pw}" × ${pl}"`, patternSupported ? `${pattern} (+${wastePct}% cut waste), full area including the border footprint` : `Area estimate only (+${wastePct}%); ${pattern} is not supported for this non-2:1 size`],
        ['Soldier Course Border (part of total)', border ? `${borderPavers} of the ${orderPavers}` : 'None', border ? `${pl}" deep edge` : '—', border ? 'Already included in the total above - do not add it again. Order separately only if the border is a different colour, and reduce the field colour by this amount' : 'Toggle border to frame patio'],
        ['Crushed Stone Base (4")', `${gravelTons.toFixed(1)} tons`, '3/4" minus', 'Compact in 2" lifts with plate compactor'],
        ['Bedding + Polymeric Sand', `${sandBags} + ${polyBags} bags`, '1" screed bed', `${sandBags} coarse sand + ${polyBags} joint sand`]
      ]);
    }
    bindInputs(['ppLenFt', 'ppWidFt', 'ppSize', 'ppPattern', 'ppBorder', 'ppSlopeDir'], calc);
    bindExports('blueprintSvg', 'paver-patio-blueprint.svg', () => lastText);
    calc();
  }

  // Router
  document.addEventListener('DOMContentLoaded', () => {
    const tool = document.body.dataset.tool;
    const map = {
      'board-batten': initBoardBatten,
      'slat-wall': initSlatWall,
      'frame-molding': initFrameMolding,
      'gallery-wall': initGalleryWall,
      'wainscoting': initWainscoting,
      'shiplap': initShiplap,
      'tile-layout': initTileLayout,
      'fence-post': initFencePost,
      'deck-joist': initDeckJoist,
      'tv-curtain': initTvCurtain,
      'paver-patio': initPaverPatio
    };
    if (tool && map[tool]) map[tool]();
  });
})();
