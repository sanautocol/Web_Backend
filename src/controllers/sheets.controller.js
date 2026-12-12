import { Minute } from '../models/index.js';
import { fail } from '../utils/http.js';
import { remove } from '../middleware/upload.js';
import { attendanceData, attendancePdf, attendanceWord, minutesData, minutesPdf, minutesWord, SIGN } from '../services/sheets.service.js';

// ----- Attendance sheet: nothing is stored, the file is built from the form -----
export const attendanceExport = async (req, res) => {
  const f = req.params.format;
  if (!['pdf', 'docx'].includes(f)) fail(400, 'Format must be pdf or docx');
  const x = attendanceData(req.body);
  if (!x.cols.length) fail(400, 'Add at least one column');
  if (f === 'pdf') {
    res.set('Content-Disposition', 'inline; filename="attendance-sheet.pdf"').type('pdf');
    attendancePdf(x, res);
  } else res.attachment('attendance-sheet.docx').send(await attendanceWord(x));
};

// ----- Minutes of Meeting -----
const find = async (req, write) =>
  (await Minute.findOne({ _id: req.params.id, ...(req.user.role !== 'admin' && { owner: req.user._id }) })) ||
  fail(write ? 403 : 404, 'Minutes not found');
export const minutesList = async (req, res) =>
  res.json(await Minute.find(req.user.role === 'admin' ? {} : { owner: req.user._id }).sort({ updatedAt: -1 }));
export const minutesSave = async (req, res) => {
  const old = [];
  try {
    const body = JSON.parse(req.body.data || '{}'),
      data = minutesData(body),
      dept = req.user.role === 'admin' ? String(body.department || '').trim() : req.user.department;
    if (!dept) fail(400, 'Choose the department');
    const m = req.params.id ? await find(req, true) : new Minute({ owner: req.user._id });
    for (const [k] of SIGN) {
      const f = (req.files || []).find((x) => x.fieldname === 'sig_' + k),
        prev = m.data?.sign?.[k]?.signature;
      if (f) {
        prev && old.push(prev);
        data.sign[k].signature = '/uploads/' + f.filename;
      } else if (data.sign[k].signature && data.sign[k].signature !== prev) data.sign[k].signature = prev || '';
      else if (!data.sign[k].signature && prev) old.push(prev);
    }
    m.department = dept;
    m.data = data;
    await m.save();
    remove(old);
    res.json(m);
  } catch (e) {
    remove((req.files || []).map((f) => '/uploads/' + f.filename));
    throw e;
  }
};
export const minutesDelete = async (req, res) => {
  const m = await find(req, true);
  await m.deleteOne();
  remove(SIGN.map(([k]) => m.data?.sign?.[k]?.signature).filter(Boolean));
  res.json({});
};
export const minutesExport = async (req, res) => {
  const m = await find(req),
    f = req.params.format;
  if (!['pdf', 'docx'].includes(f)) fail(400, 'Format must be pdf or docx');
  const name = `Minutes-${m.department}-${m.data.date || ''}`.replace(/[^\w.-]+/g, '_').slice(0, 80);
  if (f === 'pdf') {
    res.set('Content-Disposition', `${req.query.inline ? 'inline' : 'attachment'}; filename="${name}.pdf"`).type('pdf');
    minutesPdf(m.data, m.department, res);
  } else res.attachment(name + '.docx').send(await minutesWord(m.data, m.department));
};
