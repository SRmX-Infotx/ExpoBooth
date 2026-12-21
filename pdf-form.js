/* =====================================================================
   Formato PDF "Solicitud de Vacaciones" (A4) generado con pdf-lib.
   Las coordenadas se tomaron del formato original (en px de una imagen
   de 1320 px de ancho) y se convierten a puntos PDF con X() y Y().
   Incluye campos de firma digital para Empleado, Jefe directo y RH.
   ===================================================================== */
(function () {
  const PAGE_W = 595.28, PAGE_H = 841.89;
  const SCALE = PAGE_W / 1320;
  const X = px => px * SCALE;            // px de la plantilla → pt
  const Y = px => PAGE_H - px * SCALE;   // y medida desde arriba

  // pdf-lib se carga solo cuando se necesita (y queda en caché offline)
  let libPromise = null;
  function loadLib() {
    if (window.PDFLib) return Promise.resolve(window.PDFLib);
    if (!libPromise) {
      libPromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'vendor/pdf-lib.min.js';
        s.onload = () => resolve(window.PDFLib);
        s.onerror = () => { libPromise = null; reject(new Error('No se pudo cargar pdf-lib')); };
        document.head.appendChild(s);
      });
    }
    return libPromise;
  }

  /**
   * d = { cfg, logo, name, department, manager, position, hireDate, seniority,
   *       contractDays, start, end, back, days, note, signDate }
   * Devuelve Uint8Array con el PDF.
   */
  async function build(d) {
    const { PDFDocument, StandardFonts, rgb, PDFName, PDFString } = await loadLib();
    const cfg = d.cfg;
    const doc = await PDFDocument.create();
    doc.setTitle(`${cfg.code} ${cfg.title}`);
    doc.setAuthor(d.name || '');
    doc.setCreator('Control de Vacaciones');
    const page = doc.addPage([PAGE_W, PAGE_H]);
    const reg = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const black = rgb(0, 0, 0), gray = rgb(0.85, 0.85, 0.85);

    // ---------- utilidades de dibujo ----------
    const charset = new Set(reg.getCharacterSet());
    const safe = s => Array.from(String(s ?? '')).map(c => charset.has(c.codePointAt(0)) ? c : '?').join('');
    const text = (s, x, y, { font = reg, size = 10 } = {}) => page.drawText(safe(s), { x, y, size, font, color: black });
    const line = (x1, y1, x2, y2, thickness = 0.6) =>
      page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness, color: black });
    const box = (x, y, w, h, fill) =>
      page.drawRectangle({ x, y, width: w, height: h, borderColor: black, borderWidth: 0.8, color: fill });
    const width = (s, font, size) => font.widthOfTextAtSize(safe(s), size);
    const fitSize = (s, font, size, maxW) => { while (size > 6 && width(s, font, size) > maxW) size -= 0.5; return size; };
    const centered = (s, x1, x2, y, size = 9.5) => text(s, x1 + (x2 - x1 - width(s, reg, size)) / 2, y, { size });
    function wrap(s, font, size, maxW, firstW = maxW) {
      const out = []; let cur = '';
      for (const w of safe(s).split(/\s+/).filter(Boolean)) {
        const limit = out.length ? maxW : firstW;
        const tryS = cur ? cur + ' ' + w : w;
        if (cur && font.widthOfTextAtSize(tryS, size) > limit) { out.push(cur); cur = w; } else cur = tryS;
      }
      if (cur) out.push(cur);
      return out;
    }
    // Título en versalitas: minúsculas → mayúsculas más pequeñas
    function smallCaps(s, x, y, size, maxW) {
      const parts = Array.from(safe(s)).map(c => {
        const small = c !== c.toUpperCase();
        return { c: c.toUpperCase(), k: small ? 0.78 : 1 };
      });
      const total = sz => parts.reduce((a, p) => a + bold.widthOfTextAtSize(p.c, sz * p.k), 0);
      while (size > 7 && total(size) > maxW) size -= 0.5;
      for (const p of parts) { page.drawText(p.c, { x, y, size: size * p.k, font: bold, color: black }); x += bold.widthOfTextAtSize(p.c, size * p.k); }
    }

    // ---------- Encabezado ----------
    const hx1 = X(132), hx2 = X(1186), top = Y(93), bot = Y(165), mid = Y(128);
    const c1 = X(628), c2 = X(723), c3 = X(815), c4 = X(907);
    box(hx1, bot, hx2 - hx1, top - bot);
    line(c1, top, c1, bot, 0.8); line(c4, top, c4, bot, 0.8);
    line(c1, mid, c4, mid, 0.8); line(c2, top, c2, bot, 0.8); line(c3, mid, c3, bot, 0.8);
    const row1 = mid + (top - mid) / 2 - 3.3, row2 = bot + (mid - bot) / 2 - 3.3;
    centered(cfg.area, c1, c2, row1); centered(cfg.department, c2, c4, row1);
    centered(cfg.date, c1, c2, row2); centered(cfg.version, c2, c3, row2); centered(cfg.initials, c3, c4, row2);
    smallCaps(`${cfg.code} ${cfg.title}`, hx1 + 5, (top + bot) / 2 - 4.5, 12.5, c1 - hx1 - 10);

    if (d.logo) {
      try {
        const bytes = Uint8Array.from(atob(d.logo.split(',')[1]), ch => ch.charCodeAt(0));
        const img = d.logo.startsWith('data:image/png') ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
        const maxW = hx2 - c4 - 8, maxH = top - bot - 6;
        const k = Math.min(maxW / img.width, maxH / img.height);
        const w = img.width * k, h = img.height * k;
        page.drawImage(img, { x: c4 + (hx2 - c4 - w) / 2, y: bot + (top - bot - h) / 2, width: w, height: h });
      } catch (e) { /* logo inválido: se omite */ }
    }

    // ---------- Datos del solicitante ----------
    text('Datos del Solicitante:', X(132), Y(250), { font: bold, size: 10.5 });
    function field(label, value, yLine, xLabel = X(145), xEnd = X(1186), font = reg) {
      text(label, xLabel, yLine + 3, { font, size: 10 });
      const lx = xLabel + width(label, font, 10) + 6;
      line(lx, yLine, xEnd, yLine);
      const sz = fitSize(value, reg, 12, xEnd - lx - 6);
      text(value, lx + 4, yLine + 3, { size: sz });
    }
    field('Nombre del Empleado:', d.name, Y(315));
    field('Departamento:', d.department, Y(370));
    field('Jefe directo:', d.manager, Y(430));
    field('Cargo / Puesto:', d.position, Y(490));
    field('Fecha de Ingreso:', d.hireDate, Y(554), X(145), X(658));
    field('Años de antigüedad:', d.seniority, Y(554), X(672), X(1186));
    field('Días de vacaciones correspondientes por contrato en base a los años de antigüedad:', d.contractDays, Y(632), X(145), X(1186), bold);

    // ---------- Periodo solicitado ----------
    text('Periodo Vacacional Solicitado:', X(132), Y(716), { font: bold, size: 10.5 });
    const tx = [X(132), X(396), X(628), X(969), X(1186)], ty = [Y(744), Y(790), Y(837)];
    const cells = [['Fecha de Inicio:', d.start, 'Fecha de Finalización:', d.end],
                   ['Inicio de labores:', d.back, 'Días Solicitados:', d.days]];
    for (let r = 0; r < 2; r++) {
      const h = ty[r] - ty[r + 1];
      for (let c = 0; c < 4; c++) {
        box(tx[c], ty[r + 1], tx[c + 1] - tx[c], h, c % 2 === 0 ? gray : undefined);
        const isLabel = c % 2 === 0, size = isLabel ? 10 : fitSize(cells[r][c], reg, 12, tx[c + 1] - tx[c] - 10);
        text(cells[r][c], tx[c] + 6, ty[r + 1] + h / 2 - (isLabel ? 3.5 : 4.5), { size });
      }
    }

    // ---------- Nota ----------
    text('Nota:', X(145), Y(913) + 3, { size: 10 });
    line(X(224), Y(913), X(1186), Y(913));
    if (d.note) {
      const maxW = X(1186) - X(224) - 8;
      let note = safe(d.note), size = fitSize(note, reg, 11, maxW);
      while (width(note, reg, size) > maxW && note.length > 1) note = note.slice(0, -2) + '…';
      text(note, X(224) + 4, Y(913) + 3, { size });
    }

    // ---------- Texto legal ----------
    let y = Y(968);
    for (const l of wrap(cfg.legal, reg, 10.5, X(1186) - X(132))) { text(l, X(132), y, { size: 10.5 }); y -= 13.5; }

    // ---------- Firmas ----------
    const form = doc.getForm();
    function signatureField(name, x1, y1, x2, y2) {
      const widget = doc.context.obj({ Type: 'Annot', Subtype: 'Widget', FT: 'Sig', Rect: [x1, y1, x2, y2], F: 4, P: page.ref });
      widget.set(PDFName.of('T'), PDFString.of(name));
      const ref = doc.context.register(widget);
      page.node.addAnnot(ref);
      form.acroForm.addField(ref);
    }
    const signRows = [
      ['Firma del Empleado:', Y(1208), 'Firma Empleado', d.signDate],
      ['Firma Jefe Directo:', Y(1326), 'Firma Jefe Directo', ''],
      ['Firma Recursos Humanos:', Y(1444), 'Firma Recursos Humanos', '']
    ];
    for (const [label, yl, fieldName, date] of signRows) {
      text(label, X(145), yl + 8, { font: bold, size: 10.5 });
      line(X(426), yl, X(814), yl);
      signatureField(fieldName, X(426), yl + 1, X(814), yl + 42);
      text('Fecha:', X(826), yl + 3, { size: 10.5 });
      line(X(920), yl, X(1186), yl);
      if (date) text(date, X(920) + 4, yl + 3, { size: 12 });
      else {
        const f = form.createTextField(`Fecha ${fieldName.replace('Firma ', '')}`);
        f.addToPage(page, { x: X(920) + 2, y: yl + 1, width: X(1186) - X(920) - 4, height: 16, borderWidth: 0, font: reg });
        f.setFontSize(12);
      }
    }

    // ---------- Políticas ----------
    const pSize = 11, pTitleW = width(cfg.policiesTitle, bold, pSize) + 4, pMax = X(1186) - X(132);
    y = Y(1618);
    text(cfg.policiesTitle, X(132), y, { font: bold, size: pSize });
    wrap(cfg.policies, reg, pSize, pMax, pMax - pTitleW).forEach((l, i) => {
      text(l, X(132) + (i === 0 ? pTitleW : 0), y, { size: pSize }); y -= 14.5;
    });

    // ---------- Pie de página ----------
    line(X(130), Y(1706), X(1188), Y(1706), 0.9);
    text(cfg.footerLeft, X(132), Y(1738), { size: 9 });
    text('Page 1/1', X(1186) - width('Page 1/1', reg, 9), Y(1738), { size: 9 });

    return doc.save();
  }

  window.VacationPDF = { build, loadLib };
})();
