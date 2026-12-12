import fs from 'fs';
import path from 'path';
import PDF from 'pdfkit';
import * as d from 'docx';
import { ASSET_DIR } from '../config/env.js';
import { diskPath } from '../middleware/upload.js';
import { fitLayout } from './layout.js';
import { mark, box } from './brand.js';

export const ANNEX = {
  permission: 'Annexure I: Permission letter',
  notice: 'Annexure II: Notice',
  photos: 'Annexure III: Geotagged photos',
  attendance: 'Annexure IV: Attendance sheet',
};
// Same order as the activity form, so the report always reads top to bottom the same way.
const ORDER = [
  'Activity Category',
  'Activity Type',
  'Level of Activity',
  'Day, Date & Time',
  'Resource Person Name',
  'Resource Person Profile/Address',
  'Resource Person Contact Number',
  'Mode of organising Activity',
  'Venue Room No. and Institution / Online Link',
  'Participants',
  'Students of Class',
  'Number of Students Participated',
  'Names of Teachers Participated',
  'Number of Teachers Participated',
  'Name of Event Coordinator',
  'Objectives',
  'Outcomes',
  'Name of External Agency Associated',
  'Event Summary',
];
const read = (p) => {
  try {
    return fs.readFileSync(p);
  } catch {
    return null;
  }
};
// Logo and seal ship inside the backend (assets/), so they never depend on the frontend folder.
const asset = (n) => read(path.join(ASSET_DIR, n));
const upload = (p) => (p ? read(diskPath(p)) : null);

const parts = (a, c, signed) => {
  const t = new Date(a.createdAt),
    y = t.getFullYear() - (t.getMonth() < 5);
  const data = a.data || {};
  const keys = [...ORDER.filter((k) => k in data), ...Object.keys(data).filter((k) => !ORDER.includes(k))];
  return {
    head: [c.accreditation, c.collegeName, 'AUTONOMOUS', c.address],
    title: [
      `Department of ${a.department}`,
      `${data['Activity Type']} Report`,
      `Academic Year ${y} – ${y + 1}`,
    ],
    rows: keys.filter((k) => data[k]).map((k) => [k, data[k]]),
    sig: signed ? upload(a.signature) || asset('signature.png') : null,
    foot: [a.hodName, `HOD, Department of ${a.department}`, c.collegeName],
    annex: Object.entries(ANNEX)
      .map(([k, l]) => [l, (a.files?.[k] || []).map(upload).filter(Boolean)])
      .filter((x) => x[1].length),
  };
};

export function pdf(a, c, signed, out) {
  const p = parts(a, c, signed),
    info = { Title: p.title[1] };
  const logo = asset('logo.png'),
    seal = asset('seal.png');
  // Draw the first page. Returns the number of pages used, so we can tighten the layout
  // (smaller text, then a more compact letterhead) until table + seal + signature fit on one page.
  const main = (doc, lv, split) => {
    let pages = 1;
    doc.on('pageAdded', () => pages++);
    const img = (b, x, y, w, h) => {
      try {
        b && doc.image(b, x, y, { fit: [w, h], align: 'center', valign: 'center' });
      } catch {}
    };
    const k = lv.compact,
      logoSize = k ? 58 : 76,
      step = k ? 14 : 17,
      top = k ? 30 : 40;
    const rule = k ? 94 : 116;
    box(doc, 40, top - 10, 515, rule - 2 - (top - 10));
    img(logo, 48, k ? 28 : 34, logoSize, logoSize);
    p.head.forEach((t, i) =>
      doc
        .font(i === 1 ? 'Times-Bold' : 'Times-Roman')
        .fontSize(i === 1 ? (k ? 15 : 16) : k ? 10 : 11)
        .text(t, 48 + logoSize + 6, top + i * step, { width: 515 - logoSize - 20, align: 'center' }),
    );
    doc.moveTo(40, rule + 3).lineTo(555, rule + 3).lineWidth(1.2).stroke();
    doc.y = rule + (k ? 12 : 14);
    doc.font('Times-Bold').fontSize(k ? 12 : 13);
    p.title.forEach((t) => doc.text(t, 40, doc.y, { width: 515, align: 'center' }));
    doc.moveDown(0.5);
    const grid = (rows) =>
      doc.fontSize(lv.fs).table({
        columnStyles: [160, 355],
        data: rows.map(([key, v]) => [
          { text: key, font: { src: 'Times-Bold' } },
          { text: String(v), font: { src: 'Times-Roman' } },
        ]),
      });
    if (split && p.rows.length > 1) {
      // Last resort: the last table row travels with the seal and signature, so they are never alone.
      grid(p.rows.slice(0, -1));
      if (pages === 1) doc.addPage();
      grid(p.rows.slice(-1));
    } else grid(p.rows);
    // Seal (left) and HOD signature (right), directly under the table
    const BLOCK = 135;
    if (doc.y > doc.page.height - 36 - BLOCK) doc.addPage();
    const y = doc.y + 45;
    img(seal, 72, y + 4, 76, 76);
    if (p.sig) img(p.sig, 385, y, 140, 44);
    doc.moveTo(365, y + 48).lineTo(545, y + 48).lineWidth(0.6).stroke();
    doc.font('Times-Bold').fontSize(10.5).text(p.foot[0] || '', 340, y + 52, { width: 235, align: 'center' });
    doc.font('Times-Roman').fontSize(10).text(p.foot.slice(1).join('\n'), 340, doc.y, { width: 235, align: 'center' });
    return pages;
  };
  const levels = [
    { fs: 11, compact: 0 },
    { fs: 10.5, compact: 0 },
    { fs: 10, compact: 0 },
    { fs: 10, compact: 1 },
    { fs: 9.5, compact: 1 },
    { fs: 9, compact: 1 },
    { fs: 8.5, compact: 1 },
    { fs: 8, compact: 1 },
  ];
  let lv = levels.find((t) => main(new PDF({ size: 'A4', margin: 40 }), t, false) === 1),
    split = false;
  if (!lv) {
    lv = levels[levels.length - 1];
    split = true;
  }
  const doc = new PDF({ size: 'A4', margin: 40, info });
  doc.pipe(out);
  mark(doc);
  main(doc, lv, split);

  // Annexures: exactly one page each; every image on that page, frames hugging the images.
  for (const [label, list] of p.annex) {
    doc.addPage();
    doc.font('Times-Bold').fontSize(13).text(label, 40, 40, { width: 515, align: 'left' });
    doc.moveTo(40, 62).lineTo(555, 62).lineWidth(0.8).stroke();
    const dims = list.map((b) => {
        try {
          const m = doc.openImage(b);
          return [m.width, m.height];
        } catch {
          return null;
        }
      }),
      L = fitLayout(dims, 515, 724, 12, 7);
    L.items.forEach((f, i) => {
      if (!dims[i]) return;
      const x = 40 + f.x,
        y = 74 + f.y;
      doc.rect(x, y, f.fw, f.fh).lineWidth(1.4).stroke();
      doc.rect(x + 2.5, y + 2.5, f.fw - 5, f.fh - 5).lineWidth(0.4).stroke();
      try {
        doc.image(list[i], x + f.pad, y + f.pad, { width: f.w, height: f.h });
      } catch {}
    });
  }
  doc.end();
}

export function word(a, c, signed) {
  const p = parts(a, c, signed),
    probe = new PDF({ autoFirstPage: false });
  const text = (t, o = {}) =>
    new d.Paragraph({
      alignment: 'center',
      ...o,
      children: [new d.TextRun({ text: t, bold: o.bold, font: 'Times New Roman', size: o.size })],
    });
  const pic = (b, w, h) => {
    try {
      const m = probe.openImage(b),
        k = Math.min(w / m.width, h / m.height);
      return new d.Paragraph({
        alignment: 'center',
        spacing: { after: 120 },
        children: [
          new d.ImageRun({
            type: b[0] === 0x89 ? 'png' : 'jpg',
            data: b,
            transformation: { width: Math.round(m.width * k), height: Math.round(m.height * k) },
          }),
        ],
      });
    } catch {
      return text('');
    }
  };
  const none = { style: d.BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const noBorders = { top: none, bottom: none, left: none, right: none };
  const cell = (children, size, extra = {}) =>
    new d.TableCell({
      width: { size, type: 'pct' },
      margins: { top: 80, bottom: 80, left: 100, right: 100 },
      children,
      ...extra,
    });
  const table = (rows, extra = {}) =>
    new d.Table({
      width: { size: 100, type: 'pct' },
      rows: rows.map((cells) => new d.TableRow({ cantSplit: true, children: cells })),
      ...extra,
    });
  const logo = asset('logo.png'),
    seal = asset('seal.png');
  const kids = [
    ...(logo ? [pic(logo, 80, 80)] : []),
    ...p.head.map((t, i) => text(t, { bold: i === 1, size: i === 1 ? 32 : 22 })),
    ...p.title.map((t) => text(t, { bold: true, size: 26 })),
    text(''),
    table(
      p.rows.map(([k, v]) => [
        cell([text(k, { bold: true, alignment: 'left' })], 32),
        cell(
          String(v)
            .split('\n')
            .map((l) => text(l, { alignment: 'left' })),
          68,
        ),
      ]),
    ),
    text(''),
    text(''),
    text(''),
    // Seal on the left, signature and HOD details on the right
    table(
      [
        [
          cell([seal ? pic(seal, 100, 100) : text('')], 45, {
            borders: noBorders,
          }),
          cell(
            [
              p.sig ? pic(p.sig, 160, 60) : text(''),
              ...(p.sig ? [] : [text('')]),
              text(p.foot[0] || '', { bold: true }),
              ...p.foot.slice(1).map((t) => text(t)),
            ],
            55,
            { borders: noBorders },
          ),
        ],
      ],
      { borders: { ...noBorders, insideHorizontal: none, insideVertical: none } },
    ),
  ];
  for (const [label, list] of p.annex) {
    kids.push(text(label, { bold: true, size: 26, pageBreakBefore: true }));
    const dims = list.map((b) => {
        try {
          const m = probe.openImage(b);
          return [m.width, m.height];
        } catch {
          return null;
        }
      }),
      // printable area is about 640 x 825 px (96 dpi) = 480 x 618 pt
      L = fitLayout(dims, 480, 618, 6, 5),
      rows = [];
    for (let i = 0; i < list.length; i += L.cols)
      rows.push(
        Array.from({ length: L.cols }, (_, j) => {
          const f = L.items[i + j];
          return cell([f ? pic(list[i + j], Math.round(f.w * 1.333), Math.round(f.h * 1.333)) : text('')], 100 / L.cols, {
            verticalAlign: 'center',
          });
        }),
      );
    kids.push(table(rows));
  }
  return d.Packer.toBuffer(
    new d.Document({
      sections: [
        { properties: { page: { margin: { top: 720, bottom: 720, left: 900, right: 900 } } }, children: kids },
      ],
    }),
  );
}
