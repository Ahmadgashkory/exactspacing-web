/* ExactSpacing — 11 Interactive Visual SVG Blueprint Engines */
(function () {
  const $ = id => document.getElementById(id);
  const val = (id, fb = 0) => { const el = $(id); return el ? (parseFloat(el.value) || fb) : fb; };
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

    function countOutletConflicts(centers) {
      const outlets = obstacles.filter(o => o.type === 'outlet');
      let hits = [];
      centers.forEach(b => {
        outlets.forEach(o => {
          if (b.right > o.left - 0.25 && b.left < o.left + o.width + 0.25) hits.push({ batten: b.idx, outlet: o.label });
        });
      });
      return hits;
    }

    function calc() {
      const W = Math.max(24, val('bbWidth', 144));
      const H = Math.max(36, val('bbHeight', 96));
      const bw = Math.max(0.75, val('bbBattenW', 2.5));
      const count = Math.max(2, Math.round(val('bbCount', 9)));
      const baseH = Math.max(0, val('bbBaseH', 5.5));
      const topH = Math.max(0, val('bbTopH', 3.5));
      const trimH = Math.min(H, Math.max(baseH + topH + 12, val('bbTrimH', 96)));
      const includeEdges = chk('bbEdges');

      if ($('bbWidthOut')) $('bbWidthOut').textContent = ES.fmtLen(W, true);
      if ($('bbHeightOut')) $('bbHeightOut').textContent = ES.fmtLen(H, true);
      if ($('bbCountOut')) $('bbCountOut').textContent = `${count} battens`;

      const lay = computeLayout(W, bw, count, includeEdges);
      const conflicts = countOutletConflicts(lay.centers);
      const battenRunH = Math.max(6, trimH - baseH - topH);

      // Suggest conflict-free count
      const alertEl = $('bbAlert');
      if (conflicts.length > 0) {
        let best = null;
        for (let delta = 1; delta <= 6; delta++) {
          for (const cand of [count + delta, count - delta]) {
            if (cand < 3 || cand > 30) continue;
            const test = computeLayout(W, bw, cand, includeEdges);
            if (test.clearGap >= 4 && countOutletConflicts(test.centers).length === 0) { best = cand; break; }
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

      const horizIn = (topH > 0 ? W : 0) + (baseH > 0 ? W : 0);
      const totalLinFt = (totalVertIn + horizIn) / 12;
      const boards8ft = Math.ceil((totalLinFt * 1.1) / 8);

      setKPI('kpiGap', ES.fmtShort(lay.clearGap), 'Edge-to-edge clear reveal');
      setKPI('kpiOC', ES.fmtShort(lay.oc), 'Center-to-center spacing');
      setKPI('kpiLen', ES.fmtShort(battenRunH), `${fullPieces} full + ${trimmedPieces.length} trimmed`);
      setKPI('kpiBoards', `${boards8ft} boards`, `8-ft stock (~${totalLinFt.toFixed(1)} lin ft +10%)`);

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
        ['Full-Height Vertical Battens', `${fullPieces} pcs`, ES.fmtShort(battenRunH), `1×${Math.round(bw + 0.5)} nominal (${ES.fmtShort(bw)} actual width)`]
      ];
      if (trimmedPieces.length) rows.push(['Trimmed Battens (Window/Door)', `${trimmedPieces.length} pcs`, trimmedPieces.map(x => ES.fmtShort(x)).join(', '), 'Cut around opening casing']);
      if (topH > 0) rows.push(['Top Header Rail', '1 run', ES.fmtLen(W), `Height ${ES.fmtShort(topH)} (miter or scarf joint if > 8 ft)`]);
      if (baseH > 0) rows.push(['Baseboard Trim', '1 run', ES.fmtLen(W), `Height ${ES.fmtShort(baseH)} (reuse existing if flush)`]);
      rows.push(['Recommended 8-ft Lumber Stock', `${boards8ft} boards`, '96" each', 'Includes 10% kerf & defect waste buffer']);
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
      const W = Math.max(24, val('swWidth', 120));
      const H = Math.max(36, val('swHeight', 96));
      const slatW = Math.max(0.5, val('swSlatW', 1.5));
      const targetGap = Math.max(0.125, val('swTargetGap', 0.75));
      const orient = $('swOrient') ? $('swOrient').value : 'vertical';
      const waste = Math.max(0, val('swWaste', 10));
      const felt = chk('swFelt');

      const span = orient === 'vertical' ? W : H;
      const slatLen = orient === 'vertical' ? H : W;
      const count = Math.max(2, Math.round((span + targetGap) / (slatW + targetGap)));
      const exactGap = (span - count * slatW) / Math.max(1, count - 1);
      const pitch = slatW + exactGap;
      const totalLinFt = (count * slatLen) / 12;
      const boards8ft = Math.ceil((totalLinFt * (1 + waste / 100)) / 8);
      const feltSheets = felt ? Math.ceil((W * H) / (48 * 96)) : 0;

      if ($('swWidthOut')) $('swWidthOut').textContent = ES.fmtLen(W, true);
      if ($('swHeightOut')) $('swHeightOut').textContent = ES.fmtLen(H, true);

      setKPI('kpiCount', `${count} slats`, `Span: ${ES.fmtLen(span)}`);
      setKPI('kpiGap', ES.fmtShort(exactGap), `Target was ${ES.fmtShort(targetGap)}`);
      setKPI('kpiPitch', ES.fmtShort(pitch), 'Center-to-center pitch');
      setKPI('kpiBoards', `${boards8ft} boards`, `8-ft stock (+${waste}% waste)`);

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
      $('tapeMarks').innerHTML = sampleMarks.map((m, i) => `<span class="mark-pill">#${i + 1}: ${ES.fmtShort(m)}</span>`).join('') + (marks.length > 24 ? `<span class="mark-pill">+ ${marks.length - 24} more (use spacer block ${ES.fmtShort(exactGap)})</span>` : '');
      lastText = `Wood Slat Wall Layout (${orient}, ${count} slats, Exact Gap ${ES.fmtShort(exactGap)}, Pitch ${ES.fmtShort(pitch)}):\n` + marks.map((m, i) => `Slat #${i + 1} Start: ${ES.fmtShort(m)}`).join('\n');

      const rows = [
        ['Wood Slats', `${count} pcs`, ES.fmtLen(slatLen), `${ES.fmtShort(slatW)} wide × ${orient}`],
        ['Spacer Block (Jig)', '2 pcs', ES.fmtShort(exactGap), 'Cut scrap wood to exact gap for fast nailing'],
        ['8-ft Lumber / Battens', `${boards8ft} boards`, '96" each', `${totalLinFt.toFixed(1)} net lin ft + ${waste}% waste`]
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
      const W = Math.max(36, val('fmWidth', 132));
      const H = Math.max(48, val('fmHeight', 96));
      const cols = Math.max(1, Math.min(8, Math.round(val('fmCols', 3))));
      const rowsMode = $('fmRows') ? $('fmRows').value : '2';
      const margin = Math.max(2, val('fmMargin', 4));
      const chairH = Math.max(24, val('fmChairH', 36));
      const baseH = Math.max(0, val('fmBaseH', 5.5));
      const crownH = Math.max(0, val('fmCrownH', 3.5));

      if ($('fmChairH')) {
        $('fmChairH').disabled = (rowsMode !== '2');
        $('fmChairH').style.opacity = (rowsMode !== '2') ? '0.45' : '1';
      }
      const boxW = (W - (cols + 1) * margin) / cols;
      const lowerH = rowsMode === '2' ? Math.max(8, chairH - baseH - 2 * margin) : 0;
      const upperH = rowsMode === '2' ? Math.max(12, (H - crownH) - (chairH + 2) - 2 * margin) : Math.max(16, (H - crownH) - baseH - 2 * margin);
      const totalBoxes = rowsMode === '2' ? cols * 2 : cols;

      const perimPerCol = rowsMode === '2' ? (2 * (boxW + upperH) + 2 * (boxW + lowerH)) : (2 * (boxW + upperH));
      const totalMoldingFt = (cols * perimPerCol) / 12;
      const sticks8ft = Math.ceil((totalMoldingFt * 1.15) / 8);

      if ($('fmWidthOut')) $('fmWidthOut').textContent = ES.fmtLen(W, true);
      if ($('fmHeightOut')) $('fmHeightOut').textContent = ES.fmtLen(H, true);

      setKPI('kpiBoxW', ES.fmtShort(boxW), `${cols} equal columns`);
      setKPI('kpiUpperH', ES.fmtShort(upperH), rowsMode === '2' ? `Lower box: ${ES.fmtShort(lowerH)}` : 'Single full-height row');
      setKPI('kpiTotalBoxes', `${totalBoxes} frames`, `Uniform ${ES.fmtShort(margin)} margin`);
      setKPI('kpiSticks', `${sticks8ft} sticks`, `8-ft molding (+15% miter waste)`);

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
        rows.push(['Chair Rail Trim', '1 run', ES.fmtLen(W), `Top edge at ${ES.fmtShort(chairH + 2)} from floor`]);
      }
      rows.push(['8-ft Panel Molding Sticks', `${sticks8ft} sticks`, '96" each', `${totalMoldingFt.toFixed(1)} net ft + 15% miter kerf allowance`]);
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
      const W = Math.max(48, val('gwWidth', 108));
      const H = Math.max(60, val('gwHeight', 96));
      const preset = $('gwPreset') ? $('gwPreset').value : 'grid6';
      const gap = Math.max(1, val('gwGap', 2.5));
      const eyeCenter = Math.max(42, val('gwCenterY', 58));
      const hookDrop = Math.max(0.25, val('gwHookDrop', 2));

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
      const W = Math.max(36, val('wcWidth', 144));
      const ceilH = Math.max(72, val('wcCeilH', 96));
      const ratioMode = $('wcRatio') ? $('wcRatio').value : 'third';
      const customH = Math.max(24, val('wcCustomH', 36));
      const wainH = ratioMode === 'third' ? Math.round((ceilH / 3) * 2) / 2 : ratioMode === 'twofifths' ? Math.round((ceilH * 0.4) * 2) / 2 : customH;
      const baseH = Math.max(2, val('wcBaseH', 5.5));
      const topRailH = Math.max(2, val('wcTopRailH', 3.5));
      const stileW = Math.max(1.5, val('wcStileW', 3.5));
      const panels = Math.max(2, Math.min(16, Math.round(val('wcPanels', 5))));

      const numStiles = panels + 1;
      const panelW = (W - numStiles * stileW) / panels;
      const panelH = Math.max(8, wainH - baseH - topRailH);
      const stileLinFt = (numStiles * panelH) / 12;
      const railLinFt = (W * 2) / 12;
      const boards8ft = Math.ceil(((stileLinFt + railLinFt) * 1.1) / 8);

      if ($('wcWidthOut')) $('wcWidthOut').textContent = ES.fmtLen(W, true);
      if ($('wcCeilOut')) $('wcCeilOut').textContent = ES.fmtLen(ceilH, true);

      setKPI('kpiWainH', ES.fmtShort(wainH), `${Math.round((wainH / ceilH) * 100)}% of ceiling height`);
      setKPI('kpiPanelW', ES.fmtShort(panelW), `${panels} equal recessed panels`);
      setKPI('kpiPanelH', ES.fmtShort(panelH), 'Stile cut length');
      setKPI('kpiBoards', `${boards8ft} boards`, '8-ft 1×4/1×6 MDF + cap rail');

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
      svg += `<rect x="${ox}" y="${yF(wainH)}" width="${drawW}" height="${topRailH * scale}" fill="#FCFBF8" stroke="#1E1C1A" stroke-width="1"/>`;
      svg += `<rect x="${ox - 2}" y="${yF(wainH + 1.2)}" width="${drawW + 4}" height="${Math.max(3, 1.2 * scale)}" fill="#D9822B"/>`;

      const marks = [];
      for (let i = 0; i < numStiles; i++) {
        const left = i * (stileW + panelW);
        marks.push({ i: i + 1, left, center: left + stileW / 2 });
        svg += `<rect x="${(ox + left * scale).toFixed(1)}" y="${yF(wainH - topRailH).toFixed(1)}" width="${(stileW * scale).toFixed(1)}" height="${(panelH * scale).toFixed(1)}" fill="#FCFBF8" stroke="#1E1C1A" stroke-width="1"/>`;
      }
      // First panel callout
      const px = ox + (stileW + panelW / 2) * scale, py = yF(baseH + panelH / 2);
      svg += `<text x="${px.toFixed(1)}" y="${py.toFixed(1)}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="10" font-weight="700" fill="#FCFBF8">${ES.fmtShort(panelW)}</text>`;
      $('blueprintSvg').innerHTML = svg;

      $('tapeMarks').innerHTML = marks.map(m => `<span class="mark-pill">Stile #${m.i}: ${ES.fmtShort(m.center)}</span>`).join('');
      lastText = `Wainscoting Layout (${ES.fmtLen(W)} wall, Chair Rail ${ES.fmtShort(wainH)}, ${panels} panels @ ${ES.fmtShort(panelW)}):\n` + marks.map(m => `Stile #${m.i} Center: ${ES.fmtShort(m.center)}`).join('\n');

      renderCutRows('cutListBody', [
        ['Vertical Stiles', `${numStiles} pcs`, ES.fmtShort(panelH), `${ES.fmtShort(stileW)} wide (1×4 nominal)`],
        ['Upper Rail + Chair Cap', '1 run each', ES.fmtLen(W), `Top cap sits at ${ES.fmtShort(wainH)} from floor`],
        ['Bottom Baseboard Rail', '1 run', ES.fmtLen(W), `${ES.fmtShort(baseH)} tall`],
        ['8-ft Trim Stock Needed', `${boards8ft} boards`, '96" each', 'Includes 10% cut waste']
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
      const W = Math.max(24, val('shWidth', 144));
      const H = Math.max(36, val('shHeight', 96));
      const plankW = Math.max(2.5, val('shPlankW', 5.5));
      const gap = Math.max(0, val('shGap', 0.125));
      const orient = $('shOrient') ? $('shOrient').value : 'horizontal';
      const autoCenter = chk('shCenter');

      const span = orient === 'horizontal' ? H : W;
      const runLen = orient === 'horizontal' ? W : H;
      const pitch = plankW + gap;
      const exactRows = span / pitch;
      const fullRows = Math.floor(exactRows);
      const rawRem = span - fullRows * pitch;

      let firstStrip = plankW, lastStrip = rawRem, totalRows = rawRem > 0.05 ? fullRows + 1 : fullRows;
      if (autoCenter && rawRem > 0.05 && rawRem < plankW * 0.45) {
        // Shift by half a plank to eliminate sliver
        const edgeStrip = (rawRem + plankW) / 2;
        firstStrip = edgeStrip;
        lastStrip = edgeStrip;
        totalRows = fullRows + 1;
      }

      const isSliver = lastStrip > 0.05 && lastStrip < 1.75;
      const alertEl = $('shAlert');
      if (isSliver) {
        alertEl.className = 'alert-box alert-danger';
        alertEl.innerHTML = `<div><strong>Sliver Cut Warning (${ES.fmtShort(lastStrip)}):</strong> Starting with a full plank leaves a thin ${ES.fmtShort(lastStrip)} strip at the end. Enable <strong>Auto-Center Layout</strong> to balance both edges cleanly.</div>`;
      } else {
        alertEl.className = 'alert-box alert-ok';
        alertEl.innerHTML = `<div><strong>Balanced Plank Layout:</strong> First edge is ${ES.fmtShort(firstStrip)} and last edge is ${ES.fmtShort(lastStrip)} — no ugly thin sliver strips.</div>`;
      }

      const sqFt = (W * H) / 144;
      const planks8ft = Math.ceil(((totalRows * runLen) / 96) * 1.12);

      if ($('shWidthOut')) $('shWidthOut').textContent = ES.fmtLen(W, true);
      if ($('shHeightOut')) $('shHeightOut').textContent = ES.fmtLen(H, true);

      setKPI('kpiRows', `${totalRows} courses`, `${orient} shiplap`);
      setKPI('kpiFirst', ES.fmtShort(firstStrip), 'Start edge rip width');
      setKPI('kpiLast', ES.fmtShort(lastStrip), isSliver ? 'Sliver alert!' : 'Clean finish strip');
      setKPI('kpiPlanks', `${planks8ft} planks`, `8-ft boards (${sqFt.toFixed(0)} sq ft +12%)`);

      const vbW = 760, vbH = 420, padX = 50, padTop = 56, padBot = 30;
      const scale = Math.min((vbW - padX * 2) / W, (vbH - padTop - padBot) / H);
      const drawW = W * scale, drawH = H * scale;
      const ox = (vbW - drawW) / 2, oy = padTop + (vbH - padTop - padBot - drawH) / 2;

      let svg = ES.drawRuler(ox, oy, drawW, W, '#FCFBF8');
      svg += `<rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}" fill="#1E1C1A" stroke="#FCFBF8" stroke-width="2"/>`;

      let cursor = 0;
      const marks = [];
      for (let i = 0; i < totalRows; i++) {
        const wStrip = i === 0 ? firstStrip : (i === totalRows - 1 && lastStrip > 0.05 ? lastStrip : plankW);
        marks.push({ n: i + 1, pos: cursor, w: wStrip });
        const fill = (i === totalRows - 1 && isSliver) ? '#EF4444' : '#FCFBF8';
        if (orient === 'horizontal') {
          const y = oy + drawH - (cursor + wStrip) * scale;
          svg += `<rect x="${ox.toFixed(1)}" y="${y.toFixed(1)}" width="${drawW.toFixed(1)}" height="${Math.max(1.5, wStrip * scale - 1).toFixed(1)}" fill="${fill}" stroke="#C8BCA6" stroke-width="0.6"/>`;
        } else {
          const x = ox + cursor * scale;
          svg += `<rect x="${x.toFixed(1)}" y="${oy.toFixed(1)}" width="${Math.max(1.5, wStrip * scale - 1).toFixed(1)}" height="${drawH.toFixed(1)}" fill="${fill}" stroke="#C8BCA6" stroke-width="0.6"/>`;
        }
        cursor += wStrip + gap;
      }
      $('blueprintSvg').innerHTML = svg;

      $('tapeMarks').innerHTML = marks.slice(0, 20).map(m => `<span class="mark-pill">Row ${m.n}: ${ES.fmtShort(m.pos)} (${ES.fmtShort(m.w)})</span>`).join('');
      lastText = `Shiplap Layout (${orient}, ${totalRows} courses, Gap ${ES.fmtShort(gap)}):\n` + marks.map(m => `Course #${m.n}: Start ${ES.fmtShort(m.pos)} — Width ${ES.fmtShort(m.w)}`).join('\n');

      renderCutRows('cutListBody', [
        ['First Course Rip', '1 row', ES.fmtShort(firstStrip), autoCenter ? 'Balanced starter strip' : 'Full factory plank'],
        ['Full-Width Courses', `${Math.max(0, totalRows - 2)} rows`, ES.fmtShort(plankW), `Reveal gap: ${ES.fmtShort(gap)} (nickel spacer)`],
        ['Final Course Rip', '1 row', ES.fmtShort(lastStrip), isSliver ? 'Warning: sliver cut!' : 'Clean final rip'],
        ['8-ft Shiplap Planks', `${planks8ft} boards`, '96" each', `${sqFt.toFixed(1)} sq ft net + 12% stagger waste`]
      ]);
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
      const W = Math.max(18, val('tlWidth', 60));
      const H = Math.max(18, val('tlHeight', 96));
      const tw = Math.max(2, val('tlTileW', 12));
      const th = Math.max(2, val('tlTileH', 6));
      const grout = Math.max(0.0625, val('tlGrout', 0.125));
      const pattern = $('tlPattern') ? $('tlPattern').value : 'brick';
      const centerMode = $('tlCenterMode') ? $('tlCenterMode').value : 'grout'; // 'grout' | 'tile'

      const pitchX = tw + grout, pitchY = th + grout;
      function edgeCut(span, pitch, tileDim, mode) {
        if (mode === 'grout') {
          const halfFull = Math.floor((span / 2) / pitch);
          const rem = (span / 2) - halfFull * pitch;
          return rem < 0.05 ? tileDim : rem;
        } else {
          const halfAfterCenter = (span / 2) - tileDim / 2 - grout;
          if (halfAfterCenter <= 0) return span / 2;
          const fullSide = Math.floor(halfAfterCenter / pitch);
          const rem = halfAfterCenter - fullSide * pitch;
          return rem < 0.05 ? tileDim : rem;
        }
      }

      const sideCut = edgeCut(W, pitchX, tw, centerMode);
      const topBotCut = edgeCut(H, pitchY, th, centerMode);
      const isSideSliver = sideCut < Math.min(2.5, tw * 0.25);
      const isVertSliver = topBotCut < Math.min(2, th * 0.25);

      const alertEl = $('tlAlert');
      if (isSideSliver || isVertSliver) {
        alertEl.className = 'alert-box alert-warn';
        alertEl.innerHTML = `<div><strong>Sliver Edge Cut Detected:</strong> ${isSideSliver ? `Left/Right cut is only ${ES.fmtShort(sideCut)}. ` : ''}${isVertSliver ? `Top/Bottom cut is ${ES.fmtShort(topBotCut)}. ` : ''}Try switching Centering Mode between <strong>Center on Grout</strong> and <strong>Center on Tile</strong>.</div>`;
      } else {
        alertEl.className = 'alert-box alert-ok';
        alertEl.innerHTML = `<div><strong>Optimal Balanced Cuts:</strong> Left/Right edge tiles are ${ES.fmtShort(sideCut)} and Top/Bottom cuts are ${ES.fmtShort(topBotCut)} — zero thin slivers.</div>`;
      }

      const sqFt = (W * H) / 144;
      const wastePct = pattern === 'brick' ? 12 : pattern === 'third' ? 15 : 10;
      const tilesNeeded = Math.ceil((W * H) / (pitchX * pitchY) * (1 + wastePct / 100));

      if ($('tlWidthOut')) $('tlWidthOut').textContent = ES.fmtLen(W, true);
      if ($('tlHeightOut')) $('tlHeightOut').textContent = ES.fmtLen(H, true);

      setKPI('kpiSideCut', ES.fmtShort(sideCut), 'Left & right edge tile');
      setKPI('kpiVertCut', ES.fmtShort(topBotCut), 'Top & bottom edge tile');
      setKPI('kpiTiles', `${tilesNeeded} tiles`, `Includes ${wastePct}% cut waste`);
      setKPI('kpiArea', ES.fmtArea(W * H), `Centerline X: ${ES.fmtShort(W / 2)}`);

      const vbW = 760, vbH = 430, padX = 50, padTop = 56, padBot = 30;
      const scale = Math.min((vbW - padX * 2) / W, (vbH - padTop - padBot) / H);
      const drawW = W * scale, drawH = H * scale;
      const ox = (vbW - drawW) / 2, oy = padTop + (vbH - padTop - padBot - drawH) / 2;

      let svg = ES.drawRuler(ox, oy, drawW, W, '#FCFBF8');
      svg += `<defs><clipPath id="tileClip"><rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}"/></clipPath></defs>`;
      svg += `<rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}" fill="#2F3735" stroke="#FCFBF8" stroke-width="2"/>`;
      svg += `<g clip-path="url(#tileClip)">`;

      const startY = centerMode === 'grout' ? (H / 2) % pitchY - pitchY : ((H / 2 - th / 2) % pitchY) - pitchY;
      let rowIdx = 0;
      for (let y = startY; y < H + pitchY; y += pitchY) {
        const offsetFrac = pattern === 'brick' ? (rowIdx % 2 === 1 ? 0.5 : 0) : pattern === 'third' ? ((rowIdx % 3) / 3) : 0;
        const baseStartX = centerMode === 'grout' ? (W / 2) % pitchX - pitchX : ((W / 2 - tw / 2) % pitchX) - pitchX;
        const startX = baseStartX - offsetFrac * pitchX;
        for (let x = startX; x < W + pitchX; x += pitchX) {
          const isEdge = x < 0.05 || (x + tw) > W - 0.05 || y < 0.05 || (y + th) > H - 0.05;
          const fill = isEdge ? ((isSideSliver || isVertSliver) ? '#F9A8A8' : '#E8DCC8') : '#FCFBF8';
          svg += `<rect x="${(ox + x * scale).toFixed(1)}" y="${(oy + y * scale).toFixed(1)}" width="${(tw * scale).toFixed(1)}" height="${(th * scale).toFixed(1)}" fill="${fill}" stroke="#3F4745" stroke-width="0.7"/>`;
        }
        rowIdx++;
      }
      svg += `</g>`;
      // Center laser lines
      svg += `<line x1="${ox + drawW/2}" y1="${oy}" x2="${ox + drawW/2}" y2="${oy + drawH}" stroke="#C84B31" stroke-width="1.6" stroke-dasharray="5,3"/>`;
      svg += `<line x1="${ox}" y1="${oy + drawH/2}" x2="${ox + drawW}" y2="${oy + drawH/2}" stroke="#C84B31" stroke-width="1.6" stroke-dasharray="5,3"/>`;
      $('blueprintSvg').innerHTML = svg;

      $('tapeMarks').innerHTML = `<span class="mark-pill">Vertical Centerline: ${ES.fmtShort(W / 2)}</span><span class="mark-pill">Horizontal Centerline: ${ES.fmtShort(H / 2)}</span><span class="mark-pill">Side Cut: ${ES.fmtShort(sideCut)}</span><span class="mark-pill">Top/Bottom Cut: ${ES.fmtShort(topBotCut)}</span>`;
      lastText = `Tile Centering Layout (${ES.fmtLen(W)} × ${ES.fmtLen(H)}, ${tw}"×${th}" tile, ${pattern}, ${centerMode}):\nVertical Laser Line: ${ES.fmtShort(W/2)}\nHorizontal Laser Line: ${ES.fmtShort(H/2)}\nLeft/Right Edge Cut: ${ES.fmtShort(sideCut)}\nTop/Bottom Edge Cut: ${ES.fmtShort(topBotCut)}\nTotal Tiles (+${wastePct}%): ${tilesNeeded}`;

      renderCutRows('cutListBody', [
        ['Total Tiles to Order', `${tilesNeeded} tiles`, `${tw}" × ${th}"`, `Includes ${wastePct}% breakage & cut waste`],
        ['Left & Right Edge Cuts', 'Balanced', ES.fmtShort(sideCut), isSideSliver ? 'Consider switching centering mode' : 'Clean pro-grade cut'],
        ['Top & Bottom Edge Cuts', 'Balanced', ES.fmtShort(topBotCut), isVertSliver ? 'Consider shifting horizontal line' : 'Clean pro-grade cut'],
        ['Grout Joint Width', ES.fmtShort(grout), pattern, `${sqFt.toFixed(1)} sq ft net coverage`]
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
      const runFt = Math.max(8, val('fpRunFt', 60));
      const runIn = runFt * 12;
      const maxSpanFt = Math.max(4, Math.min(10, val('fpMaxSpan', 8)));
      const fenceH = Math.max(36, val('fpHeight', 72));
      const postW = val('fpPostW', 3.5);
      const picketW = Math.max(2.5, val('fpPicketW', 5.5));
      const picketGap = Math.max(0, val('fpGap', 0.25));

      const sections = Math.ceil(runFt / maxSpanFt);
      const posts = sections + 1;
      const exactSpanIn = runIn / sections;
      const pickets = Math.ceil((runIn + picketGap) / (picketW + picketGap));
      const railsPerSec = fenceH >= 60 ? 3 : 2;
      const totalRails = sections * railsPerSec;
      const concreteBags = posts * 2;

      if ($('fpRunOut')) $('fpRunOut').textContent = `${runFt} ft (${ES.fmtLen(runIn)})`;

      setKPI('kpiPosts', `${posts} posts`, `${sections} equal bays`);
      setKPI('kpiSpan', ES.fmtLen(exactSpanIn, true), 'Equal post center-to-center');
      setKPI('kpiPickets', `${pickets} pickets`, `${ES.fmtShort(picketW)} wide + ${ES.fmtShort(picketGap)} gap`);
      setKPI('kpiConcrete', `${concreteBags} bags`, '50-lb fast-setting concrete');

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
        svg += `<rect x="${(px - 10).toFixed(1)}" y="${groundY}" width="20" height="58" rx="4" fill="#8C8C88" opacity="0.85"/>`;
        svg += `<rect x="${(px - 5).toFixed(1)}" y="${(oy - 10).toFixed(1)}" width="10" height="${bayDrawH + 62}" fill="#7F5539" stroke="#1E1C1A" stroke-width="1.2"/>`;
        svg += `<text x="${px.toFixed(1)}" y="${groundY + 70}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="9" font-weight="700" fill="#FCFBF8">P${i + 1}</text>`;
      }
      $('blueprintSvg').innerHTML = svg;

      $('tapeMarks').innerHTML = marks.map(m => `<span class="mark-pill">Post #${m.n}: ${ES.fmtLen(m.pos, true)}</span>`).join('');
      lastText = `Fence Post Layout (${runFt} ft run, ${sections} equal spans @ ${ES.fmtLen(exactSpanIn, true)}):\n` + marks.map(m => `Post #${m.n}: ${ES.fmtLen(m.pos, true)}`).join('\n');

      renderCutRows('cutListBody', [
        ['Fence Posts (4×4)', `${posts} posts`, `${Math.round(fenceH / 12 + 2)} ft`, 'Set 24"–30" deep below frost line'],
        ['Horizontal Rails (2×4)', `${totalRails} rails`, `${maxSpanFt} ft`, `${railsPerSec} rails per bay`],
        ['Fence Pickets', `${Math.ceil(pickets * 1.05)} pickets`, ES.fmtShort(fenceH), `${pickets} net + 5% spare boards`],
        ['Concrete Mix (50-lb)', `${concreteBags} bags`, '2 bags/post', 'Add gravel at footing base for drainage']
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
      const Wft = Math.max(6, val('djWidthFt', 16));
      const Dft = Math.max(4, val('djDepthFt', 12));
      const Win = Wft * 12, Din = Dft * 12;
      const oc = val('djOC', 16); // 12, 16, 24
      const boardW = val('djBoardW', 5.5);
      const gap = val('djGap', 0.1875);

      const joistMarks = [0];
      for (let x = oc; x < Win - 1.5; x += oc) joistMarks.push(x);
      joistMarks.push(Win - 1.5);
      const joistCount = joistMarks.length;

      const boardPitch = boardW + gap;
      const fullBoards = Math.floor(Din / boardPitch);
      const lastBoardW = Din - fullBoards * boardPitch;
      const totalBoards = lastBoardW > 0.2 ? fullBoards + 1 : fullBoards;
      const hangers = Math.max(0, joistCount - 2);

      if ($('djWidthOut')) $('djWidthOut').textContent = `${Wft} ft (${ES.fmtLen(Win)})`;
      if ($('djDepthOut')) $('djDepthOut').textContent = `${Dft} ft (${ES.fmtLen(Din)})`;

      setKPI('kpiJoists', `${joistCount} joists`, `${oc}" On-Center (OC)`);
      setKPI('kpiHangers', `${hangers} hangers`, 'Plus 2 rim/end joists');
      setKPI('kpiDeckBoards', `${totalBoards} rows`, `${ES.fmtShort(boardW)} wide + ${ES.fmtShort(gap)} gap`);
      setKPI('kpiLastBoard', lastBoardW > 0.2 ? ES.fmtShort(lastBoardW) : ES.fmtShort(boardW), lastBoardW > 0.2 && lastBoardW < 2 ? 'Narrow final rip!' : 'Clean ledger edge');

      const vbW = 760, vbH = 420, padX = 50, padTop = 58, padBot = 30;
      const scale = Math.min((vbW - padX * 2) / Win, (vbH - padTop - padBot) / Din);
      const drawW = Win * scale, drawH = Din * scale;
      const ox = (vbW - drawW) / 2, oy = padTop + (vbH - padTop - padBot - drawH) / 2;

      let svg = ES.drawRuler(ox, oy, drawW, Win, '#FCFBF8');
      // Ledger board at top
      svg += `<rect x="${ox}" y="${oy - 4}" width="${drawW}" height="8" fill="#C84B31"/><text x="${ox + drawW/2}" y="${oy + 16}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="9.5" font-weight="700" fill="#FBEAE6">HOUSE LEDGER BOARD</text>`;
      // Deck outline
      svg += `<rect x="${ox}" y="${oy}" width="${drawW}" height="${drawH}" fill="rgba(255,255,255,0.06)" stroke="#FCFBF8" stroke-width="2"/>`;
      // Decking lines faint
      for (let r = 1; r < totalBoards; r++) {
        const y = oy + (r * boardPitch) * scale;
        if (y < oy + drawH) svg += `<line x1="${ox}" y1="${y.toFixed(1)}" x2="${ox + drawW}" y2="${y.toFixed(1)}" stroke="#FCFBF8" stroke-width="0.45" opacity="0.35"/>`;
      }
      // Beam line at 80% depth
      const beamY = oy + drawH * 0.82;
      svg += `<rect x="${ox}" y="${beamY - 5}" width="${drawW}" height="10" fill="#D9822B" opacity="0.85"/>`;
      // Joists
      joistMarks.forEach((m, i) => {
        const jx = ox + m * scale;
        svg += `<rect x="${jx.toFixed(1)}" y="${oy.toFixed(1)}" width="${Math.max(2.5, 1.5 * scale).toFixed(1)}" height="${drawH.toFixed(1)}" fill="#FCFBF8" stroke="#1E1C1A" stroke-width="0.6"/>`;
      });
      svg += `<text x="${ox - 12}" y="${oy + drawH/2}" transform="rotate(-90 ${ox - 12} ${oy + drawH/2})" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="10" font-weight="700" fill="#FCFBF8">DEPTH: ${ES.fmtLen(Din)}</text>`;
      $('blueprintSvg').innerHTML = svg;

      $('tapeMarks').innerHTML = joistMarks.map((m, i) => `<span class="mark-pill">J${i + 1}: ${ES.fmtShort(m)}</span>`).join('');
      lastText = `Deck Ledger Joist Layout (${Wft}' × ${Dft}', ${oc}" OC):\n` + joistMarks.map((m, i) => `Joist #${i + 1}: ${ES.fmtShort(m)}`).join('\n');

      renderCutRows('cutListBody', [
        ['Field & Rim Joists (2×8/2×10)', `${joistCount} joists`, `${Dft} ft`, `Spaced ${oc}" OC`],
        ['Ledger + Front Rim Board', '2 boards', `${Wft} ft`, 'Match joist depth + flashing tape'],
        ['Joist Hangers', `${hangers} hangers`, '1.5" face-mount', 'Use structural hanger nails/screws'],
        ['Decking Boards (5/4×6)', `${Math.ceil(totalBoards * 1.1)} boards`, `${Wft} ft`, `${totalBoards} rows + 10% trim/waste`]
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
      const ceilH = Math.max(84, val('tcCeilH', 96));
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
      const spaceAbove = Math.max(0, ceilH - winTop);
      const rodY = Math.min(ceilH - 2, winTop + Math.max(4, Math.min(8, spaceAbove * 0.6)));
      const rodW = winW + rodExtend * 2;
      const recCurtain = rodY <= 85 ? '84"' : rodY <= 97 ? '96"' : '108"';

      setKPI('kpiTvCenter', ES.fmtShort(tvCenter), `Bottom edge: ${ES.fmtShort(tvBottom)}`);
      setKPI('kpiTvDist', ES.getUnit() === 'metric' ? `${(idealDistFt * 0.3048).toFixed(2)} m` : `${idealDistFt.toFixed(1)} ft`, `${tvDiag}" 4K optimal seating`);
      setKPI('kpiRodY', ES.fmtShort(rodY), `${ES.fmtShort(rodY - winTop)} above window`);
      setKPI('kpiRodW', ES.fmtShort(rodW), `Use ${recCurtain} curtain panels`);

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
        ['Curtain Panel Length', recCurtain, '2× fullness', 'Kiss-the-floor drape (~1/2" clearance)']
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
      const Lft = Math.max(6, val('ppLenFt', 14));
      const Wft = Math.max(6, val('ppWidFt', 10));
      const Lin = Lft * 12, Win = Wft * 12;
      const sizeStr = $('ppSize') ? $('ppSize').value : '4x8';
      const [pw, pl] = sizeStr.split('x').map(Number);
      const pattern = $('ppPattern') ? $('ppPattern').value : 'running';
      const border = chk('ppBorder');

      const areaSqFt = Lft * Wft;
      const paverAreaSqIn = pw * pl;
      const wastePct = pattern === 'herringbone' ? 12 : pattern === 'basketweave' ? 8 : 7;
      const netPavers = Math.ceil((Lin * Win) / paverAreaSqIn);
      const orderPavers = Math.ceil(netPavers * (1 + wastePct / 100));
      const borderPavers = border ? Math.ceil((2 * (Lin + Win)) / pw) : 0;

      // Base materials (4" compacted crushed stone + 1" bedding sand)
      const gravelTons = ((areaSqFt * (4 / 12)) / 27) * 1.45;
      const sandBags = Math.ceil((areaSqFt * (1 / 12)) / 0.5);
      const polyBags = Math.ceil(areaSqFt / 65);

      if ($('ppLenOut')) $('ppLenOut').textContent = `${Lft} ft (${ES.fmtLen(Lin)})`;
      if ($('ppWidOut')) $('ppWidOut').textContent = `${Wft} ft (${ES.fmtLen(Win)})`;

      setKPI('kpiPavers', `${orderPavers} pavers`, `${netPavers} net + ${wastePct}% waste`);
      setKPI('kpiArea', ES.fmtArea(Lin * Win), `${ES.fmtShort(pw)} × ${ES.fmtShort(pl)} ${pattern}`);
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
      const stepL = Math.max(pl, Lin / 26), stepW = Math.max(pw, Win / 26);

      if (pattern === 'running') {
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
        const u = Math.max(pw, Lin / 26);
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

      $('tapeMarks').innerHTML = `<span class="mark-pill">Patio: ${Lft}' × ${Wft}' (${areaSqFt} sq ft)</span><span class="mark-pill">Excavation Depth: ~7 3/8"</span><span class="mark-pill">Drainage Slope: ${ES.fmtShort(Lft * 0.25)} drop</span>` + (border ? `<span class="mark-pill">Border Course: ~${borderPavers} pavers</span>` : '');
      lastText = `Paver Patio Plan (${Lft}' × ${Wft}', ${pw}"×${pl}", ${pattern}):\nOrder Pavers: ${orderPavers} (+${wastePct}% waste)\nCrushed Gravel Base (4"): ${gravelTons.toFixed(1)} tons\nLeveling Sand (1"): ${sandBags} bags (0.5 cu ft)\nPolymeric Joint Sand: ${polyBags} bags`;

      renderCutRows('cutListBody', [
        ['Field & Cut Pavers', `${orderPavers} pavers`, `${pw}" × ${pl}"`, `${pattern} (+${wastePct}% cut waste)`],
        ['Soldier Course Border', border ? `${borderPavers} pavers` : 'None', border ? `${pl}" deep edge` : '—', border ? 'Included in perimeter visual' : 'Toggle border to frame patio'],
        ['Crushed Stone Base (4")', `${gravelTons.toFixed(1)} tons`, '3/4" minus', 'Compact in 2" lifts with plate compactor'],
        ['Bedding + Polymeric Sand', `${sandBags} + ${polyBags} bags`, '1" screed bed', `${sandBags} coarse sand + ${polyBags} joint sand`]
      ]);
    }
    bindInputs(['ppLenFt', 'ppWidFt', 'ppSize', 'ppPattern', 'ppBorder'], calc);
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
