# PostgreSQL Backup & Recovery Guide

This document defines the backup, verification, and safe recovery procedures for the School ERP PostgreSQL 18 database and uploaded media files.

---

## 1. PostgreSQL Database Backup (`pg_dump`)

Create a compressed custom-format dump of `school_erp_db`:

```powershell
# Set backup directory
$BackupDir = "C:\Backups\SchoolERP"
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"

# Run pg_dump (custom format -Fc is compressed and supports selective pg_restore)
& "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" `
  -U postgres `
  -h localhost `
  -p 5432 `
  -F c `
  -b `
  -v `
  -f "$BackupDir\school_erp_db_$Timestamp.dump" `
  school_erp_db
```

---

## 2. Backup Verification

Always verify the archive integrity before trusting a backup:

```powershell
# List contents of the dump archive to confirm readability and table coverage
& "C:\Program Files\PostgreSQL\18\bin\pg_restore.exe" `
  --list "$BackupDir\school_erp_db_$Timestamp.dump" | Select-Object -First 40
```

---

## 3. Media File Backup

Uploaded attachments (homework files, notices, event attachments) reside in `school-erp/backend/media/`. Back them up alongside the database dump:

```powershell
Compress-Archive `
  -Path "C:\Users\BIT\Desktop\erp\school-erp\backend\media\*" `
  -DestinationPath "$BackupDir\school_erp_media_$Timestamp.zip" `
  -Force
```

---

## 4. Safe Restore Procedure (`pg_restore`)

> **WARNING**: Never run destructive restore commands directly against a live production database without taking a fresh safety snapshot first and stopping application servers.

1. **Stop Django / Gunicorn / Waitress** so no writes occur during restore.
2. **Verify the backup file** with `pg_restore --list`.
3. **Restore into a fresh staging/recovery database first** to validate data integrity:
   ```powershell
   & "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -c "CREATE DATABASE school_erp_restore_test;"
   & "C:\Program Files\PostgreSQL\18\bin\pg_restore.exe" `
     -U postgres -h localhost -p 5432 `
     -d school_erp_restore_test `
     -v "$BackupDir\school_erp_db_<TIMESTAMP>.dump"
   ```
4. **Restore media files**:
   ```powershell
   Expand-Archive -Path "$BackupDir\school_erp_media_<TIMESTAMP>.zip" -DestinationPath "C:\Users\BIT\Desktop\erp\school-erp\backend\media" -Force
   ```
5. **Run Django checks** against the restored database (`python manage.py migrate --check` and `python manage.py check`) before switching traffic.
