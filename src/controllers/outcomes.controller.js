import { Outcome } from '../models/index.js';
import { fail } from '../utils/http.js';
import { outcomePdf, outcomeWord } from '../services/outcome.service.js';

const str = (v, n = 4000) => String(v ?? '').trim().slice(0, n);
const extra = (o) =>
  Object.fromEntries(
    Object.entries(o && typeof o === 'object' ? o : {})
      .slice(0, 20)
      .map(([k, v]) => [str(k, 100), str(v, 200)])
      .filter(([k, v]) => k && v),
  );
// Cleans whatever the browser sent into the exact shape the report needs.
export const clean = (b = {}) => ({
  department: str(b.department, 200),
  courseTitle: str(b.courseTitle, 300),
  extra: extra(b.extra),
  date: /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : '',
  psos: (Array.isArray(b.psos) ? b.psos : [])
    .slice(0, 50)
    .map((p) => ({ title: str(p?.title, 300), description: str(p?.description) }))
    .filter((p) => p.title || p.description),
  courses: (Array.isArray(b.courses) ? b.courses : []).slice(0, 100).map((c) => ({
    className: str(c?.className, 100),
    semester: str(c?.semester, 30),
    title: str(c?.title, 300),
    code: str(c?.code, 60),
    cos: (Array.isArray(c?.cos) ? c.cos : [])
      .slice(0, 50)
      .map((x) => str(typeof x === 'string' ? x : x?.description))
      .filter(Boolean),
  })),
});
const find = async (req, write) =>
  (await Outcome.findOne({
    _id: req.params.id,
    ...(req.user.role !== 'admin' && { owner: req.user._id }),
  })) || fail(write ? 403 : 404, 'Record not found');

export const list = async (req, res) =>
  res.json(
    await Outcome.find(req.user.role === 'admin' ? {} : { owner: req.user._id }).sort({ updatedAt: -1 }),
  );
export const get = async (req, res) => res.json(await find(req));
export const save = async (req, res) => {
  const data = clean(req.body?.data ?? req.body);
  if (!data.department) fail(400, 'Enter the name of the department');
  if (!data.courses.length && !data.psos.length) fail(400, 'Add at least one PSO or one course');
  const o = req.params.id ? await find(req, true) : new Outcome({ owner: req.user._id });
  o.department = data.department;
  o.data = data;
  await o.save();
  res.json(o);
};
export const remove = async (req, res) => {
  await (await find(req, true)).deleteOne();
  res.json({});
};
export const exportOutcome = async (req, res) => {
  const o = await find(req),
    f = req.params.format;
  if (!['pdf', 'docx'].includes(f)) fail(400, 'Format must be pdf or docx');
  const name = `COs-PSOs-${o.department}`.replace(/[^\w.-]+/g, '_').slice(0, 80);
  if (f === 'pdf') {
    res.set('Content-Disposition', `${req.query.inline ? 'inline' : 'attachment'}; filename="${name}.pdf"`).type('pdf');
    outcomePdf(o.data, res);
  } else res.attachment(name + '.docx').send(await outcomeWord(o.data));
};
