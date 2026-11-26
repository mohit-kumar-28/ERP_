# Production Deployment Readiness Guide

This guide covers preparing the School ERP Django backend and React + Vite frontend for production deployment.

---

## 1. Environment Configuration

Copy `.env.example` to `backend/.env` and `frontend/.env` and replace all placeholder values:

- `DJANGO_SECRET_KEY`: Strong 50+ character random key (**required** when `DJANGO_DEBUG=False`).
- `DJANGO_DEBUG=False`
- `DJANGO_ALLOWED_HOSTS`: Comma-separated production hostnames (e.g., `erp.yourschool.edu,api.yourschool.edu`).
- `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`: PostgreSQL 18 credentials.
- `CORS_ALLOWED_ORIGINS` & `CSRF_TRUSTED_ORIGINS`: Exact HTTPS frontend origins (e.g., `https://erp.yourschool.edu`).
- `DJANGO_SECURE_SSL_REDIRECT=True` (when behind HTTPS / reverse proxy).
- `VITE_API_BASE_URL`: Production API URL (e.g., `https://api.yourschool.edu/api`).

---

## 2. Backend Production Steps

```powershell
cd school-erp\backend
.\venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate --check
python manage.py collectstatic --noinput
python manage.py check --deploy
```

- **WSGI Server**: Serve `config.wsgi:application` using Waitress (Windows) or Gunicorn (Linux) behind Nginx/IIS/Caddy with TLS termination.
- **Static & Media Files**: Serve `STATIC_ROOT` (`staticfiles/`) via your reverse proxy or WhiteNoise. Restrict `media/` access via authenticated reverse-proxy rules (`X-Accel-Redirect` / auth_request) in production.

---

## 3. Frontend Production Build

```powershell
cd school-erp\frontend
npm ci
npm run build
```

Deploy the generated `frontend/dist/` directory to your static web server or CDN, configured with SPA fallback (`try_files $uri /index.html;`) for React Router.
