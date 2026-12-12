// PDF / Word output for the Attendance sheet and the Minutes of Meeting.
import fs from 'fs';
import path from 'path';
import PDF from 'pdfkit';
import * as d from 'docx';
import { ASSET_DIR } from '../config/env.js';
import { diskPath } from '../middleware/upload.js';
import { mark, box } from './brand.js';

const MONTHS = 'January February March April May June July August September October November December'.split(' ');
export const longDate = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  return m ? `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}` : '';
};
const time12 = (t) => {
  const m = /^(\d{2}):(\d{2})$/.exec(t || '');
  return m ? `${+m[1] % 12 || 12}:${m[2]} ${+m[1] < 12 ? 'AM' : 'PM'}` : '';
};
const read = (p) => {
  try {
    return fs.readFileSync(p);
  } catch {
    return null;
  }
};
const asset = (n) => read(path.join(ASSET_DIR, n));
const upload = (p) => (p ? read(diskPath(p)) : null);
const HEAD = ["Accredited by NAAC with 'A' Grade", 'SANGAMESHWAR COLLEGE, SOLAPUR', 'AUTONOMOUS'];
const probe = new PDF({ autoFirstPage: false });
const dims = (b) => {
  try {
    const m = probe.openImage(b);
    return [m.width, m.height];
  } catch {
    return null;
  }
};

// ---------- shared PDF pieces ----------
function pdfHead(doc, M) {
  const logo = asset('logo.png');
  box(doc, M, 28, 515, 76);
  try {
    logo && doc.image(logo, M + 8, 34, { fit: [66, 66] });
  } catch {}
  HEAD.forEach((t, i) =>
    doc.font(i === 1 ? 'Times-Bold' : 'Times-Roman').fontSize(i === 1 ? 17 : 11).text(t, M + 80, [38, 54, 78][i], { width: 425, align: 'center', lineBreak: false }),
  );
  doc.moveTo(M, 110).lineTo(555, 110).lineWidth(1.2).stroke();
  doc.y = 122;
}
const center = (doc, t, size = 13, font = 'Times-Bold') =>
  doc.font(font).fontSize(size).text(t, 40, doc.y, { width: 515, align: 'center' });
const sigBlock = (doc, x, y, w, label, name, img, date) => {
  if (img && dims(img))
    try {
      doc.image(img, x + (w - 110) / 2, y - 42, { fit: [110, 40], align: 'center', valign: 'bottom' });
    } catch {}
  doc.moveTo(x + 6, y).lineTo(x + w - 6, y).lineWidth(0.6).stroke();
  doc.font('Times-Bold').fontSize(11).text(label, x, y + 3, { width: w, align: 'center' });
  doc.font('Times-Roman').fontSize(10.5);
  if (name) doc.text(name, x, doc.y, { width: w, align: 'center' });
  if (date) doc.text(date, x, doc.y, { width: w, align: 'center' });
};
const stamp = (doc, x, y) => {
  const s = asset('seal.png');
  try {
    s && doc.image(s, x, y, { fit: [90, 90] });
  } catch {}
};

// ---------- Attendance ----------
export const attendanceData = (b = {}) => {
  const cols = (Array.isArray(b.columns) ? b.columns : []).slice(0, 8).map((c) => ({
    name: String(c?.name || '').slice(0, 40),
    width: Math.max(+c?.width || 1, 1),
    auto: !!c?.auto,
  }));
  const sum = cols.reduce((t, c) => t + c.width, 0) || 1;
  return {
    department: String(b.department || '').slice(0, 200),
    date: longDate(b.date),
    teacher: String(b.teacher || '').slice(0, 200),
    title: String(b.title || 'Attendance Sheet').slice(0, 200),
    rows: Math.min(Math.max(parseInt(b.rows) || 1, 1), 300),
    hod: String(b.hod || '').slice(0, 200),
    convener: String(b.convener || '').slice(0, 200),
    cols: cols.map((c) => ({ ...c, pct: (c.width * 100) / sum })),
  };
};
export function attendancePdf(x, out) {
  const M = 40,
    LIM = 842 - 50,
    RH = 24,
    FOOT = 130,
    doc = new PDF({ size: 'A4', margins: { top: 40, bottom: 50, left: M, right: M }, info: { Title: x.title } });
  doc.pipe(out);
  mark(doc);
  const w = x.cols.map((c) => (515 * c.pct) / 100);
  const top = () => {
    pdfHead(doc, M);
    [x.department && `Department of ${x.department}`, x.title].filter(Boolean).forEach((t) => center(doc, t));
    doc.moveDown(0.4);
    const y = doc.y;
    doc.font('Times-Bold').fontSize(11).text('Date: ', M, y, { continued: true }).font('Times-Roman').text(x.date);
    doc.font('Times-Bold').text('Teacher: ', M + 260, y, { width: 255, continued: true }).font('Times-Roman').text(x.teacher, { width: 255 });
    doc.y = y + 20;
  };
  const header = () => {
    const y = doc.y;
    let cx = M;
    x.cols.forEach((c, i) => {
      doc.rect(cx, y, w[i], RH).fillAndStroke('#e8efe9', '#000');
      doc.fillColor('#000').font('Times-Bold').fontSize(11).text(c.name, cx + 3, y + 7, { width: w[i] - 6, align: 'center', lineBreak: false });
      cx += w[i];
    });
    doc.y = y + RH;
  };
  top();
  header();
  for (let r = 0; r < x.rows; r++) {
    const left = x.rows - r;
    // the last rows always travel together with the signature block
    if (doc.y + RH > LIM || (left <= 3 && doc.y + left * RH + FOOT > LIM && r > 0 && doc.y > 200)) {
      doc.addPage();
      doc.y = 40;
      header();
    }
    let cx = M;
    const y = doc.y;
    x.cols.forEach((c, i) => {
      doc.rect(cx, y, w[i], RH).lineWidth(0.6).stroke();
      if (c.auto) doc.font('Times-Roman').fontSize(11).text(String(r + 1), cx, y + 7, { width: w[i], align: 'center', lineBreak: false });
      cx += w[i];
    });
    doc.y = y + RH;
  }
  if (doc.y + FOOT > LIM) {
    doc.addPage();
    doc.y = 40;
  }
  const y = doc.y + 80;
  stamp(doc, M + 5, y - 70);
  sigBlock(doc, M + 120, y, 180, 'Convener', x.convener);
  doc.y = y;
  sigBlock(doc, M + 335, y, 180, 'Head of Department', x.hod);
  doc.end();
}
const none = { style: d.BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  nb = { top: none, bottom: none, left: none, right: none };
const F = 'Times New Roman';
const P = (t, o = {}, r = {}) =>
  new d.Paragraph({ spacing: { after: 0 }, ...o, children: String(t ?? '').split('\n').map((l, i) => new d.TextRun({ text: l, font: F, size: 22, break: i ? 1 : 0, ...r })) });
const picP = (b, w, h, o = {}) => {
  const m = b && dims(b);
  if (!m) return P('');
  const k = Math.min(w / m[0], h / m[1], 1);
  return new d.Paragraph({
    spacing: { after: 0 },
    ...o,
    children: [new d.ImageRun({ type: b[0] === 0x89 ? 'png' : 'jpg', data: b, transformation: { width: Math.round(m[0] * k), height: Math.round(m[1] * k) } })],
  });
};
const wordHead = () => {
  const logo = asset('logo.png');
  return [
    ...(logo ? [picP(logo, 70, 70, { alignment: 'center' })] : []),
    ...HEAD.map((t, i) => P(t, { alignment: 'center' }, { bold: i === 1, size: i === 1 ? 32 : 22 })),
    new d.Paragraph({ border: { bottom: { style: d.BorderStyle.SINGLE, size: 10, color: '000000', space: 1 } }, children: [] }),
  ];
};
const cellOf = (children, pct, extra = {}) => new d.TableCell({ width: { size: pct, type: 'pct' }, margins: { top: 60, bottom: 60, left: 90, right: 90 }, children, ...extra });
const signTable = (blocks, sealLeft) =>
  new d.Table({
    width: { size: 100, type: 'pct' },
    borders: { ...nb, insideHorizontal: none, insideVertical: none },
    rows: [
      new d.TableRow({
        cantSplit: true,
        children: blocks.map(([label, name, img, date], i) =>
          cellOf(
            [
              ...(i === 0 && sealLeft ? [] : []),
              ...(img ? [picP(img, 130, 45, { alignment: 'center' })] : [P(''), P(''), P('')]),
              new d.Paragraph({ alignment: 'center', spacing: { after: 0 }, border: { top: { style: d.BorderStyle.SINGLE, size: 6, color: '000000', space: 1 } }, children: [new d.TextRun({ text: label, font: F, size: 22, bold: true })] }),
              ...(name ? [P(name, { alignment: 'center' })] : []),
              ...(date ? [P(date, { alignment: 'center' })] : []),
            ],
            100 / blocks.length,
            { borders: nb },
          ),
        ),
      }),
    ],
  });
export function attendanceWord(x) {
  const seal = asset('seal.png');
  const row = (cells, bold, h) =>
    new d.TableRow({ cantSplit: true, tableHeader: bold, height: { value: h, rule: 'atLeast' }, children: cells });
  const table = new d.Table({
    width: { size: 100, type: 'pct' },
    rows: [
      row(x.cols.map((c) => cellOf([P(c.name, { alignment: 'center' }, { bold: true })], c.pct, { shading: { fill: 'E8EFE9' }, verticalAlign: 'center' })), true, 440),
      ...Array.from({ length: x.rows }, (_, r) => row(x.cols.map((c) => cellOf([P(c.auto ? String(r + 1) : '', { alignment: 'center' })], c.pct, { verticalAlign: 'center' })), false, 440)),
    ],
  });
  const foot = new d.Table({
    width: { size: 100, type: 'pct' },
    borders: { ...nb, insideHorizontal: none, insideVertical: none },
    rows: [
      new d.TableRow({
        cantSplit: true,
        children: [
          cellOf([P(''), P(''), P(''), P(''), new d.Paragraph({ alignment: 'center', spacing: { after: 0 }, border: { top: { style: d.BorderStyle.SINGLE, size: 6, color: '000000', space: 1 } }, children: [new d.TextRun({ text: 'Convener', font: F, size: 22, bold: true })] }), P(x.convener, { alignment: 'center' })], 35, { borders: nb }),
          cellOf([seal ? picP(seal, 85, 85, { alignment: 'center' }) : P('')], 30, { borders: nb, verticalAlign: 'bottom' }),
          cellOf([P(''), P(''), P(''), P(''), new d.Paragraph({ alignment: 'center', spacing: { after: 0 }, border: { top: { style: d.BorderStyle.SINGLE, size: 6, color: '000000', space: 1 } }, children: [new d.TextRun({ text: 'Head of Department', font: F, size: 22, bold: true })] }), P(x.hod, { alignment: 'center' })], 35, { borders: nb }),
        ],
      }),
    ],
  });
  return d.Packer.toBuffer(
    new d.Document({
      sections: [
        {
          properties: { page: { margin: { top: 700, bottom: 700, left: 800, right: 800 } } },
          children: [
            ...wordHead(),
            ...[x.department && `Department of ${x.department}`, x.title].filter(Boolean).map((t) => P(t, { alignment: 'center', spacing: { before: 120 } }, { bold: true, size: 26 })),
            new d.Paragraph({ spacing: { before: 120, after: 120 }, children: [new d.TextRun({ text: 'Date: ', font: F, size: 22, bold: true }), new d.TextRun({ text: x.date + '\t\tTeacher: ' + x.teacher, font: F, size: 22 })] }),
            table,
            P('', { keepNext: true }), P('', { keepNext: true }),
            foot,
          ],
        },
      ],
    }),
  );
}

// ---------- Minutes of Meeting ----------
const s = (v, n = 5000) => String(v ?? '').trim().slice(0, n);
const names = (v) => (Array.isArray(v) ? v : []).map((x) => s(x, 200)).filter(Boolean).slice(0, 200);
export const SIGN = [['prepared', 'Prepared by'], ['verified', 'Verified by'], ['approved', 'Approved by']];
export const minutesData = (b = {}) => ({
  title: s(b.title, 300),
  mode: ['Offline', 'Online', 'Hybrid'].includes(b.mode) ? b.mode : 'Offline',
  room: s(b.room, 200),
  link: s(b.link, 500),
  chairperson: s(b.chairperson, 200),
  date: /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : '',
  time: /^([01]\d|2[0-3]):[0-5]\d$/.test(b.time) ? b.time : '',
  present: names(b.present),
  absent: names(b.absent),
  leave: names(b.leave),
  agendas: (Array.isArray(b.agendas) ? b.agendas : []).slice(0, 100).map((a) => ({ no: s(a?.no, 20), title: s(a?.title, 300), description: s(a?.description), resolution: s(a?.resolution) })),
  sign: Object.fromEntries(
    SIGN.map(([k]) => {
      const g = b.sign?.[k] || {};
      return [k, { name: s(g.name, 200), date: /^\d{4}-\d{2}-\d{2}$/.test(g.date) ? g.date : '', signature: typeof g.signature === 'string' && g.signature.startsWith('/uploads/') ? g.signature : '' }];
    }),
  ),
});
const mview = (m, dept) => ({
  head: [`Minutes of Meeting of Department of ${dept}`, m.title],
  info: [
    ['Date of meeting', longDate(m.date)],
    ['Time of meeting', time12(m.time)],
    ['Mode', m.mode],
    ...(m.mode !== 'Online' && m.room ? [['Venue', m.room]] : []),
    ...(m.mode !== 'Offline' && m.link ? [['Meeting link', m.link]] : []),
    ['Chairperson', m.chairperson],
  ].filter((r) => r[1]),
  members: [['Members present', m.present], ['Members absent', m.absent], ['Members on leave', m.leave]],
  agendas: m.agendas.map((a) => [a.no, { title: a.title, text: a.description }, a.resolution]),
  signs: SIGN.map(([k, l]) => [l, m.sign[k].name, upload(m.sign[k].signature), longDate(m.sign[k].date)]),
});
export function minutesPdf(m, dept, out) {
  const v = mview(m, dept),
    M = 40,
    LIM = 842 - 50,
    doc = new PDF({ size: 'A4', margins: { top: 40, bottom: 50, left: M, right: M }, info: { Title: m.title } });
  doc.pipe(out);
  mark(doc);
  pdfHead(doc, M);
  v.head.forEach((t, i) => center(doc, t, i ? 13 : 14));
  doc.moveDown(0.5);
  v.info.forEach(([k, val]) => {
    doc.font('Times-Bold').fontSize(11.5).text(k + ': ', M, doc.y, { continued: true }).font('Times-Roman').text(val);
  });
  doc.moveDown(0.6);
  const table = (cols, head, rows) => {
    const w = cols.map((p) => (515 * p) / 100);
    // A cell is plain text, or { title, text }: bold title first, the description right below it.
    const parts = (c) => (c && typeof c === 'object' ? [c.title && [c.title, 'Times-Bold'], (c.text || !c.title) && [c.text || ' ', 'Times-Roman']].filter(Boolean) : [[String(c || ' '), 'Times-Roman']]);
    const draw = (cells, bold) => {
      const hOf = (c, i) =>
        parts(c).reduce((t, [txt, f]) => (doc.font(bold ? 'Times-Bold' : f).fontSize(11), t + doc.heightOfString(txt, { width: w[i] - 8 }) + 2), 0);
      const h = Math.max(...cells.map(hOf)) + 6;
      if (doc.y + h > LIM) doc.addPage();
      const y = doc.y;
      let x = M;
      cells.forEach((c, i) => {
        doc.rect(x, y, w[i], h).lineWidth(0.6).stroke();
        let yy = y + 4;
        parts(c).forEach(([txt, f]) => {
          doc.font(bold ? 'Times-Bold' : f).fontSize(11).text(txt === ' ' && !c ? '' : txt, x + 4, yy, { width: w[i] - 8 });
          yy += doc.heightOfString(txt, { width: w[i] - 8 }) + 2;
        });
        x += w[i];
      });
      doc.y = y + h;
    };
    draw(head, true);
    rows.forEach((r) => draw(r, false));
  };
  const n = Math.max(...v.members.map(([, a]) => a.length), 0);
  if (n) {
    table([34, 33, 33], v.members.map(([l]) => l), Array.from({ length: n }, (_, i) => v.members.map(([, a]) => (a[i] ? `${i + 1}. ${a[i]}` : ''))));
    doc.moveDown(0.8);
  }
  if (v.agendas.length) table([12, 44, 44], ['Agenda no.', 'Description', 'Resolution'], v.agendas);
  // Prepared / Verified / Approved as a 3-column table: heading, name, signature, date.
  const TH = 22 + 30 + 46 + 22;
  if (doc.y + TH + 40 > LIM) doc.addPage();
  doc.moveDown(1.5);
  const cw = 515 / 3,
    y0 = doc.y,
    rows = [
      [22, (sg) => sg[0], 'c'],
      [30, (sg) => 'Name: ' + (sg[1] || '')],
      [46, () => 'Signature:'],
      [22, (sg) => 'Date: ' + (sg[3] || '')],
    ];
  let yy = y0;
  rows.forEach(([h, f, al], r) => {
    v.signs.forEach((sg, i) => {
      const x = M + i * cw;
      doc.rect(x, yy, cw, h).lineWidth(0.8).stroke();
      doc.font('Times-Bold').fontSize(r === 0 ? 12 : 10.5).text(f(sg), x + 5, yy + (r === 0 ? 5 : 5), { width: cw - 10, align: al === 'c' ? 'center' : 'left' });
      if (r === 2 && sg[2] && dims(sg[2]))
        try {
          doc.image(sg[2], x + 72, yy + 4, { fit: [cw - 80, 38], align: 'center', valign: 'center' });
        } catch {}
    });
    yy += h;
  });
  doc.y = yy;
  doc.end();
}
export function minutesWord(m, dept) {
  const v = mview(m, dept);
  const grid = (cols, head, rows) =>
    new d.Table({
      width: { size: 100, type: 'pct' },
      rows: [head, ...rows].map((r, k) => new d.TableRow({ tableHeader: !k, cantSplit: true, children: r.map((c, i) => cellOf(c && typeof c === 'object' ? [...(c.title ? [P(c.title, { spacing: { after: 40 } }, { bold: true })] : []), P(c.text || '')] : [P(c, {}, { bold: !k })], cols[i])) })),
    });
  const n = Math.max(...v.members.map(([, a]) => a.length), 0);
  // Prepared / Verified / Approved as a bordered 3-column table (same as the PDF).
  const bd = { style: d.BorderStyle.SINGLE, size: 6, color: '000000' },
    bx = { top: bd, bottom: bd, left: bd, right: bd },
    lab = (a, b) => new d.Paragraph({ spacing: { after: 0 }, children: [new d.TextRun({ text: a, font: F, size: 21, bold: true }), new d.TextRun({ text: b || '', font: F, size: 21 })] }),
    srow = (f) => new d.TableRow({ cantSplit: true, children: v.signs.map((sg) => cellOf(f(sg), 33.33, { borders: bx })) }),
    signs = new d.Table({
      width: { size: 100, type: 'pct' },
      rows: [
        srow((sg) => [P(sg[0], { alignment: 'center' }, { bold: true, size: 24 })]),
        srow((sg) => [lab('Name: ', sg[1])]),
        srow((sg) => [lab('Signature:'), ...(sg[2] ? [picP(sg[2], 100, 40, { alignment: 'right' })] : [P(''), P('')])]),
        srow((sg) => [lab('Date: ', sg[3])]),
      ],
    });
  return d.Packer.toBuffer(
    new d.Document({
      sections: [
        {
          properties: { page: { margin: { top: 700, bottom: 700, left: 800, right: 800 } } },
          children: [
            ...wordHead(),
            ...v.head.map((t, i) => P(t, { alignment: 'center', spacing: { before: 100 } }, { bold: true, size: i ? 26 : 28 })),
            P(''),
            ...v.info.map(([k, val]) => new d.Paragraph({ spacing: { after: 20 }, children: [new d.TextRun({ text: k + ': ', font: F, size: 22, bold: true }), new d.TextRun({ text: val, font: F, size: 22 })] })),
            P(''),
            ...(n ? [grid([34, 33, 33], v.members.map(([l]) => l), Array.from({ length: n }, (_, i) => v.members.map(([, a]) => (a[i] ? `${i + 1}. ${a[i]}` : '')))), P('')] : []),
            ...(v.agendas.length ? [grid([12, 44, 44], ['Agenda no.', 'Description', 'Resolution'], v.agendas)] : []),
            P('', { keepNext: true }), P('', { keepNext: true }),
            signs,
          ],
        },
      ],
    }),
  );
}
