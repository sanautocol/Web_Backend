import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';
import { fail } from '../utils/http.js';
export const auth = async (req, res, n) => {
  let t;
  try {
    t = jwt.verify(req.headers.authorization?.split(' ')[1], process.env.JWT_SECRET);
  } catch {
    fail(401, 'Please sign in again');
  }
  req.user = await User.findById(t.id);
  if (!req.user || (req.user.changedAt && t.iat < Math.floor(req.user.changedAt / 1000)))
    fail(401, 'Please sign in again');
  n();
};
export const admin = (req, res, n) =>
  req.user.role === 'admin' ? n() : fail(403, 'Super admin only');
