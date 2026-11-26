# School ERP Management System

A production-quality School ERP Management System built with a clean white and navy blue interface, robust modular Django backend, role-based authorization, and real PostgreSQL database integration.

---

## 1. Technology Stack

- **Frontend**: React.js 19 + Vite 8
- **Styling**: Tailwind CSS v4
- **Backend**: Python 3.12 + Django 5.2 + Django REST Framework 3.18
- **Database**: PostgreSQL 18 (psycopg 3)
- **Authentication**: Custom User Model (`accounts.User`) with PBKDF2 password hashing and 4 distinct roles (Principal, Teacher, Student, Parent).
- **API Communication**: Axios (with base URL, credentials, and interceptors support)
- **Routing**: React Router DOM v7
- **Icons**: Lucide React
- **CORS**: django-cors-headers

---

## 2. Project Architecture & Installed Domain Applications

```text
school-erp/
├── backend/                  # Django REST Framework backend
│   ├── config/               # Settings with PostgreSQL env, AUTH_USER_MODEL, and CORS
│   ├── accounts/             # Custom User model (Principal, Teacher, Student, Parent)
│   ├── academics/            # AcademicYear, Class, Section, Subject, TeacherAssignment
│   ├── teachers/             # Faculty profiles, employee IDs, and designations
│   ├── students/             # Student records, roll numbers, admissions, and status
│   ├── parents/              # Parent profiles and multi-child StudentParent bindings
│   ├── attendance/           # Daily student & class attendance with duplicate checks
│   ├── timetable/            # Conflict-free period scheduling for sections & teachers
│   ├── homework/             # Digital assignment publishing, attachments, and due dates
│   ├── messaging/            # Role-guarded teacher-parent 1-to-1 messaging
│   ├── notices/              # Role-targeted institutional announcements
│   ├── notifications/        # User-specific real-time alerts
│   ├── fees/                 # Fee structures, student invoices, and payment ledger
│   ├── examinations/         # Exam schedules, subject papers, and grade publication
│   ├── transport/            # Fleet vehicles, routes, stops, and student allocations
│   ├── events/               # Institutional academic and extracurricular calendar
│   ├── reports/              # Immutable audit logging for security compliance
│   ├── requirements.txt      # Python dependencies
│   ├── .env.example          # Backend environment template
│   └── manage.py             # Django management CLI
├── frontend/                 # React.js + Vite frontend
│   ├── src/
│   │   ├── components/       # Common design system (Logo, Button, Card, Input) & Landing
│   │   ├── pages/            # LandingPage and PortalSelection
│   │   ├── routes/           # React Router route definitions
│   │   ├── services/         # Axios API clients
│   │   ├── App.jsx           # Root application component
│   │   └── index.css         # Tailwind CSS v4 design system
│   ├── package.json          # Node dependencies
│   └── vite.config.js        # Vite + Tailwind configuration
├── docs/                     # Technical documentation
│   ├── architecture.md       # Comprehensive model relationship specification
│   └── database_setup.md     # PostgreSQL configuration guide
├── .env.example              # Unified environment example
├── .gitignore                # Git ignore rules
└── README.md                 # Project documentation & run guide
```

---

## 3. Database Setup (PostgreSQL)

This project strictly utilizes PostgreSQL. SQLite fallback is disabled.

1. Ensure the PostgreSQL service is running on `localhost:5432`.
2. Update your local credentials in `school-erp/backend/.env`:
   ```env
   DB_NAME=school_erp_db
   DB_USER=postgres
   DB_PASSWORD=your_actual_local_password
   DB_HOST=localhost
   DB_PORT=5432
   ```
3. Create the database:
   ```powershell
   & "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -c "CREATE DATABASE school_erp_db;"
   ```
4. Run migrations:
   ```powershell
   cd school-erp\backend
   .\venv\Scripts\activate
   python manage.py migrate
   ```

---

## 4. Running the Application & Initial Principal Setup

### Create the Initial Principal Account (One-Time Setup)
Before logging in for the first time on a fresh school database, create the Principal account interactively using the virtual environment:

```powershell
cd school-erp\backend
.\venv\Scripts\python.exe manage.py create_initial_principal
```

You will be prompted for the Principal's full name, email, username, and a hidden password (validated against Django's password validators). If a Principal account already exists, the command stops safely without creating duplicates.

### Backend (Django)
```powershell
cd school-erp\backend
.\venv\Scripts\activate
python manage.py check
python manage.py runserver
```
*API & Admin accessible at:* `http://localhost:8000/`

### Frontend (React + Vite)
```powershell
cd school-erp\frontend
npm run dev
```
*Web application accessible at:* `http://localhost:5173/`

---

## 5. Automated Testing & Verification

Run the full backend test suite across all domain apps:

```powershell
cd school-erp\backend
.\venv\Scripts\python.exe manage.py test accounts academics teachers students attendance timetable homework notices notifications fees examinations transport events reports
```

Run system, migration, and frontend build checks:

```powershell
# Backend checks
cd school-erp\backend
.\venv\Scripts\python.exe manage.py check
.\venv\Scripts\python.exe manage.py makemigrations --check --dry-run
.\venv\Scripts\python.exe manage.py migrate --check

# Frontend production build
cd ..\frontend
npm run build
```

---

## 6. API Overview

| Module | Base Endpoint |
| --- | --- |
| Authentication & Profile | `/api/auth/` (`/login/`, `/logout/`, `/token/refresh/`, `/me/`, `/change-password/`, `/parent/children/`) |
| Academics & Assignments | `/api/academics/` |
| Teachers, Students & Parents | `/api/teachers/`, `/api/students/`, `/api/parents/` |
| Attendance | `/api/attendance/` |
| Timetable | `/api/timetable/` |
| Homework & Submissions | `/api/homework/` |
| Notices & Notifications | `/api/notices/`, `/api/notifications/` |
| Fees & Payments | `/api/fees/` |
| Examinations & Results | `/api/examinations/` |
| Transport | `/api/transport/` |
| Events & Calendar | `/api/events/` |
| Reports, Audit Logs & Dashboards | `/api/reports/` (`/analytics/`, `/audit-logs/`, `/dashboard/`) |

---

## 7. Operations, Backups & Deployment

- **Backup & Recovery**: [docs/backup_and_recovery.md](docs/backup_and_recovery.md)
- **Scheduled Management Commands**: [docs/scheduled_tasks.md](docs/scheduled_tasks.md)
- **Production Deployment Guide**: [docs/deployment_readiness.md](docs/deployment_readiness.md)
- **Architecture & Database Setup**: [docs/architecture.md](docs/architecture.md), [docs/database_setup.md](docs/database_setup.md)
