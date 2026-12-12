import bcrypt from 'bcryptjs';
import { User, List } from '../models/index.js';
import { fail, pick, password } from '../utils/http.js';
import { settings } from '../services/settings.service.js';
const save = async (req, res) => {
  const u = req.params.id ? await User.findOne({ _id: req.params.id, role: 'hod' }) : new User();
  if (!u) fail(404, 'HOD ID not found');
  Object.assign(
    u,
    pick(req.body, [
      'username',
      'department',
      'hodName',
      'designation',
      'qualification',
      'mobile',
      'email',
    ]),
  );
  if (req.body.password) {
    u.password = await bcrypt.hash(password(req.body.password), 10);
    u.changedAt = new Date();
  }
  if (!u.password || !u.department || !u.hodName)
    fail(400, 'Department, HOD name and password are required');
  if (req.file) u.signature = '/uploads/' + req.file.filename;
  await u.save();
  res.json(u);
};
const clean = (v) => [
  ...new Set((Array.isArray(v) ? v : []).map((x) => String(x).trim()).filter(Boolean)),
];
export const listUsers = async (req, res) =>
  res.json(await User.find({ role: 'hod' }).sort('department'));
export const createUser = save;
export const updateUser = save;
export const deleteUser = async (req, res) => {
  await User.deleteOne({ _id: req.params.id, role: 'hod' });
  res.json({});
};
export const listOptions = async (req, res) => res.json(await List.find());
const FORMS = ['Activity form', 'Program Outcome (PO) form', 'Teaching Plan form'];
// Activity form: a new activity category (parent list). PO / Teaching Plan form: a new dropdown field for that form.
export const createCategory = async (req, res) => {
  const key = String(req.body.key || '').trim(),
    form = FORMS.includes(req.body.form) ? req.body.form : FORMS[0];
  if (!key) fail(400, 'Enter the category name');
  res.json(
    await List.create(
      form === FORMS[0]
        ? { key, parent: true, values: clean(req.body.values) }
        : { key, form, custom: true, values: clean(req.body.values) },
    ),
  );
};
export const updateOptions = async (req, res) => {
  const l = await List.findById(req.params.id);
  if (!l) fail(404, 'List not found');
  if (req.body.values) l.values = clean(req.body.values);
  if (req.body.key && (l.parent || l.custom)) l.key = String(req.body.key);
  await l.save();
  res.json(l);
};
export const deleteCategory = async (req, res) => {
  await List.deleteOne({ _id: req.params.id, $or: [{ parent: true }, { custom: true }] });
  res.json({});
};
export const getSettings = async (req, res) => res.json(await settings());
export const updateSettings = async (req, res) => {
  const x = await settings();
  Object.assign(
    x,
    pick(req.body, ['collegeName', 'address', 'accreditation', 'welcome', 'notice']),
  );
  await x.save();
  res.json(x);
};
