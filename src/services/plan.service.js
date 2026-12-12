// PDF and Word output of the course Teaching Plan (follows the department's existing Word format).
import PDF from 'pdfkit';
import * as d from 'docx';
import fs from 'fs';
import path from 'path';
import { ASSET_DIR } from '../config/env.js';
import { mark, banner } from './brand.js';

const seal = () => {
  try {
    return fs.readFileSync(path.join(ASSET_DIR, 'seal.png'));
  } catch {
    return null;
  }
};

const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const dm = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  return m ? `${+m[3]} ${MONTHS[+m[2] - 1]}` : '';
};
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
const dms = (iso) => dm(iso).replace(/^(\d+) (\w{3})\w*/, '$1 $2');
const roman = (n) => ROMAN[n] || String(n + 1);
const bullet = (t) => '\u2022 ' + t;
const COLLEGE = 'SANGAMESHWAR COLLEGE, SOLAPUR';

// Everything both formats need, as plain text, so PDF and Word always match.
export function model(x) {
  const n = x.cos.length,
    nums = (a) => a.cos.filter((i) => i <= n).map((i) => `CO ${i}`).join(' ');
  return {
    head: [COLLEGE, 'AUTONOMOUS', `DEPARTMENT OF ${x.department.toUpperCase()}`, `TEACHING PLAN FOR THE ACADEMIC YEAR ${x.academicYear || ''}`.trim()],
    info: [
      [`Name of the Faculty:   ${x.faculty}`],
      [`Course Title:  ${x.courseTitle}`, `Programme:  ${x.programme}    Semester:  ${x.semester}`],
      [`Subject Code: ${x.code}`, `No. of Credits:  ${x.credits}`],
      [`Contact Hours per Week: ${x.contactHours}`, `Total Contact Hours: ${x.totalHours}`],
      ...Object.entries(x.extra || {}).map(([k, v]) => [`${k}: ${v}`]),
    ],
    los: x.los.map((t, i) => [`LO${i + 1}:`, t]),
    co: x.cos.map((c, i) => [`CO ${i + 1}`, c.description, c.bloom]),
    methods: x.methods.map(bullet),
    units: x.units.map((u, i) => [
      roman(i),
      u.topic,
      u.hours,
      dms(u.from),
      dms(u.to),
      u.aids.map(bullet).join('\n'),
    ]),
    assess: x.assess.map((a) => [a.type, a.mode, String(a.weight || '').replace(/\s*best\s*(of\s*)?\d+/gi, '').trim(), nums(a)]),
    resources: x.resources.map(bullet),
    foot: ['Head of Department', x.department, 'Sangameshwar College, Solapur'],
  };
}
const S = {
  co: ['CO Code', 'Course Outcome Description', 'Blooms Level'],
  unit: ['Unit', 'Topic', 'Hours Required', ['Duration for unit completion', 'From', 'To'], 'Teaching Aids/ Resources'],
  as: ['Assessment Type', 'Mode', 'Weightage of Marks', 'CO Covered'],
};
const W = { co: [16, 58, 26], unit: [7, 31, 14, 13, 13, 22], as: [25, 20, 25, 30] };
const H = {
  lo: ['1. Learning Objectives: Students will able:', '(Clearly mention what the course aims to achieve)'],
  co: ['2. Course Outcomes (COs)', '(Specify what students will be able to do at the end of the course)'],
  tm: ['3. Teaching Methodology', '(Specify methods and tools used to deliver content effectively)'],
  un: ['4. Unit-wise Teaching Plan:'],
  as: ['5. Assessment Methods:'],
  lr: ['6. Learning Resources'],
};

export function planPdf(x, out) {
  const m = model(x),
    M = { l: 72, r: 45, t: 45, b: 50 },
    doc = new PDF({ size: 'A4', margins: { top: M.t, bottom: M.b, left: M.l, right: M.r }, info: { Title: 'Teaching Plan' } }),
    PW = 595.5 - M.l - M.r,
    LIM = doc.page.height - M.b;
  doc.pipe(out);
  mark(doc);
  // Marathi/Hindi (Devanagari) text uses Noto Sans Devanagari; Latin text stays Times.
  for (const [n, k] of [['Deva', 400], ['DevaB', 700]]) {
    try {
      doc.registerFont(n, path.join(ASSET_DIR, 'fonts', `deva-${k}.ttf`));
    } catch {}
  }
  const DV = /[\u0900-\u097F\u200c\u200d]/,
    runsOf = (t, font, size) => [DV.test(t) ? { t, f: font.includes('Bold') ? 'DevaB' : 'Deva', s: size - 1 } : { t, f: font, s: size }];
  const ht = (t, wd, font = 'Times-Roman', size = 12, bf) =>
    String(t ?? '')
      .split('\n')
      .reduce((h, ln, k) => {
        const f = k === 0 && bf ? 'Times-Bold' : font;
        DV.test(ln) ? doc.font(f.includes('Bold') ? 'DevaB' : 'Deva').fontSize(size - 1) : doc.font(f).fontSize(size);
        return h + doc.heightOfString(ln || ' ', { width: wd });
      }, 0);
  const put = (t, x, y, wd, font = 'Times-Roman', size = 12, o = {}, pre, bf) => {
    let yy = y;
    String(t ?? '')
      .split('\n')
      .forEach((ln, k) => {
        const rs = [...(k === 0 && pre ? [{ t: pre, f: 'Times-Bold', s: size }] : []), ...runsOf(ln, k === 0 && bf ? 'Times-Bold' : font, size)];
        rs.forEach((r, i) => doc.font(r.f).fontSize(r.s).text(r.t || ' ', i ? undefined : x, i ? undefined : yy, { width: wd, continued: i < rs.length - 1, ...o }));
        yy = doc.y;
      });
  };
  const room = (h) => doc.y + h > LIM && doc.addPage();
  const line = (t, font = 'Times-Roman', size = 12, o = {}) => {
    room(ht(t, PW, font, size));
    put(t, M.l, doc.y, PW, font, size, o);
  };
  banner(doc, m.head.map((t, i) => [t, 'Times-Bold', i === 0 ? 16 : 12]), M.l, PW);
  doc.moveDown(1);
  m.info.forEach(([a, b]) => {
    const y = doc.y,
      wa = b ? PW * 0.55 : PW;
    put(a, M.l, y, wa, 'Times-Bold');
    const ya = doc.y;
    if (b) {
      put(b, M.l + PW * 0.57, y, PW * 0.43, 'Times-Bold');
      doc.y = Math.max(ya, doc.y);
    }
  });
  doc.moveDown(0.8);
  const head = (a) => {
    room(60);
    line(a[0], 'Times-Bold');
    a[1] && line(a[1], a[0].startsWith('2') || a[0].startsWith('3') ? 'Times-Italic' : 'Times-Roman', 12);
  };
  const table = (cols, widths, head, rows, boldFirst, bf, o = {}) => {
    const w = widths.map((p) => (PW * p) / 100),
      P = 4;
    const draw = (cells, bold, gk) => {
      const fo = (i) => (bold || (boldFirst && i === 0) ? 'Times-Bold' : 'Times-Roman'),
        h = Math.max(...cells.map((c, i) => ht(c, w[i] - 2 * P, fo(i), 12, !bold && bf === i))) + 2 * P;
      room(h);
      const y = doc.y;
      let x = M.l;
      cells.forEach((c, i) => {
        if (gk && i === o.col) {
          // grouped rows share one weightage cell: only its outer border is drawn
          doc.lineWidth(0.7).moveTo(x, y).lineTo(x, y + h).moveTo(x + w[i], y).lineTo(x + w[i], y + h);
          gk.f && doc.moveTo(x, y).lineTo(x + w[i], y);
          gk.l && doc.moveTo(x, y + h).lineTo(x + w[i], y + h);
          doc.stroke();
        } else o.nob || doc.rect(x, y, w[i], h).lineWidth(0.7).stroke();
        put(c, x + P, y + P, w[i] - 2 * P, fo(i), 12, {}, undefined, !bold && bf === i);
        x += w[i];
      });
      doc.y = y + h;
      return { y, h };
    };
    const hline = () => doc.moveTo(M.l, doc.y).lineTo(M.l + PW, doc.y).lineWidth(0.7).stroke();
    const hdr2 = () => {
      const di = head.findIndex(Array.isArray),
        [dt, a, b] = head[di],
        bw = (i) => (i <= di ? w[i] : w[i + 1]),
        sw = w[di] + w[di + 1];
      doc.font('Times-Bold').fontSize(12);
      const r2 = doc.heightOfString('From', { width: w[di] - 2 * P }) + 2 * P,
        H = Math.max(doc.heightOfString(dt, { width: sw - 2 * P }) + 2 * P + r2, ...head.map((c, i) => (i === di ? 0 : doc.heightOfString(c, { width: bw(i) - 2 * P }) + 2 * P)));
      room(H + 100);
      const y = doc.y;
      let x = M.l;
      head.forEach((c, i) => {
        if (i === di) {
          doc.rect(x, y, sw, H - r2).lineWidth(0.7).stroke();
          doc.text(dt, x + P, y + P, { width: sw - 2 * P, align: 'center' });
          [a, b].forEach((t, k) => {
            const cx = x + k * w[di], cw = w[di + k];
            doc.rect(cx, y + H - r2, cw, r2).lineWidth(0.7).stroke();
            doc.text(t, cx + P, y + H - r2 + P, { width: cw - 2 * P, align: 'center' });
          });
          x += sw;
        } else {
          doc.rect(x, y, bw(i), H).lineWidth(0.7).stroke();
          doc.text(c, x + P, y + P, { width: bw(i) - 2 * P });
          x += bw(i);
        }
      });
      doc.y = y + H;
    };
    o.nob && hline();
    head.some(Array.isArray) ? hdr2() : draw(head, true);
    o.nob && hline();
    const gi = rows.map((r) => !!(o.brace && o.brace(r))),
      f0 = gi.indexOf(true),
      l0 = gi.lastIndexOf(true),
      pos = rows.map((r, k) => ({ ...draw(r, false, gi[k] && { f: k === f0, l: k === l0 }), g: gi[k] })),
      gr = pos.filter((p) => p.g);
    o.nob && hline();
    // "Best N" brace spanning the grouped rows (e.g. CAT I, II, III) beside their weightage.
    if (gr.length > 1 && gr[gr.length - 1].y > gr[0].y) {
      const ey = doc.y;
      const bx = M.l + w.slice(0, o.col).reduce((a, b) => a + b, 0) + 40,
        ya = gr[0].y + 4,
        yb = gr[gr.length - 1].y + gr[gr.length - 1].h - 4,
        m = (ya + yb) / 2,
        c = 6;
      doc.moveTo(bx, ya).quadraticCurveTo(bx + c, ya, bx + c, ya + c).lineTo(bx + c, m - c).quadraticCurveTo(bx + c, m, bx + 2 * c, m).quadraticCurveTo(bx + c, m, bx + c, m + c).lineTo(bx + c, yb - c).quadraticCurveTo(bx + c, yb, bx, yb).lineWidth(0.8).stroke();
      doc.font('Times-Bold').fontSize(12).text(`Best of ${Math.min(2, gr.length - 1)}`, bx + 2 * c + 5, m - 7, { width: 60, lineBreak: false });
      doc.y = ey;
    }
  };
  head(H.lo);
  m.los.forEach(([l, t]) => {
    room(ht(l + ' ' + t, PW));
    put(t, M.l, doc.y, PW, 'Times-Roman', 12, {}, l + ' ');
  });
  doc.moveDown(0.8);
  head(H.co);
  table(0, W.co, S.co, m.co, true);
  doc.moveDown(0.8);
  head(H.tm);
  m.methods.forEach((t) => line(t));
  doc.moveDown(0.8);
  room(200);
  head(H.un);
  table(0, W.unit, S.unit, m.units, false, 1);
  doc.moveDown(0.8);
  head(H.as);
  table(0, W.as, S.as, m.assess, true, undefined, { col: 2, brace: (r) => /^CAT/i.test(r[0]) });
  doc.moveDown(0.8);
  // Section 6 and the signature always sit together, so the signature is never alone on a page.
  const SIG = 225;
  doc.font('Times-Roman').fontSize(12);
  const h6 = 40 + m.resources.reduce((t, r) => t + doc.heightOfString(r, { width: PW }), 0);
  if (doc.y + h6 + SIG > LIM && h6 + SIG < LIM - M.t) doc.addPage();
  head(H.lr);
  m.resources.forEach((t) => line(t));
  room(SIG);
  const sx = M.l + PW / 2,
    y = doc.y + 120,
    sl = seal();
  if (sl) {
    try {
      doc.image(sl, M.l + 25, y - 55, { fit: [100, 100] });
    } catch {}
  }
  doc.moveTo(sx + 20, y).lineTo(M.l + PW, y).lineWidth(0.7).stroke();
  doc.font('Times-Bold').fontSize(12).text(m.foot[0], sx, y + 4, { width: PW / 2, align: 'center' });
  doc.font('Times-Roman');
  m.foot.slice(1).forEach((t) => doc.text(t, sx, doc.y, { width: PW / 2, align: 'center' }));
  doc.end();
}

export function planWord(x) {
  const m = model(x),
    F = 'Times New Roman',
    para = (t, o = {}, r = {}) =>
      new d.Paragraph({
        spacing: { after: 0 },
        ...o,
        children: String(t ?? '')
          .split('\n')
          .flatMap((l, i) => [new d.TextRun({ text: l, font: F, size: 24, break: i ? 1 : 0, ...r })]),
      });
  const none = { style: d.BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    nb = { top: none, bottom: none, left: none, right: none };
  const mg = { top: 40, bottom: 40, left: 80, right: 80 };
  const cellW = (t, size, o = {}) =>
    new d.TableCell({ width: { size, type: 'pct' }, margins: mg, columnSpan: o.cs, rowSpan: o.rs, children: [para(t, o.c ? { alignment: 'center' } : {}, { bold: o.b ?? true })] });
  const table = (widths, head, rows, boldFirst) => {
    const di = head.findIndex(Array.isArray),
      wi = (i) => (i <= di ? widths[i] : widths[i + 1]),
      hrows =
        di < 0
          ? [head.map((c, i) => cellW(c, widths[i]))]
          : [
              head.map((c, i) => (i === di ? cellW(c[0], widths[di] + widths[di + 1], { cs: 2, c: 1 }) : cellW(c, wi(i), { rs: 2 }))),
              [cellW(head[di][1], widths[di], { c: 1 }), cellW(head[di][2], widths[di + 1], { c: 1 })],
            ];
    return new d.Table({
      width: { size: 100, type: 'pct' },
      rows: [
        ...hrows.map((r) => new d.TableRow({ tableHeader: true, cantSplit: true, children: r })),
        ...rows.map((r) => new d.TableRow({ cantSplit: true, children: r.map((c, i) => cellW(c, widths[i], { b: boldFirst && i === 0 })) })),
      ],
    });
  };
  const head = (a) => [
    para(a[0], { spacing: { before: 200 }, keepNext: true }, { bold: true }),
    ...(a[1] ? [para(a[1], { keepNext: true }, { italics: a[0].startsWith('2') || a[0].startsWith('3') })] : []),
  ];
  const info = new d.Table({
    width: { size: 100, type: 'pct' },
    borders: { ...nb, insideHorizontal: none, insideVertical: none },
    rows: m.info.map(
      ([a, b]) =>
        new d.TableRow({
          children: [
            new d.TableCell({ width: { size: b ? 56 : 100, type: 'pct' }, borders: nb, columnSpan: b ? 1 : 2, children: [para(a, {}, { bold: true })] }),
            ...(b ? [new d.TableCell({ width: { size: 44, type: 'pct' }, borders: nb, children: [para(b, {}, { bold: true })] })] : []),
          ],
        }),
    ),
  });
  const sign = new d.Table({
    width: { size: 100, type: 'pct' },
    borders: { ...nb, insideHorizontal: none, insideVertical: none },
    rows: [
      new d.TableRow({
        cantSplit: true,
        children: [
          new d.TableCell({
            width: { size: 50, type: 'pct' },
            borders: nb,
            children: seal()
              ? [new d.Paragraph({ spacing: { before: 200 }, children: [new d.ImageRun({ type: 'png', data: seal(), transformation: { width: 105, height: 104 } })] })]
              : [para('')],
          }),
          new d.TableCell({
            width: { size: 50, type: 'pct' },
            borders: { ...nb, bottom: none },
            children: [
              para(''), para(''), para(''), para(''),
              new d.Paragraph({
                border: { top: { style: d.BorderStyle.SINGLE, size: 6, color: '000000', space: 1 } },
                alignment: 'center',
                spacing: { after: 0 },
                children: [new d.TextRun({ text: m.foot[0], font: F, size: 24, bold: true })],
              }),
              ...m.foot.slice(1).map((t) => para(t, { alignment: 'center' })),
            ],
          }),
        ],
      }),
    ],
  });
  return d.Packer.toBuffer(
    new d.Document({
      sections: [
        {
          properties: { page: { margin: { top: 850, bottom: 850, left: 1700, right: 850 } } },
          children: [
            ...m.head.map((t, i) => para(t, { alignment: 'center' }, { bold: true, size: i === 0 ? 32 : 24 })),
            para(''),
            info,
            ...head(H.lo),
            ...m.los.map(([l, t]) => new d.Paragraph({ spacing: { after: 0 }, children: [new d.TextRun({ text: l + ' ', font: F, size: 24, bold: true }), new d.TextRun({ text: t, font: F, size: 24 })] })),
            ...head(H.co),
            table(W.co, S.co, m.co, true),
            ...head(H.tm),
            ...m.methods.map((t) => para(t)),
            ...head(H.un),
            table(W.unit, S.unit, m.units),
            ...head(H.as),
            table(W.as, S.as, m.assess, true),
            ...head(H.lr),
            ...m.resources.map((t) => para(t, { keepNext: true })),
            para('', { keepNext: true }),
            para('', { keepNext: true }),
            para('', { keepNext: true }),
            sign,
          ],
        },
      ],
    }),
  );
}
