from datetime import date, time, timedelta
from decimal import Decimal
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import User
from academics.models import AcademicYear, Class, Section, Subject, TeacherAssignment
from attendance.models import Attendance
from examinations.models import Exam, ExamSubject, Marks, GradeScale
from fees.models import FeeStructure, StudentInvoice, Payment
from homework.models import Homework, HomeworkSubmission
from notices.models import Notice
from notifications.models import Notification
from parents.models import Parent, StudentParent
from students.models import Student
from teachers.models import Teacher
from timetable.models import TimetableEntry
from transport.models import Vehicle, Driver, TransportRoute, TransportStop, StudentTransport
from events.models import Event
from reports.models import AuditLog


class CrossModuleE2EAndSecurityTests(TestCase):
    """
    Phase 15 End-to-End Integration, Security, RBAC, and Financial Integrity Tests.
    """

    def setUp(self):
        self.client = APIClient()

        # Users
        self.principal = User.objects.create_user(
            username='e2e_principal', email='prin@school.test', password='StrongPassword@123',
            role='PRINCIPAL', first_name='Dr.', last_name='Principal'
        )
        self.teacher_user = User.objects.create_user(
            username='e2e_teacher', email='teach@school.test', password='StrongPassword@123',
            role='TEACHER', first_name='Anita', last_name='Sharma'
        )
        self.teacher_other_user = User.objects.create_user(
            username='e2e_teacher2', password='StrongPassword@123', role='TEACHER'
        )
        self.stu1_user = User.objects.create_user(
            username='e2e_student1', email='stu1@school.test', password='StrongPassword@123',
            role='STUDENT', first_name='Rohan', last_name='Verma'
        )
        self.stu2_user = User.objects.create_user(
            username='e2e_student2', email='stu2@school.test', password='StrongPassword@123',
            role='STUDENT', first_name='Meera', last_name='Verma'
        )
        self.stu_other_user = User.objects.create_user(
            username='e2e_student_other', password='StrongPassword@123', role='STUDENT'
        )
        self.parent_user = User.objects.create_user(
            username='e2e_parent', email='par@school.test', password='StrongPassword@123',
            role='PARENT', first_name='Rajesh', last_name='Verma'
        )
        self.inactive_user = User.objects.create_user(
            username='e2e_inactive', password='StrongPassword@123', role='STUDENT', is_active=False
        )

        # Profiles & Academics
        self.ay = AcademicYear.objects.create(
            name='2026-2027', start_date=date(2026, 4, 1), end_date=date(2027, 3, 31), is_active=True
        )
        self.cls10 = Class.objects.create(name='Grade 10', academic_year=self.ay)
        self.sec_a = Section.objects.create(academic_class=self.cls10, name='Section A')
        self.sec_b = Section.objects.create(academic_class=self.cls10, name='Section B')
        self.math = Subject.objects.create(name='Mathematics', subject_code='MATH-E2E')
        self.science = Subject.objects.create(name='Science', subject_code='SCI-E2E')

        self.teacher = Teacher.objects.create(
            user=self.teacher_user, employee_id='EMP-E2E-01', joining_date=date(2024, 6, 1)
        )
        self.teacher_other = Teacher.objects.create(
            user=self.teacher_other_user, employee_id='EMP-E2E-02', joining_date=date(2024, 6, 1)
        )
        TeacherAssignment.objects.create(
            teacher=self.teacher, section=self.sec_a, subject=self.math, academic_year=self.ay
        )

        self.stu1 = Student.objects.create(
            user=self.stu1_user, admission_number='E2E-001', date_of_birth=date(2011, 4, 10),
            gender='MALE', class_section=self.sec_a, academic_year=self.ay
        )
        self.stu2 = Student.objects.create(
            user=self.stu2_user, admission_number='E2E-002', date_of_birth=date(2012, 8, 15),
            gender='FEMALE', class_section=self.sec_a, academic_year=self.ay
        )
        self.stu_other = Student.objects.create(
            user=self.stu_other_user, admission_number='E2E-999', date_of_birth=date(2011, 1, 20),
            gender='MALE', class_section=self.sec_b, academic_year=self.ay
        )

        self.parent = Parent.objects.create(user=self.parent_user, phone_number='9876543210')
        StudentParent.objects.create(student=self.stu1, parent=self.parent, relationship='FATHER', is_primary_contact=True)
        StudentParent.objects.create(student=self.stu2, parent=self.parent, relationship='FATHER', is_primary_contact=False)

    def test_authentication_jwt_rotation_blacklist_and_inactive_user(self):
        # 1. Inactive user cannot authenticate
        inactive_res = self.client.post('/api/auth/login/', {
            'username': 'e2e_inactive',
            'password': 'StrongPassword@123',
        }, format='json')
        self.assertIn(inactive_res.status_code, (400, 401))

        # 2. Login via email works & returns sanitized user profile (no password)
        login_res = self.client.post('/api/auth/login/', {
            'username': 'stu1@school.test',
            'password': 'StrongPassword@123',
        }, format='json')
        self.assertEqual(login_res.status_code, 200)
        self.assertIn('access', login_res.data)
        self.assertIn('refresh', login_res.data)
        self.assertNotIn('password', login_res.data['user'])
        access1 = login_res.data['access']
        refresh1 = login_res.data['refresh']

        # 3. Refresh token rotates and blacklists old refresh token
        refresh_res = self.client.post('/api/auth/token/refresh/', {'refresh': refresh1}, format='json')
        self.assertEqual(refresh_res.status_code, 200)
        refresh2 = refresh_res.data['refresh']
        self.assertNotEqual(refresh1, refresh2)

        # Reusing rotated/blacklisted refresh1 must fail
        reuse_res = self.client.post('/api/auth/token/refresh/', {'refresh': refresh1}, format='json')
        self.assertEqual(reuse_res.status_code, 401)

        # 4. Logout blacklists refresh2
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access1}')
        logout_res = self.client.post('/api/auth/logout/', {'refresh': refresh2}, format='json')
        self.assertEqual(logout_res.status_code, 200)
        after_logout = self.client.post('/api/auth/token/refresh/', {'refresh': refresh2}, format='json')
        self.assertEqual(after_logout.status_code, 401)

        # 5. Invalid token rejected
        self.client.credentials(HTTP_AUTHORIZATION='Bearer invalid.jwt.token')
        self.assertEqual(self.client.get('/api/auth/me/').status_code, 401)

    def test_cross_module_e2e_workflows_and_rbac_isolation(self):
        # --- PRINCIPAL & TEACHER WORKFLOWS ---
        # 1. Timetable entry
        TimetableEntry.objects.create(
            academic_year=self.ay, section=self.sec_a, subject=self.math, teacher=self.teacher,
            day_of_week='MON', period_number=1, start_time=time(8, 30), end_time=time(9, 15), room_number='101'
        )

        # 2. Teacher marks attendance for Section A
        self.client.force_authenticate(self.teacher_user)
        att_res = self.client.post('/api/attendance/bulk-mark/', {
            'section_id': self.sec_a.id,
            'date': date.today().isoformat(),
            'records': [
                {'student_id': self.stu1.id, 'status': 'PRESENT'},
                {'student_id': self.stu2.id, 'status': 'LATE'},
            ]
        }, format='json')
        self.assertIn(att_res.status_code, (200, 201))

        # Teacher cannot mark attendance for unassigned Section B
        att_unauth = self.client.post('/api/attendance/bulk-mark/', {
            'section_id': self.sec_b.id,
            'date': date.today().isoformat(),
            'records': [{'student_id': self.stu_other.id, 'status': 'PRESENT'}],
        }, format='json')
        self.assertEqual(att_unauth.status_code, 403)

        # 3. Teacher creates homework; Student 1 submits; Teacher reviews
        hw = Homework.objects.create(
            teacher=self.teacher, section=self.sec_a, subject=self.math,
            title='Quadratic Equations', description='Complete exercise 4.2',
            due_date=date.today() + timedelta(days=3), max_marks=20
        )
        self.client.force_authenticate(self.stu1_user)
        sub_res = self.client.post('/api/homework/submissions/', {
            'homework': hw.id,
            'text_response': 'Completed all problems.',
        }, format='json')
        self.assertEqual(sub_res.status_code, 201)

        # 4. Principal creates Notice & Event
        self.client.force_authenticate(self.principal)
        Notice.objects.create(
            title='Annual Day', description='Celebration next month', category='EVENT',
            audience_type='ALL_SCHOOL', is_published=True, posted_by=self.principal
        )
        now = timezone.now()
        ev = Event.objects.create(
            title='Parent Orientation', description='Welcome meeting', category='PARENT_MEETING',
            start_datetime=now + timedelta(days=2), end_datetime=now + timedelta(days=2, hours=2),
            audience_type='SPECIFIC_CLASS', target_section=self.sec_a, status='PUBLISHED', created_by=self.principal
        )

        # 5. Fees: Invoice, Partial Payment, Duplicate Ref Rejected, Reversal
        fs = FeeStructure.objects.create(
            academic_year=self.ay, academic_class=self.cls10, fee_name='Annual Tuition',
            category='TUITION', amount=Decimal('10000.00'), due_date=date.today() + timedelta(days=15)
        )
        inv = StudentInvoice.objects.create(
            student=self.stu1, fee_structure=fs, billing_period='Annual',
            total_amount=Decimal('10000.00'), due_date=date.today() + timedelta(days=15)
        )
        pay1 = self.client.post('/api/fees/payments/', {
            'invoice': inv.id,
            'amount': '4000.00',
            'payment_method': 'UPI',
            'transaction_reference': 'UPI-E2E-1001',
        }, format='json')
        self.assertEqual(pay1.status_code, 201)
        inv.refresh_from_db()
        self.assertEqual(inv.paid_amount, Decimal('4000.00'))
        self.assertEqual(inv.balance_amount, Decimal('6000.00'))
        self.assertEqual(inv.status, StudentInvoice.Status.PARTIAL)

        # Duplicate transaction reference rejected
        dup_pay = self.client.post('/api/fees/payments/', {
            'invoice': inv.id,
            'amount': '1000.00',
            'payment_method': 'UPI',
            'transaction_reference': 'UPI-E2E-1001',
        }, format='json')
        self.assertEqual(dup_pay.status_code, 400)

        # Payment reversal restores balance cleanly
        pay_id = pay1.data['id']
        rev_res = self.client.post(f'/api/fees/payments/{pay_id}/reverse/', {'reason': 'Entered wrong amount'}, format='json')
        self.assertEqual(rev_res.status_code, 200)
        inv.refresh_from_db()
        self.assertEqual(inv.paid_amount, Decimal('0.00'))
        self.assertEqual(inv.balance_amount, Decimal('10000.00'))

        # 6. Examination: Teacher enters marks, CANNOT publish; Principal publishes
        GradeScale.objects.create(grade='A+', min_percentage=Decimal('90.00'), max_percentage=Decimal('100.00'), is_passing=True)
        exam = Exam.objects.create(name='Term 1', academic_year=self.ay, start_date=date.today() - timedelta(days=2), end_date=date.today() + timedelta(days=5))
        es = ExamSubject.objects.create(
            exam=exam, subject=self.math, section=self.sec_a, exam_date=date.today(),
            maximum_marks=Decimal('100.00'), passing_marks=Decimal('33.00')
        )
        mark = Marks.objects.create(exam_subject=es, student=self.stu1, marks_obtained=Decimal('92.00'), is_published=False)

        # Before publication, Student cannot access unpublished report card (403)
        self.client.force_authenticate(self.stu1_user)
        pre_pub = self.client.get(f'/api/examinations/results/report-card/?exam_id={exam.id}')
        self.assertEqual(pre_pub.status_code, 403)

        # Teacher cannot publish exam results
        self.client.force_authenticate(self.teacher_user)
        t_pub = self.client.post(f'/api/examinations/{exam.id}/publish-results/')
        self.assertEqual(t_pub.status_code, 403)

        # Principal approves marks and publishes exam results
        self.client.force_authenticate(self.principal)
        es.marks_status = ExamSubject.MarksStatus.APPROVED
        es.save(update_fields=['marks_status'])
        p_pub = self.client.post(f'/api/examinations/{exam.id}/publish-results/')
        self.assertEqual(p_pub.status_code, 200)
        mark.refresh_from_db()
        self.assertTrue(mark.is_published)

        # 7. Transport allocation & IDOR isolation
        veh = Vehicle.objects.create(registration_number='KA-01-E2E', capacity=20)
        Driver.objects.create(name='Ramesh Driver', license_number='DL-E2E-1', license_expiry=date.today() + timedelta(days=365), phone_number='9000000001', assigned_vehicle=veh)
        route = TransportRoute.objects.create(route_name='E2E Route', vehicle=veh, route_fee=Decimal('1200.00'))
        stop = TransportStop.objects.create(route=route, stop_name='Central Square', stop_order=1, pickup_time=time(7, 45), drop_time=time(15, 30))
        StudentTransport.objects.create(student=self.stu1, route=route, stop=stop, academic_year=self.ay, transport_fee=Decimal('1200.00'))

        # --- STUDENT WORKFLOW & IDOR CHECKS ---
        self.client.force_authenticate(self.stu1_user)
        stu_dash = self.client.get('/api/reports/dashboard/student/')
        self.assertEqual(stu_dash.status_code, 200)
        self.assertEqual(stu_dash.data['stats']['attendancePercentage'], '100.0%')
        self.assertEqual(len(stu_dash.data['recentResults']), 1)
        self.assertEqual(len(stu_dash.data['upcomingEvents']), 1)

        # Student cannot view another student's invoice
        other_inv = StudentInvoice.objects.create(
            student=self.stu_other, fee_structure=fs, billing_period='Annual', total_amount=Decimal('10000.00')
        )
        self.assertEqual(self.client.get(f'/api/fees/invoices/{other_inv.id}/').status_code, 404)

        # --- PARENT WORKFLOW & MULTI-CHILD SWITCHING ---
        self.client.force_authenticate(self.parent_user)
        kids_res = self.client.get('/api/auth/parent/children/')
        self.assertEqual(kids_res.status_code, 200)
        self.assertEqual(len(kids_res.data), 2)

        p_dash1 = self.client.get(f'/api/reports/dashboard/parent/?student_id={self.stu1.id}')
        self.assertEqual(p_dash1.status_code, 200)
        self.assertIsNotNone(p_dash1.data['transportInfo'])
        self.assertNotIn('driverName', p_dash1.data['transportInfo'])

        p_dash2 = self.client.get(f'/api/reports/dashboard/parent/?student_id={self.stu2.id}')
        self.assertEqual(p_dash2.status_code, 200)
        self.assertIsNone(p_dash2.data['transportInfo'])

        # Parent cannot access unlinked student
        self.assertEqual(self.client.get(f'/api/reports/dashboard/parent/?student_id={self.stu_other.id}').status_code, 403)
        self.assertEqual(self.client.get(f'/api/events/items/?student_id={self.stu_other.id}').status_code, 200)

        # Principal can review Audit Logs
        self.client.force_authenticate(self.principal)
        audit_res = self.client.get('/api/reports/audit-logs/')
        self.assertEqual(audit_res.status_code, 200)
        self.assertGreater(audit_res.data['count'], 0)
