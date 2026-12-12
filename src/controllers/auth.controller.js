import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { User } from '../models/index.js';
import { fail, pick, password } from '../utils/http.js';
const sha = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
export const login = async (req, res) => {
  const u = await User.findOne({ username: String(req.body?.username) });
  if (!u || !(await bcrypt.compare(String(req.body.password), u.password)))
    fail(401, 'Wrong username or password');
  res.json({ token: jwt.sign({ id: u.id }, process.env.JWT_SECRET, { expiresIn: '8h' }), user: u });
};
export const me = (req, res) => res.json(req.user);
export const updateProfile = async (req, res) => {
  const u = req.user;
  Object.assign(u, pick(req.body, ['username', 'mobile', 'email']));
  if (req.file) u.photo = '/uploads/' + req.file.filename;
  if (req.body.password) {
    if (!(await bcrypt.compare(String(req.body.currentPassword), u.password)))
      fail(400, 'Current password is wrong');
    u.password = await bcrypt.hash(password(req.body.password), 10);
    u.changedAt = new Date();
  }
  await u.save();
  res.json(u);
};
export const forgotPassword = async (req, res) => {
  const u = await User.findOne({ username: String(req.body?.username) });
  if (u) {
    const t = crypto.randomBytes(32).toString('hex');
    u.resetHash = sha(t);
    u.resetUntil = Date.now() + 30 * 60e3;
    await u.save();
    const link = `${(process.env.APP_URL || '').replace(/\/$/, '')}/?reset=${t}`;
    if (process.env.SMTP_URL && u.email)
      nodemailer
        .createTransport(process.env.SMTP_URL)
        .sendMail({
          from: process.env.SMTP_FROM || 'no-reply@sangameshwarcollege.edu.in',
          to: u.email,
          subject: 'Reset your password',
          text: link,
        })
        .catch(console.error);
    else console.log('Password reset link for', u.username, link);
  }
  res.json({ message: 'If the account exists, a reset link has been sent' });
};
export const resetPassword = async (req, res) => {
  const u = await User.findOne({
    resetHash: sha(req.body?.token),
    resetUntil: { $gt: new Date() },
  });
  if (!u) fail(400, 'Reset link is invalid or expired');
  u.password = await bcrypt.hash(password(req.body.password), 10);
  u.changedAt = new Date();
  u.resetHash = u.resetUntil = undefined;
  await u.save();
  res.json({ message: 'Password changed' });
};
