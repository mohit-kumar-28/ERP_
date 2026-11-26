from datetime import date, timedelta
from decimal import Decimal
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import User
from academics.models import AcademicYear, Class, Section, Subject, TeacherAssignment
from attendance.models import Attendance
from examinations.models import Exam, ExamSubject, Marks, GradeScale
from fees.models import FeeStructure, StudentInvoice
from homework.models import Homework, HomeworkSubmission
from parents.models import Parent, StudentParent
from students.models import Student
from teachers.models import Teacher
from transport.models import Vehicle, TransportRoute, TransportStop, StudentTransport
from .models import AuditLog


class ReportsAndAuditLogTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.ay = AcademicYear.objects.create(
            name='2026-2027',
            start_date=date(2026, 4, 1),
            end_date=date(2027, 3, 31),
            is_active=True
        )
        self.cls10 = Class.objects.create(name='Grade 10', academic_year=self.ay)
        self.sec_a = Section.objects.create(academic_class=self.cls10, name='Section A')
        self.sec_b = Section.objects.create(academic_class=self.cls10, name='Section B')
        self.subj = Subject.objects.create(name='Physics', subject_code='PHY10')

        self.principal = User.objects.create_user(username='prin_rep', password='Password@123', role='PRINCIPAL')
        self.teacher_user = User.objects.create_user(username='teach_rep', password='Password@123', role='TEACHER')
        self.teacher = Teacher.objects.create(user=self.teacher_user, employee_id='EMP-REP-1', joining_date=date(2025, 1, 1))
        TeacherAssignment.objects.create(teacher=self.teacher, section=self.sec_a, subject=self.subj, academic_year=self.ay)

        self.stu_a_user = User.objects.create_user(username='stu_rep_a', password='Password@123', role='STUDENT')
        self.stu_a = Student.objects.create(user=self.stu_a_user, admission_number='REP-A1', date_of_birth=date(2011, 1, 1), gender='MALE', class_section=self.sec_a, academic_year=self.ay)

        self.stu_b_user = User.objects.create_user(username='stu_rep_b', password='Password@123', role='STUDENT')
        self.stu_b = Student.objects.create(user=self.stu_b_user, admission_number='REP-B1', date_of_birth=date(2011, 2, 2), gender='FEMALE', class_section=self.sec_b, academic_year=self.ay)

        self.parent_user = User.objects.create_user(username='par_rep', password='Password@123', role='PARENT')
        self.parent = Parent.objects.create(user=self.parent_user)
        StudentParent.objects.create(student=self.stu_a, parent=self.parent, relationship='MOTHER', is_primary_contact=True)

    def test_empty_state_dashboards_no_fabricated_data(self):
        self.client.force_authenticate(self.principal)
        res = self.client.get('/api/reports/dashboard/principal/')
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.data['isDemo'])
        self.assertEqual(res.data['stats']['totalStudents'], 2)
        self.assertEqual(res.data['stats']['upcomingEventsCount'], 0)
        self.assertEqual(res.data['upcomingEvents'], [])
        self.assertEqual(res.data['feeCollection']['collected'], 0.0)

        self.client.force_authenticate(self.parent_user)
        # Parent cannot query unlinked student
        self.assertEqual(self.client.get(f'/api/reports/dashboard/parent/?student_id={self.stu_b.id}').status_code, 403)
        p_res = self.client.get(f'/api/reports/dashboard/parent/?student_id={self.stu_a.id}')
        self.assertEqual(p_res.status_code, 200)
        self.assertFalse(p_res.data['isDemo'])
        self.assertIsNone(p_res.data['transportInfo'])

    def test_all_reports_rbac_and_streaming_csv_exports(self):
        # Seed Attendance (Policy: PRESENT, LATE, HALF_DAY count as attended; ABSENT, LEAVE do not)
        d1 = date(2026, 11, 20)
        d2 = date(2026, 11, 21)
        Attendance.objects.create(student=self.stu_a, date=d1, status=Attendance.Status.PRESENT)
        Attendance.objects.create(student=self.stu_a, date=d2, status=Attendance.Status.LATE)
        Attendance.objects.create(student=self.stu_b, date=d1, status=Attendance.Status.HALF_DAY)
        Attendance.objects.create(student=self.stu_b, date=d2, status=Attendance.Status.ABSENT)

        # Seed Fee
        fs = FeeStructure.objects.create(
            academic_year=self.ay, academic_class=self.cls10, fee_name='Tuition Term 1',
            category='TUITION', amount=Decimal('10000.00'), due_date=date(2026, 12, 1)
        )
        StudentInvoice.objects.create(
            student=self.stu_a, fee_structure=fs, billing_period='Term 1',
            total_amount=Decimal('10000.00'), paid_amount=Decimal('4000.00'),
            balance_amount=Decimal('6000.00'), status=StudentInvoice.Status.PARTIAL
        )

        # Seed Exam + Marks (1 published, 1 unpublished)
        GradeScale.objects.create(grade='A', min_percentage=Decimal('75.00'), max_percentage=Decimal('100.00'), is_passing=True)
        exam = Exam.objects.create(name='Mid-Term', academic_year=self.ay, start_date=date(2026, 11, 1), end_date=date(2026, 11, 10))
        es = ExamSubject.objects.create(exam=exam, subject=self.subj, section=self.sec_a, exam_date=date(2026, 11, 5), maximum_marks=Decimal('100.00'), passing_marks=Decimal('33.00'))
        Marks.objects.create(exam_subject=es, student=self.stu_a, marks_obtained=Decimal('85.00'), is_published=True)
        Marks.objects.create(exam_subject=es, student=self.stu_b, marks_obtained=Decimal('20.00'), is_published=False)

        # Seed Homework
        hw = Homework.objects.create(teacher=self.teacher, section=self.sec_a, subject=self.subj, title='Laws of Motion', description='Solve Q1-Q5', due_date=date(2026, 11, 28))
        HomeworkSubmission.objects.create(homework=hw, student=self.stu_a, text_response='Done', status=HomeworkSubmission.Status.REVIEWED)

        # Seed Transport
        veh = Vehicle.objects.create(registration_number='KA-01-9999', capacity=30)
        route = TransportRoute.objects.create(route_name='North Loop', vehicle=veh)
        stop = TransportStop.objects.create(route=route, stop_name='Park Gate', stop_order=1, pickup_time='07:30:00', drop_time='15:30:00')
        StudentTransport.objects.create(student=self.stu_a, route=route, stop=stop, academic_year=self.ay, transport_fee=Decimal('1500.00'))

        # Principal checks
        self.client.force_authenticate(self.principal)
        self.assertEqual(self.client.get('/api/reports/analytics/student-summary/').data['total_students'], 2)

        att_res = self.client.get('/api/reports/analytics/attendance-summary/')
        self.assertEqual(att_res.data['overall']['total_records'], 4)
        self.assertEqual(att_res.data['overall']['attended'], 3)  # PRESENT + LATE + HALF_DAY
        self.assertEqual(att_res.data['overall']['attendance_percentage'], 75.0)

        fee_res = self.client.get('/api/reports/analytics/fee-summary/')
        self.assertEqual(fee_res.data['total_invoiced'], '10000.00')
        self.assertEqual(fee_res.data['total_collected'], '4000.00')

        ex_res = self.client.get('/api/reports/analytics/examination-summary/')
        self.assertEqual(ex_res.data['total_records'], 2)

        hw_res = self.client.get('/api/reports/analytics/homework-summary/')
        self.assertEqual(hw_res.data['total_homework_assigned'], 1)
        self.assertEqual(hw_res.data['reviewed_submissions'], 1)

        tr_res = self.client.get('/api/reports/analytics/transport-summary/')
        self.assertEqual(tr_res.data['total_students_using_transport'], 1)

        # Streaming CSV export
        csv_res = self.client.get('/api/reports/analytics/export-csv/?report_type=students')
        self.assertEqual(csv_res.status_code, 200)
        self.assertTrue(csv_res.streaming)
        csv_body = b''.join(csv_res.streaming_content).decode('utf-8')
        self.assertIn('REP-A1', csv_body)

        # Teacher RBAC: scoped to Section A, blocked from fees & transport
        self.client.force_authenticate(self.teacher_user)
        self.assertEqual(self.client.get('/api/reports/analytics/fee-summary/').status_code, 403)
        self.assertEqual(self.client.get('/api/reports/analytics/transport-summary/').status_code, 403)
        self.assertEqual(self.client.get('/api/reports/analytics/export-csv/?report_type=fees').status_code, 403)
        t_stu = self.client.get('/api/reports/analytics/student-summary/')
        self.assertEqual(t_stu.data['total_students'], 1)  # Only Section A

        # Student sees ONLY published marks & blocked from CSV export
        self.client.force_authenticate(self.stu_b_user)
        s_ex = self.client.get('/api/reports/analytics/examination-summary/')
        self.assertEqual(s_ex.data['total_records'], 0)  # stu_b's mark is unpublished!
        self.assertEqual(self.client.get('/api/reports/analytics/export-csv/?report_type=attendance').status_code, 403)

    def test_audit_log_principal_only_and_read_only(self):
        AuditLog.objects.create(actor=self.principal, action='TEST_EVENT', model_name='Event', object_id='1', description='Created test event')

        # Non-principals blocked
        self.client.force_authenticate(self.teacher_user)
        self.assertEqual(self.client.get('/api/reports/audit-logs/').status_code, 403)

        self.client.force_authenticate(self.principal)
        res = self.client.get('/api/reports/audit-logs/?module=Event')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['count'], 1)

        # Strictly read-only
        log_id = res.data['results'][0]['id']
        self.assertEqual(self.client.post('/api/reports/audit-logs/', {'action': 'FAKE'}, format='json').status_code, 405)
        self.assertEqual(self.client.delete(f'/api/reports/audit-logs/{log_id}/').status_code, 405)
