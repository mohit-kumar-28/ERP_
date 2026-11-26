# PostgreSQL Database Setup & Connectivity Guide

## 1. Engine Requirements
- **Database Engine**: PostgreSQL (Strictly enforced; SQLite fallback is completely disabled).
- **PostgreSQL Version Detected**: 18.4 (`C:\Program Files\PostgreSQL\18\bin\psql.exe`).
- **Connection Port**: `5432` on `localhost`.

---

## 2. Setting Your Local Credentials

> [!IMPORTANT]
> **Authentication Action Required**:
> The PostgreSQL connection test returned `FATAL: password authentication failed for user "postgres"`.
> Open [school-erp/backend/.env](file:///c:/Users/BIT/Desktop/erp/school-erp/backend/.env) locally on your machine and update `DB_PASSWORD` with your local PostgreSQL password:
>
> ```env
> DB_NAME=school_erp_db
> DB_USER=postgres
> DB_PASSWORD=your_actual_local_password
> DB_HOST=localhost
> DB_PORT=5432
> ```
> *Note: Never paste your password into the chat. Keep it secure in your local `.env` file.*

---

## 3. Provisioning the Database

Ensure the database `school_erp_db` exists in your PostgreSQL instance:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -c "CREATE DATABASE school_erp_db;"
```

---

## 4. Applying Migrations

Once your password in `.env` is updated and the database exists:

```powershell
cd school-erp\backend
.\venv\Scripts\activate
python manage.py migrate
```

All 16 app migration files (`0001_initial.py`) have already been generated and are queued ready to apply:
1. `accounts` (Custom User model)
2. `academics` (AcademicYear, Class, Section, Subject, TeacherAssignment)
3. `teachers` (Teacher)
4. `students` (Student)
5. `parents` (Parent, StudentParent)
6. `attendance` (Attendance)
7. `timetable` (TimetableEntry)
8. `homework` (Homework)
9. `messaging` (Message)
10. `notices` (Notice)
11. `notifications` (Notification)
12. `fees` (FeeStructure, StudentInvoice, Payment)
13. `examinations` (Exam, ExamSubject, Marks)
14. `transport` (Vehicle, TransportRoute, TransportStop, StudentTransport)
15. `events` (Event)
16. `reports` (AuditLog)
