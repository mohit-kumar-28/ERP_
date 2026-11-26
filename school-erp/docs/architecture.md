# School ERP - Complete Database Architecture & Model Specification

## 1. Custom User Model (`accounts.User`)
Subclasses `django.contrib.auth.models.AbstractUser`. Configured via `AUTH_USER_MODEL = 'accounts.User'`.
- **Role Choices**: `PRINCIPAL`, `TEACHER`, `STUDENT`, `PARENT`.
- **Fields**: `id`, `username`, `email`, `first_name`, `last_name`, `role`, `phone_number`, `is_active`, `date_joined`.
- **Properties**: `is_principal`, `is_teacher`, `is_student`, `is_parent`.
- **Password**: Standard PBKDF2 with SHA256 hashing.

---

## 2. Core Academic & Entity Models

### Academic Management (`academics`)
- **`AcademicYear`**: `name` (unique), `start_date`, `end_date`, `is_active`.
  - *Validation*: `start_date < end_date`.
- **`Class`**: `name`, `academic_year` (FK), `class_teacher` (FK `teachers.Teacher`, SET_NULL, optional).
  - *Unique*: `('name', 'academic_year')`.
- **`Section`**: `academic_class` (FK `Class`), `name`.
  - *Unique*: `('academic_class', 'name')`.
- **`Subject`**: `name`, `subject_code` (unique, indexed).
- **`TeacherAssignment`**: `teacher` (FK), `section` (FK), `subject` (FK), `academic_year` (FK).
  - *Constraint*: `unique_together = ('teacher', 'section', 'subject', 'academic_year')`. Year-specific.

### Faculty Management (`teachers`)
- **`Teacher`**: `user` (1-to-1 `accounts.User`), `employee_id` (unique, indexed), `qualification`, `designation`, `joining_date`, `phone_number`, `address`, `created_at`, `updated_at`.

### Student Management (`students`)
- **`Student`**: `user` (1-to-1 `accounts.User`), `admission_number` (unique, indexed), `roll_number`, `date_of_birth`, `gender`, `address`, `admission_date`, `class_section` (FK `academics.Section`), `academic_year` (FK `academics.AcademicYear`), `status` (`ACTIVE`, `INACTIVE`, `GRADUATED`, `TRANSFERRED`).
  - *Indexes*: `['class_section', 'status']`.

### Parent & Guardian Management (`parents`)
- **`Parent`**: `user` (1-to-1 `accounts.User`), `phone_number`, `address`, `occupation`.
- **`StudentParent`**: `student` (FK `students.Student`), `parent` (FK `parents.Parent`), `relationship` (`FATHER`, `MOTHER`, `GUARDIAN`, `OTHER`), `is_primary_contact`.
  - *Constraint*: `unique_together = ('student', 'parent')` (prevents duplicate bindings; supports multiple children per parent and multiple parents per student).

---

## 3. Operational Domain Models

### Attendance Tracking (`attendance`)
- **`Attendance`**: `student` (FK), `date` (indexed), `status` (`PRESENT`, `ABSENT`, `LATE`, `LEAVE`), `marked_by` (FK `teachers.Teacher`), `remarks`, `created_at`, `updated_at`.
  - *Constraint*: `unique_together = ('student', 'date')` (enforces single daily record per student).
  - *Indexes*: `['date', 'status']`, `['student', 'date']`.

### Timetable Management (`timetable`)
- **`TimetableEntry`**: `section` (FK), `subject` (FK), `teacher` (FK), `day_of_week`, `period_number`, `start_time`, `end_time`, `academic_year` (FK).
  - *Constraint 1*: `UniqueConstraint(fields=['section', 'day_of_week', 'period_number', 'academic_year'])` (prevents double-booking a section).
  - *Constraint 2*: `UniqueConstraint(fields=['teacher', 'day_of_week', 'period_number', 'academic_year'])` (prevents double-booking a teacher).
  - *Validation*: `start_time < end_time`.

### Homework Management (`homework`)
- **`Homework`**: `teacher` (FK), `section` (FK), `subject` (FK), `title`, `description`, `assigned_date`, `due_date`, `attachment` (FileField), `created_at`.
  - *Validation*: `due_date >= assigned_date`.

### Messaging & Notice Board (`messaging`, `notices`, `notifications`)
- **`Message`**: `sender` (FK `User`), `receiver` (FK `User`), `student_context` (FK `Student`, optional), `message_text`, `sent_at`, `is_read`. Private 1-to-1 communication with context linking.
- **`Notice`**: `title`, `description`, `posted_by` (FK `User`), `audience_type` (`ALL_SCHOOL`, `TEACHERS`, `PARENTS`, `STUDENTS`, `SPECIFIC_CLASS`), `target_section` (FK `Section`, optional), `published_at`, `expiry_date`, `is_active`.
- **`Notification`**: `user` (FK `User`), `title`, `message`, `notification_type` (`HOMEWORK`, `MESSAGE`, `NOTICE`, `ATTENDANCE`, `FEES`, `EXAM`, `EVENT`, `GENERAL`), `is_read`, `created_at`.

### Fee Management (`fees`)
- **`FeeStructure`**: `academic_year` (FK), `academic_class` (FK), `fee_name`, `amount` (Decimal), `due_date`.
- **`StudentInvoice`**: `student` (FK), `fee_structure` (FK), `total_amount` (Decimal), `discount` (Decimal), `paid_amount` (Decimal), `balance_amount` (Decimal), `status` (`UNPAID`, `PARTIAL`, `PAID`, `OVERDUE`).
  - *Business Logic*: Auto-computes `balance_amount = max(0, (total - discount) - paid)` and updates payment status.
- **`Payment`**: `invoice` (FK), `amount` (Decimal), `payment_date`, `payment_method` (`CASH`, `BANK_TRANSFER`, `CHEQUE`, `ONLINE`), `transaction_reference`, `receipt_number` (unique, indexed).
  - *Validation*: `amount > 0` and `amount <= invoice.balance_amount`.

### Examinations & Results (`examinations`)
- **`Exam`**: `name`, `academic_year` (FK), `section` (FK, optional), `start_date`, `end_date`.
- **`ExamSubject`**: `exam` (FK), `subject` (FK), `maximum_marks` (Decimal), `passing_marks` (Decimal), `exam_date`.
  - *Constraint*: `unique_together = ('exam', 'subject')`.
- **`Marks`**: `exam_subject` (FK), `student` (FK), `marks_obtained` (Decimal), `entered_by` (FK `Teacher`), `is_published` (Boolean).
  - *Constraint*: `unique_together = ('exam_subject', 'student')`.
  - *Validation*: `0 <= marks_obtained <= exam_subject.maximum_marks`.
  - *Security*: Unpublished marks strictly excluded from student/parent views.

### Transportation (`transport`)
- **`Vehicle`**: `registration_number` (unique), `vehicle_type`, `capacity`.
- **`TransportRoute`**: `route_name` (unique), `vehicle` (FK, optional), `driver_name`, `driver_phone`.
- **`TransportStop`**: `route` (FK), `stop_name`, `pickup_time`, `drop_time`. Unique on `('route', 'stop_name')`.
- **`StudentTransport`**: `student` (FK), `route` (FK), `stop` (FK), `academic_year` (FK). Unique on `('student', 'academic_year')`.

### Event Calendar (`events`)
- **`Event`**: `title`, `description`, `start_datetime`, `end_datetime`, `audience_type`, `target_section` (FK, optional), `created_by` (FK `User`), `is_active`.
  - *Validation*: `start_datetime < end_datetime`.

### Reports & Audit Logging (`reports`)
- **`AuditLog`**: `actor` (FK `User`, SET_NULL), `action` (indexed tag), `model_name` (indexed), `object_id`, `description`, `timestamp` (indexed).
  - Read-only admin view; tracks attendance, marks, fee transactions, and user mutations. Zero passwords or tokens logged.
