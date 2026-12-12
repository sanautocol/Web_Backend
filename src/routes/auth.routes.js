import { Router } from 'express';
import * as c from '../controllers/auth.controller.js';
import { auth } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import rateLimit from 'express-rate-limit';
const limit = rateLimit({
  windowMs: 15 * 60e3,
  limit: 20,
  message: { error: 'Too many attempts. Try again in 15 minutes.' },
});
const r = Router();
r.post('/login', limit, c.login);
r.get('/me', auth, c.me);
r.put('/profile', auth, upload.single('photo'), c.updateProfile);
r.post('/forgot', limit, c.forgotPassword);
r.post('/reset', limit, c.resetPassword);
export default r;
