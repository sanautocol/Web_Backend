// Shared PDF branding: faint college-logo watermark on every page + rounded light-yellow header box.
import fs from 'fs';
import path from 'path';
import { ASSET_DIR } from '../config/env.js';

const rd = (n) => {
  try {
    return fs.readFileSync(path.join(ASSET_DIR, n));
  } catch {
    return null;
  }
};
const logo = rd('logo.png'),
  seal = rd('seal.png');

export const box = (doc, x, y, w, h) => {
  doc.save();
  doc.lineWidth(1.2).roundedRect(x, y, w, h, 14).fillAndStroke('#FFF3B0', '#C9A227');
  doc.restore();
};

// Call once right after `new PDF(...)`: marks the current page and every page added later.
export function mark(doc) {
  const draw = () => {
    if (!logo) return;
    const { x, y } = doc, s = 300;
    try {
      doc.save();
      doc.opacity(0.1);
      doc.image(logo, (doc.page.width - s) / 2, (doc.page.height - s) / 2, { fit: [s, s], align: 'center', valign: 'center' });
      doc.restore();
    } catch {}
    doc.x = x;
    doc.y = y;
  };
  draw();
  doc.on('pageAdded', draw);
}

// Centered text lines inside the box. lines: [[text, font, size], ...]
export function banner(doc, lines, x, w) {
  const y = doc.y, S = 60, iw = w - S - 34;
  const hs = lines.map(([t, f, s]) => (doc.font(f).fontSize(s), doc.heightOfString(t, { width: iw })));
  const th = hs.reduce((a, b) => a + b, 0),
    h = Math.max(th + 16, S + 16);
  box(doc, x, y, w, h);
  [[logo, x + 12]].forEach(([b, bx]) => {
    try {
      b && doc.image(b, bx, y + (h - S) / 2, { fit: [S, S], align: 'center', valign: 'center' });
    } catch {}
  });
  let yy = y + (h - th) / 2;
  lines.forEach(([t, f, s], i) => {
    doc.fillColor('#000').font(f).fontSize(s).text(t, x + S + 22, yy, { width: iw, align: 'center' });
    yy += hs[i];
  });
  doc.moveTo(x, y + h + 6).lineTo(x + w, y + h + 6).lineWidth(1.2).stroke();
  doc.x = x;
  doc.y = y + h + 12;
}
