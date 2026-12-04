# Deployment Guide — Dentora

Dentora is built with `output: "standalone"` in `next.config.ts` so it deploys cleanly both to **Docker / self-hosted VPS infrastructure** and to **Vercel** (backed by managed PostgreSQL).

---

## 1. Self-Hosted Docker Deployment (Recommended for Clinic Pilot & Dedicated Hosting)

### Prerequisites
- Docker Engine & Docker Compose v2
- Domain name pointing to your server + reverse proxy (Caddy or Nginx) terminating HTTPS

### Steps
1. Configure production environment variables (never reuse demo secrets):
   ```bash
   export POSTGRES_PASSWORD="$(openssl rand -hex 24)"
   export AUTH_SECRET="$(openssl rand -hex 32)"
   export NEXT_PUBLIC_DEMO_MODE="false"
   export NEXT_PUBLIC_APP_NAME="Dentora"
   ```
2. Build and start PostgreSQL 17 and the Next.js standalone server:
   ```bash
   docker compose up -d --build
   ```
3. Run database migrations inside the web container (or via one-off runner):
   ```bash
   docker compose exec web npx prisma migrate deploy
   ```
4. Verify health check:
   ```bash
   curl -fsS http://127.0.0.1:3000/api/health
   ```

### Reverse Proxy & HTTPS (Caddy Example)
```caddyfile
app.yourclinicdomain.ba {
    encode gzip zstd
    reverse_proxy 127.0.0.1:3000
    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"
    }
}
```

---

## 2. Vercel Preview / Demo Deployment
1. Provision a separate **demo-only** PostgreSQL database (never connect a public demo to a live clinical database).
2. Set Vercel environment variables: `DATABASE_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_APP_NAME=Dentora`, `NEXT_PUBLIC_DEMO_MODE=true`.
3. Note on file storage: On serverless platforms with ephemeral filesystems (such as Vercel), replace `src/lib/storage/private-storage.ts` filesystem calls with private S3-compatible object storage (e.g., private S3 / R2 / Supabase Storage signed URLs) before accepting persistent production uploads.

---

## 3. Environment Isolation
Keep separate databases, `AUTH_SECRET` values, and storage roots for **Local**, **Demo**, **Staging**, and **Production**.
