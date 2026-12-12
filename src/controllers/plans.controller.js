import { TeachingPlan } from '../models/index.js';
import { fail } from '../utils/http.js';
import { planPdf, planWord } from '../services/plan.service.js';

const str = (v, n = 4000) => String(v ?? '').trim().slice(0, n);
const arr = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
export const TYPES = ['CAT I', 'CAT II', 'CAT III', 'SEE'];
const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
const extra = (o) =>
  Object.fromEntries(
    Object.entries(o && typeof o === 'object' ? o : {})
      .slice(0, 20)
      .map(([k, v]) => [str(k, 100), str(v, 200)])
      .filter(([k, v]) => k && v),
  );
export const clean = (b = {}) => ({
  faculty: str(b.faculty, 200),
  department: str(b.department, 200),
  academicYear: str(b.academicYear, 30),
  courseTitle: str(b.courseTitle, 300),
  extra: extra(b.extra),
  programme: str(b.programme, 100),
  semester: str(b.semester, 10),
  code: str(b.code, 60),
  credits: str(b.credits, 20),
  contactHours: str(b.contactHours, 20),
  totalHours: str(b.totalHours, 20),
  los: arr(b.los, 50).map((x) => str(x)).filter(Boolean),
  cos: arr(b.cos, 50)
    .map((c) => ({ description: str(c?.description), bloom: str(c?.bloom, 60) }))
    .filter((c) => c.description),
  methods: arr(b.methods, 50).map((x) => str(x, 200)).filter(Boolean),
  units: arr(b.units, 100).map((u) => ({
    topic: str(u?.topic),
    hours: str(u?.hours, 10),
    from: date(u?.from),
    to: date(u?.to),
    aids: arr(u?.aids, 30).map((x) => str(x, 200)).filter(Boolean),
  })),
  assess: TYPES.map((type) => {
    const a = arr(b.assess).find((x) => x?.type === type) || {};
    return {
      type,
      mode: str(a.mode, 40),
      weight: str(a.weight, 60),
      cos: arr(a.cos, 50).map(Number).filter((n) => Number.isInteger(n) && n > 0),
    };
  }),
  resources: arr(b.resources, 100).map((x) => str(x, 600)).filter(Boolean),
});
const find = async (req, write) =>
  (await TeachingPlan.findOne({
    _id: req.params.id,
    ...(req.user.role !== 'admin' && { owner: req.user._id }),
  })) || fail(write ? 403 : 404, 'Record not found');

export const list = async (req, res) =>
  res.json(
    await TeachingPlan.find(req.user.role === 'admin' ? {} : { owner: req.user._id }).sort({ updatedAt: -1 }),
  );
export const get = async (req, res) => res.json(await find(req));
export const save = async (req, res) => {
  const data = clean(req.body?.data ?? req.body);
  if (!data.department) fail(400, 'Enter the name of the department');
  if (!data.courseTitle) fail(400, 'Enter the course title');
  const o = req.params.id ? await find(req, true) : new TeachingPlan({ owner: req.user._id });
  o.department = data.department;
  o.data = data;
  await o.save();
  res.json(o);
};
export const remove = async (req, res) => {
  await (await find(req, true)).deleteOne();
  res.json({});
};
export const exportPlan = async (req, res) => {
  const o = await find(req),
    f = req.params.format;
  if (!['pdf', 'docx'].includes(f)) fail(400, 'Format must be pdf or docx');
  const name = `Teaching-Plan-${o.data.courseTitle || o.department}`.replace(/[^\w.-]+/g, '_').slice(0, 80);
  if (f === 'pdf') {
    res.set('Content-Disposition', `${req.query.inline ? 'inline' : 'attachment'}; filename="${name}.pdf"`).type('pdf');
    planPdf(o.data, res);
  } else res.attachment(name + '.docx').send(await planWord(o.data));
};
