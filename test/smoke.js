// Run against a running server:  npm test   (needs ADMIN_USER / ADMIN_PASS in .env)
// Creates a temporary HOD + activity, checks the main flows, then deletes them.
try { process.loadEnvFile?.('.env'); } catch {}
import fs from 'fs';
const B = `http://localhost:${process.env.PORT || 5000}/api`;
const call = (u, o = {}, t) =>
  fetch(B + u, { ...o, headers: { ...o.headers, ...(t && { Authorization: 'Bearer ' + t }) } });
const ok = (c, m) => {
  console.log(c ? 'PASS' : 'FAIL', m);
  if (!c) process.exitCode = 1;
};
const json = (b) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
const login = async (username, password) => (await (await call('/login', json({ username, password }))).json()).token;
const admin = await login(process.env.ADMIN_USER || 'admin', process.env.ADMIN_PASS);
ok(admin, 'admin login');
const u = new FormData();
const name = 'smoke' + Date.now();
Object.entries({ username: name, password: 'Smoke#12345', department: 'Smoke Test', hodName: 'Smoke HOD' }).forEach(([k, v]) => u.append(k, v));
u.append('signature', new Blob([fs.readFileSync('assets/signature.png')], { type: 'image/png' }), 's.png');
const hod = await (await call('/users', { method: 'POST', body: u }, admin)).json();
const h = await login(name, 'Smoke#12345');
ok(hod._id && h, 'HOD created and can log in');
ok((await call('/users', {}, h)).status === 403, 'HOD blocked from admin routes');
const body = new FormData();
body.append('data', JSON.stringify({ 'Activity Category': 'Test', 'Activity Type': 'Seminar', 'Day, Date & Time': 'Today' }));
for (const k of ['photos', 'photos', 'notice'])
  body.append(k, new Blob([fs.readFileSync('assets/seal.png')], { type: 'image/png' }), 'p.png');
const rec = await (await call('/activities', { method: 'POST', body }, h)).json();
ok(rec._id && rec.files.photos.length === 2, 'create with images');
for (const f of ['pdf', 'docx'])
  for (const s of [true, false]) {
    const r = await call(`/activities/${rec._id}/export/${f}?signed=${s}`, {}, h);
    ok(r.ok && (await r.arrayBuffer()).byteLength > 2000, `${f} export, signed=${s}`);
  }
const sh = await (await call(`/activities/${rec._id}/share`, json({ signed: true, format: 'pdf', days: 1 }), h)).json();
const pub = await fetch(`http://localhost:${process.env.PORT || 5000}${sh.path}`);
ok(sh.path && pub.ok && (await pub.arrayBuffer()).byteLength > 2000, 'QR link downloads without login');
ok((await fetch(`http://localhost:${process.env.PORT || 5000}/s/invalid-token`)).status === 404, 'invalid QR link rejected');
ok((await (await call('/stats', {}, admin)).json()).total > 0, 'stats');
ok((await call('/activities/' + rec._id, { method: 'DELETE' }, h)).ok, 'delete activity');
ok((await call('/users/' + hod._id, { method: 'DELETE' }, admin)).ok, 'delete test HOD');
