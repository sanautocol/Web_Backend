// PDF and Word output of the "Programme Outcomes, PSOs and Course Outcomes" sheet.
// The college block, title and table follow the department's existing Word format exactly.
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

export const HEAD = [
  ['Shri Sangameshwar Education Society, Solapur.', 'i', 12],
  ['Kannada Linguistic Minority Institute', 'i', 12],
  ['Sangameshwar College, Solapur.', 'b', 18],
  ['Autonomous', 'b', 18],
  ['NAAC Accredited with ‘A’ Grade (III cycle CGPA 3.39)', 'i', 12],
  ['Affiliated to Punyashlok Ahilyadevi Holkar Solapur University', 'i', 12],
];
const DASH = '-'.repeat(115);
const TITLE = ['Programme Outcomes (POs), Programme Specific Outcomes', '(PSOs) and Course Outcomes (Cos)'];
const COL = ['Course Title', 'Programme Specific Outcomes (PSOs), Course Outcomes (Cos)'];
const COLLEGE = 'Sangameshwar College, Solapur.';

// Left cell of a course row: "B.A. III Semester V / Title / (Code)"
export const courseLines = (c) =>
  [[c.className, c.semester].filter(Boolean).join(' '), c.title, c.code && `(${c.code})`].filter(Boolean);
// Blocks of the right cell. Each block: { head?, text, bold? }
const psoBlocks = (x) =>
  x.psos.length
    ? [{ text: 'Programme Specific Outcomes (PSOs)', bold: true }].concat(
        x.psos.flatMap((p, i) => {
          const h = `PSO ${i + 1}${p.title ? ': ' + p.title : ''}`;
          return [{ text: h, bold: true, gap: 8 }, ...(p.description ? [{ text: p.description, just: true }] : [])];
        }),
      )
    : [];
const coBlocks = (c) => c.cos.map((t, i) => ({ label: `CO${i + 1}:`, text: t, just: true }));
export const rowsOf = (x) => [
  ...(x.courseTitle || x.psos.length ? [[[x.courseTitle], psoBlocks(x)]] : []),
  ...x.courses.map((c) => [courseLines(c), coBlocks(c)]),
];
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const dateText = (x) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(x.date || '');
  return m ? `Date: ${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}` : '';
};
const foot = (x) => ['Head of Department', x.department, COLLEGE];

export function outcomePdf(x, out) {
  const M = { l: 67, r: 65, t: 70, b: 60 },
    doc = new PDF({ size: 'A4', margins: { top: M.t, bottom: M.b, left: M.l, right: M.r }, info: { Title: 'COs and PSOs' } }),
    W = 595.5 - M.l - M.r,
    cw = W / 2,
    P = 6,
    LIM = doc.page.height - M.b;
  doc.pipe(out);
  mark(doc);
  const f = (kind) => (kind === 'b' ? 'Times-Bold' : kind === 'i' ? 'Times-Italic' : 'Times-Roman');
  banner(doc, HEAD.map(([t, k, s]) => [t, f(k), s]), M.l, W);
  doc.moveDown(0.6);
  TITLE.forEach((t) => doc.font('Times-Bold').fontSize(16).text(t, M.l, doc.y, { width: W, align: 'center' }));
  doc.moveDown(0.8);
  doc.font('Times-Bold').fontSize(14).text(`Name of the Department: ${x.department}`, M.l, doc.y, { width: W });
  if (dateText(x)) doc.font('Times-Bold').fontSize(13).text(dateText(x), M.l, doc.y + 2, { width: W });
  Object.entries(x.extra || {}).forEach(([k, v]) => doc.font('Times-Bold').fontSize(13).text(`${k}: ${v}`, M.l, doc.y + 2, { width: W }));
  doc.moveDown(0.8);

  const bh = (b) => {
    doc.font(f(b.bold ? 'b' : 'r')).fontSize(12);
    return (b.gap || 0) + doc.heightOfString((b.label ? b.label + ' ' : '') + b.text, { width: cw - 2 * P, align: b.just ? 'justify' : 'left' }) + 6;
  };
  const lh = (lines) => lines.reduce((t, l) => (doc.font('Times-Bold').fontSize(12), t + doc.heightOfString(l, { width: cw - 2 * P }) + 2), 0);
  // One table row; the right cell may continue on the next page, block by block.
  const row = (left, blocks, bold) => {
    let i = 0,
      first = true;
    do {
      if (doc.y + 40 > LIM) doc.addPage();
      const y0 = doc.y;
      let y = y0 + P,
        j = i;
      if (bold) {
        doc.font('Times-Bold').fontSize(12);
        const h = Math.max(...left.map((l) => doc.heightOfString(l, { width: cw - 2 * P })));
        left.forEach((l, k) => doc.text(l, M.l + P + k * cw, y, { width: cw - 2 * P }));
        doc.rect(M.l, y0, cw, h + 2 * P).stroke();
        doc.rect(M.l + cw, y0, cw, h + 2 * P).stroke();
        doc.y = y0 + h + 2 * P;
        return;
      }
      const need = first ? Math.max(lh(left), 0) + 2 * P : 0;
      while (j < blocks.length && (j === i || y + bh(blocks[j]) + P <= LIM)) {
        const b = blocks[j];
        y += b.gap || 0;
        const o = { width: cw - 2 * P, align: b.just ? 'justify' : 'left' };
        if (b.label) {
          doc.font('Times-Bold').fontSize(12).text(b.label + ' ', M.l + cw + P, y, { ...o, continued: true });
          doc.font('Times-Roman').text(b.text, o);
        } else doc.font(f(b.bold ? 'b' : 'r')).fontSize(12).text(b.text, M.l + cw + P, y, o);
        y = doc.y + 6;
        j++;
      }
      const h = Math.max(y + P - 6 - y0, need);
      if (first) {
        let ly = y0 + P;
        left.forEach((l) => {
          doc.font('Times-Bold').fontSize(12).text(l, M.l + P, ly, { width: cw - 2 * P });
          ly = doc.y + 2;
        });
      }
      doc.rect(M.l, y0, cw, h).stroke();
      doc.rect(M.l + cw, y0, cw, h).stroke();
      doc.y = y0 + h;
      i = j;
      first = false;
    } while (i < blocks.length);
  };
  doc.lineWidth(0.7);
  row(COL, [], true);
  const all = rowsOf(x),
    SIG = 225;
  all.forEach(([left, blocks], k) => {
    // The last row travels with the signature block, so the signature is never alone on a page.
    if (k === all.length - 1 && k > 0) {
      const h = Math.max(lh(left), blocks.reduce((t, b) => t + bh(b), 0)) + 2 * P;
      if (doc.y + h + SIG > LIM && h + SIG < LIM - M.t) doc.addPage();
    }
    row(left, blocks);
  });

  // Signature space on the right, then Head of Department / department / college.
  const lines = foot(x);
  if (doc.y + SIG > LIM) doc.addPage();
  const sx = M.l + W / 2,
    y = doc.y + 120;
  const sl = seal();
  if (sl) {
    try {
      doc.image(sl, M.l + 25, y - 55, { fit: [100, 100] });
    } catch {}
  }
  doc.moveTo(sx + 20, y - 4).lineTo(M.l + W, y - 4).lineWidth(0.7).stroke();
  doc.font('Times-Bold').fontSize(13).text(lines[0], sx, y, { width: W / 2, align: 'center' });
  doc.font('Times-Roman').fontSize(13);
  lines.slice(1).forEach((t) => doc.text(t, sx, doc.y, { width: W / 2, align: 'center' }));
  doc.end();
}

export function outcomeWord(x) {
  const FONT = 'Times New Roman',
    run = (t, o = {}) => new d.TextRun({ text: t, font: FONT, ...o }),
    para = (t, o = {}, r = {}) =>
      new d.Paragraph({ spacing: { after: 0 }, ...o, children: [run(t, r)] });
  const head = HEAD.map(([t, k, s]) =>
    para(t, { alignment: 'center' }, { size: s * 2, italics: k === 'i', bold: k === 'b' }),
  );
  const none = { style: d.BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const cell = (children, extra = {}) =>
    new d.TableCell({ width: { size: 50, type: 'pct' }, children, ...extra });
  const rightCell = (blocks, keep) =>
    cell(
      blocks.length
        ? blocks.map((b) =>
            b.label
              ? new d.Paragraph({
                  alignment: 'both',
                  keepNext: keep,
                  spacing: { after: 120 },
                  children: [run(b.label + ' ', { size: 24, bold: true }), run(b.text, { size: 24 })],
                })
              : para(
              b.text,
              { alignment: b.just ? 'both' : 'left', keepNext: keep, spacing: { before: b.gap ? 160 : 0, after: 120 } },
              { size: 24, bold: !!b.bold },
            ),
          )
        : [para('')],
    );
  const leftCell = (lines, keep) => cell(lines.map((l) => para(l, { keepNext: keep, spacing: { after: 40 } }, { size: 24, bold: true })));
  const tr = (cells) => new d.TableRow({ children: cells });
  const table = new d.Table({
    width: { size: 100, type: 'pct' },
    columnWidths: [4508, 4508],
    rows: [
      tr(COL.map((t) => cell([para(t, {}, { size: 24, bold: true })]))),
      ...rowsOf(x).map(([l, b], k, a) => tr([leftCell(l, k === a.length - 1), rightCell(b, k === a.length - 1)])),
    ],
  });
  const lines = foot(x);
  const sign = new d.Table({
    width: { size: 100, type: 'pct' },
    columnWidths: [4508, 4508],
    borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
    rows: [
      new d.TableRow({
        cantSplit: true,
        children: [
          cell(
            [
              ...(seal() ? [new d.Paragraph({ spacing: { before: 200, after: 80 }, children: [new d.ImageRun({ type: 'png', data: seal(), transformation: { width: 105, height: 104 } })] })] : [para(''), para('')]),
            ],
            { borders: { top: none, bottom: none, left: none, right: none } },
          ),
          cell(
            [
              para(''), para(''), para(''), para(''), para(''),
              new d.Paragraph({
                border: { top: { style: d.BorderStyle.SINGLE, size: 6, color: '000000', space: 1 } },
                alignment: 'center',
                spacing: { after: 0 },
                children: [new d.TextRun({ text: lines[0], font: FONT, size: 26, bold: true })],
              }),
              ...lines.slice(1).map((t) => para(t, { alignment: 'center' }, { size: 26 })),
            ],
            { borders: { top: none, bottom: none, left: none, right: none } },
          ),
        ],
      }),
    ],
  });
  return d.Packer.toBuffer(
    new d.Document({
      sections: [
        {
          properties: { page: { margin: { top: 1400, bottom: 1200, left: 1340, right: 1300 } } },
          children: [
            ...head,
            para(DASH, { alignment: 'center' }, { size: 24, italics: true }),
            ...TITLE.map((t) => para(t, { alignment: 'center' }, { size: 32, bold: true })),
            para(''),
            para(`Name of the Department: ${x.department}`, { spacing: { after: dateText(x) ? 40 : 200 } }, { size: 32, bold: true }),
            ...(dateText(x) ? [para(dateText(x), { spacing: { after: 40 } }, { size: 26, bold: true })] : []),
            ...Object.entries(x.extra || {}).map(([k, v]) => para(`${k}: ${v}`, { spacing: { after: 40 } }, { size: 26, bold: true })),
            para('', { spacing: { after: 120 } }),
            table,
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
