# Scheduled Management Commands & Windows Task Scheduler Setup

The School ERP includes three recurring Django management commands. **None of these commands run automatically unless configured in Windows Task Scheduler (or cron on Linux).**

---

## 1. Command Reference

| Command | Purpose | Recommended Schedule |
| --- | --- | --- |
| `publish_scheduled_notices` | Publishes due scheduled notices (`scheduled_for <= now`) and sends deduplicated notifications. | Every 15 minutes |
| `process_overdue_fees` | Marks overdue invoices, applies configured late fees once (`late_fee_applied=True`), and sends upcoming/overdue alerts. | Daily at `08:00 AM` |
| `send_event_reminders --hours 24` | Sends deduplicated reminder notifications once (`reminder_sent=True`) for published events starting within 24 hours. | Hourly |

### Common Execution Environment
- **Working Directory (`Start in`)**: `C:\Users\BIT\Desktop\erp\school-erp\backend`
- **Python Executable**: `C:\Users\BIT\Desktop\erp\school-erp\backend\venv\Scripts\python.exe`

---

## 2. Exact Commands & Logging

```powershell
# 1. Publish scheduled notices
C:\Users\BIT\Desktop\erp\school-erp\backend\venv\Scripts\python.exe manage.py publish_scheduled_notices >> C:\Users\BIT\Desktop\erp\school-erp\backend\logs\notices_cron.log 2>&1

# 2. Process overdue fees
C:\Users\BIT\Desktop\erp\school-erp\backend\venv\Scripts\python.exe manage.py process_overdue_fees >> C:\Users\BIT\Desktop\erp\school-erp\backend\logs\fees_cron.log 2>&1

# 3. Send event reminders (24h lookahead)
C:\Users\BIT\Desktop\erp\school-erp\backend\venv\Scripts\python.exe manage.py send_event_reminders --hours 24 >> C:\Users\BIT\Desktop\erp\school-erp\backend\logs\events_cron.log 2>&1
```

---

## 3. Windows Task Scheduler Setup Guide

For each command:
1. Open **Task Scheduler** (`taskschd.msc`) -> **Create Task...**
2. **General**: Name it (e.g., `SchoolERP - Event Reminders`), select *Run whether user is logged on or not*.
3. **Triggers**:
   - `publish_scheduled_notices`: Daily, repeat task every **15 minutes** indefinitely.
   - `process_overdue_fees`: Daily at **08:00:00**.
   - `send_event_reminders`: Daily, repeat task every **1 hour** indefinitely.
4. **Actions**:
   - **Action**: `Start a program`
   - **Program/script**: `C:\Users\BIT\Desktop\erp\school-erp\backend\venv\Scripts\python.exe`
   - **Add arguments**: `manage.py send_event_reminders --hours 24` (or the respective command)
   - **Start in (optional)**: `C:\Users\BIT\Desktop\erp\school-erp\backend`
5. **Settings & Failure Handling**:
   - Check *If the task fails, restart every 5 minutes* (up to 3 attempts).
   - Monitor exit codes and log files in `backend\logs\`.
