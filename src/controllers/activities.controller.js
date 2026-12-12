import crypto from 'crypto';
import { Activity, Share } from '../models/index.js';
import { fail } from '../utils/http.js';
import { remove } from '../middleware/upload.js';
import { ANNEX, pdf, word } from '../services/export.service.js';
import { settings } from '../services/settings.service.js';
const esc = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const filter = (req) => {
  const f = {};
  if (req.department) f.department = String(req.department);
  if (req.category) f['data.Activity Category'] = String(req.category);
  if (req.type) f['data.Activity Type'] = String(req.type);
  if (req.from || req.to)
    f.createdAt = {
      ...(req.from && { $gte: new Date(req.from) }),
      ...(req.to && { $lte: new Date(req.to + 'T23:59:59.999') }),
    };
  if (req.search) {
    const x = { $regex: esc(req.search), $options: 'i' };
    f.$or = [
      'department',
      'data.Activity Type',
      'data.Activity Category',
      'data.Name of Event Coordinator',
      'data.Event Summary',
    ].map((k) => ({ [k]: x }));
  }
  return f;
};
const find = async (req, write) =>
  (await Activity.findOne({
    _id: req.params.id,
    ...(write && req.user.role !== 'admin' && { owner: req.user._id }),
  })) ||
  fail(write ? 403 : 404, write ? 'You can only change your own records' : 'Activity not found');
const save = async (req, res) => {
  try {
    const a = req.params.id
      ? await find(req, true)
      : new Activity({
          owner: req.user._id,
          department: req.user.department,
          hodName: req.user.hodName,
          signature: req.user.signature,
          files: {},
        });
    if (!a.department) fail(400, 'Sign in with a HOD ID to create activities');
    const data = Object.fromEntries(
      Object.entries(JSON.parse(req.body.data || '{}'))
        .filter(([k]) => !k.startsWith('$'))
        .map(([k, v]) => [k, String(v).slice(0, 5000)]),
    );
    if (!data['Activity Category'] || !data['Activity Type'])
      fail(400, 'Choose the activity category and type');
    const files = { ...a.files },
      old = [];
    for (const k in ANNEX) {
      const f = (req.files || []).filter((x) => x.fieldname === k);
      if (f.length) {
        old.push(...(files[k] || []));
        files[k] = f.map((x) => '/uploads/' + x.filename);
      }
    }
    a.data = data;
    a.files = files;
    await a.save();
    remove(old);
    res.json(a);
  } catch (e) {
    remove((req.files || []).map((f) => '/uploads/' + f.filename));
    throw e;
  }
};
export const listActivities = async (req, res) =>
  res.json(
    await Activity.find(filter(req.query)).sort({
      createdAt: req.query.sort === 'oldest' ? 1 : -1,
    }),
  );
export const getStats = async (req, res) => {
  const by = (k) => [{ $group: { _id: '$' + k, count: { $sum: 1 } } }, { $sort: { count: -1 } }];
  const [x] = await Activity.aggregate([
    { $match: filter(req.query) },
    {
      $facet: {
        total: [{ $count: 'n' }],
        department: by('department'),
        category: by('data.Activity Category'),
        type: by('data.Activity Type'),
      },
    },
  ]);
  res.json({ ...x, total: x.total[0]?.n || 0 });
};
export const getActivity = async (req, res) => res.json(await find(req));
export const createActivity = save;
export const updateActivity = save;
export const deleteActivity = async (req, res) => {
  const a = await find(req, true);
  await a.deleteOne();
  await Share.deleteMany({ activity: a._id });
  remove(Object.values(a.files || {}).flat());
  res.json({});
};
export const deleteFile = async (req, res) => {
  const a = await find(req, true),
    { kind, name } = req.params,
    p = '/uploads/' + name;
  if (!a.files?.[kind]?.includes(p)) fail(404, 'File not found');
  a.files = { ...a.files, [kind]: a.files[kind].filter((x) => x !== p) };
  await a.save();
  remove([p]);
  res.json(a);
};
const send = async (res, a, signed, f, inline) => {
  const c = await settings(),
    name = `${a.department}-${a.data?.['Activity Type'] || 'activity'}-report`
      .replace(/[^\w.-]+/g, '_')
      .slice(0, 80);
  if (f === 'pdf' && inline) res.set('Content-Disposition', `inline; filename="${name}.pdf"`).type('pdf');
  else res.attachment(`${name}.${f}`);
  f === 'pdf' ? pdf(a, c, signed, res) : res.send(await word(a, c, signed));
};
export const exportActivity = async (req, res) => {
  const a = await find(req),
    f = req.params.format;
  if (!['pdf', 'docx'].includes(f)) fail(400, 'Format must be pdf or docx');
  await send(res, a, req.query.signed === 'true', f);
};
// Creates an unguessable public link (for a QR code) to one finished report.
export const createShare = async (req, res) => {
  const a = await find(req),
    { signed, format, days } = req.body || {};
  if (!['pdf', 'docx'].includes(format)) fail(400, 'Choose PDF or Word');
  const d = Number(days),
    share = await Share.create({
      token: crypto.randomBytes(24).toString('base64url'),
      activity: a._id,
      signed: signed === true || signed === 'true',
      format,
      createdBy: req.user._id,
      ...(d > 0 && { expiresAt: new Date(Date.now() + Math.min(d, 365) * 864e5) }),
    });
  const path = '/s/' + share.token,
    base = (process.env.APP_URL || '').replace(/\/$/, '');
  res.json({ path, url: base ? base + path : null, expiresAt: share.expiresAt || null });
};
// Public (no login): whoever scans the QR gets the file.
export const publicShare = async (req, res) => {
  const s = await Share.findOne({ token: String(req.params.token) }),
    a = s && (await Activity.findById(s.activity));
  res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
  if (!s || !a || (s.expiresAt && s.expiresAt < new Date()))
    return res
      .status(404)
      .type('html')
      .send('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Link expired</title><body style="font-family:sans-serif;text-align:center;padding:15vh 20px"><h2>This link has expired or is not valid.</h2><p>Please ask the department for a new QR code.</p>');
  await send(res, a, s.signed, s.format, true);
};
