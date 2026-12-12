# Activity Register – Sangameshwar College, Solapur

Folder layout (keep both folders side by side):

    project/
      backend/    Node + Express + MongoDB API (also serves the website)
      frontend/   React (Vite) source

## Deploy (one server)
1. `cd frontend && npm ci && npm run build`   → creates `frontend/dist`
2. `cd ../backend && npm ci --omit=dev`
3. Copy `.env.example` to `.env`, fill in MONGO_URI, JWT_SECRET (32+ chars), ADMIN_PASS, APP_URL.
4. `npm start`  → site + API on PORT (default 5000). Put Nginx/Caddy (HTTPS) in front.
   Health check: `GET /health`.

On first start the super-admin (ADMIN_USER / ADMIN_PASS) and the default dropdown lists are created.
QR codes: in a report preview click **QR code**, choose signature / PDF or Word / validity. The link `/s/<token>` is public (no login) but unguessable and can expire; set `APP_URL` so the QR always points to your real domain.

Log in, then add HOD logins from **Departments**.

## Keep safe
- Back up the MongoDB database **and** the `uploads/` folder (signatures, annexure images).
- Logo, seal and default signature used in reports live in `backend/assets/`. Replace the PNGs to change them.
- Run `npm test` in `backend/` against a running server to check logins, uploads and PDF/Word export.
