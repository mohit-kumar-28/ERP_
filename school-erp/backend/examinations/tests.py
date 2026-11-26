from datetime import date, time, timedelta
from decimal import Decimal
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import User
from academics.models import AcademicYear, Class, Section, Subject, TeacherAssignment
from teachers.models import Teacher
from students.models import Student
from parents.models import Parent, StudentParent
from notifications.models import Notification
from reports.models import AuditLog
from examinations.models import GradeScale, Exam, ExamSubject, Marks


class ExaminationManagementTests(APITestCase):
    def setUp(self):
        self.today = timezone.localdate()

        self.principal_user = User.objects.create_user(
            username='principal_ex',
            email='p_ex@school.edu',
            password='TestPassword123!',
            role=User.Role.PRINCIPAL,
            first_name='Principal',
            last_name='Admin'
        )
        self.teacher1_user = User.objects.create_user(
            username='t1_ex',
            email='t1_ex@school.edu',
            password='TestPassword123!',
            role=User.Role.TEACHER,
            first_name='Anil',
            last_name='Verma'
        )
        self.teacher1 = Teacher.objects.create(
            user=self.teacher1_user,
            employee_id='TCH-EX-01',
            qualification='M.Sc.',
            joining_date=date(2023, 6, 1)
        )
        self.teacher2_user = User.objects.create_user(
            username='t2_ex',
            email='t2_ex@school.edu',
            password='TestPassword123!',
            role=User.Role.TEACHER,
            first_name='Sunita',
            last_name='Das'
        )
        self.teacher2 = Teacher.objects.create(
            user=self.teacher2_user,
            employee_id='TCH-EX-02',
            qualification='M.A.',
            joining_date=date(2023, 6, 1)
        )

        self.ay = AcademicYear.objects.create(
            name='2026-2027',
            start_date=date(2026, 4, 1),
            end_date=date(2027, 3, 31),
            is_active=True
        )
        self.cls10 = Class.objects.create(name='Grade 10', academic_year=self.ay)
        self.sec10A = Section.objects.create(academic_class=self.cls10, name='Section A')

        self.math = Subject.objects.create(name='Mathematics', subject_code='MATH401')
        self.english = Subject.objects.create(name='English', subject_code='ENG401')

        # Teacher 1 teaches Math in 10A; Teacher 2 teaches English in 10A
        TeacherAssignment.objects.create(teacher=self.teacher1, section=self.sec10A, subject=self.math, academic_year=self.ay)
        TeacherAssignment.objects.create(teacher=self.teacher2, section=self.sec10A, subject=self.english, academic_year=self.ay)

        self.stu1_user = User.objects.create_user(
            username='stu_ex_1',
            email='s1_ex@school.edu',
            password='TestPassword123!',
            role=User.Role.STUDENT,
            first_name='Rohan',
            last_name='Gupta'
        )
        self.stu1 = Student.objects.create(
            user=self.stu1_user,
            admission_number='ADM-EX-01',
            date_of_birth=date(2010, 5, 10),
            gender=Student.Gender.MALE,
            class_section=self.sec10A,
            academic_year=self.ay,
            status=Student.Status.ACTIVE
        )

        self.stu2_user = User.objects.create_user(
            username='stu_ex_2',
            email='s2_ex@school.edu',
            password='TestPassword123!',
            role=User.Role.STUDENT,
            first_name='Meera',
            last_name='Iyer'
        )
        self.stu2 = Student.objects.create(
            user=self.stu2_user,
            admission_number='ADM-EX-02',
            date_of_birth=date(2010, 7, 15),
            gender=Student.Gender.FEMALE,
            class_section=self.sec10A,
            academic_year=self.ay,
            status=Student.Status.ACTIVE
        )

        self.parent_user = User.objects.create_user(
            username='par_ex_1',
            email='par_ex@school.edu',
            password='TestPassword123!',
            role=User.Role.PARENT,
            first_name='Suresh',
            last_name='Gupta'
        )
        self.parent = Parent.objects.create(user=self.parent_user, phone_number='9876543210')
        StudentParent.objects.create(student=self.stu1, parent=self.parent)

    def test_grading_boundaries_seed_and_overlap_prevention(self):
        self.client.force_authenticate(user=self.principal_user)
        seed_res = self.client.post('/api/examinations/grades/seed-defaults/')
        self.assertEqual(seed_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(GradeScale.objects.count(), 7)

        # Overlapping grade boundary rejected
        bad_res = self.client.post('/api/examinations/grades/', {
            'grade': 'A++',
            'min_percentage': '95.00',
            'max_percentage': '100.00',
            'is_active': True
        }, format='json')
        self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_exam_and_subject_schedule_validation(self):
        self.client.force_authenticate(user=self.principal_user)
        exam_res = self.client.post('/api/examinations/', {
            'name': 'Mid-Term Exam 2026',
            'exam_type': 'MID_TERM',
            'academic_year': self.ay.id,
            'section': self.sec10A.id,
            'start_date': str(self.today),
            'end_date': str(self.today + timedelta(days=5)),
            'status': 'SCHEDULED'
        }, format='json')
        self.assertEqual(exam_res.status_code, status.HTTP_201_CREATED)
        exam_id = exam_res.data['id']

        # Schedule Math paper
        es1 = self.client.post('/api/examinations/subjects/', {
            'exam': exam_id,
            'subject': self.math.id,
            'section': self.sec10A.id,
            'maximum_marks': '100.00',
            'passing_marks': '40.00',
            'exam_date': str(self.today),
            'start_time': '09:00:00',
            'end_time': '12:00:00',
            'room_number': 'Hall A'
        }, format='json')
        self.assertEqual(es1.status_code, status.HTTP_201_CREATED)

        # Overlapping English paper in same section rejected
        overlap = self.client.post('/api/examinations/subjects/', {
            'exam': exam_id,
            'subject': self.english.id,
            'section': self.sec10A.id,
            'maximum_marks': '100.00',
            'passing_marks': '40.00',
            'exam_date': str(self.today),
            'start_time': '10:00:00',
            'end_time': '12:30:00',
            'room_number': 'Hall B'
        }, format='json')
        self.assertEqual(overlap.status_code, status.HTTP_400_BAD_REQUEST)

    def test_complete_marks_review_lock_rank_and_publication_workflow(self):
        exam = Exam.objects.create(
            name='Annual Exam 2026',
            exam_type=Exam.ExamType.ANNUAL,
            academic_year=self.ay,
            section=self.sec10A,
            start_date=self.today,
            end_date=self.today + timedelta(days=5),
            status=Exam.Status.ONGOING,
            enable_rank=True
        )
        es_math = ExamSubject.objects.create(
            exam=exam, subject=self.math, section=self.sec10A,
            maximum_marks=Decimal('100.00'), passing_marks=Decimal('40.00'),
            exam_date=self.today
        )
        es_eng = ExamSubject.objects.create(
            exam=exam, subject=self.english, section=self.sec10A,
            maximum_marks=Decimal('100.00'), passing_marks=Decimal('40.00'),
            exam_date=self.today + timedelta(days=1)
        )

        # Teacher 2 cannot enter marks for Math (assigned to Teacher 1)
        self.client.force_authenticate(user=self.teacher2_user)
        unauth = self.client.post('/api/examinations/marks/bulk-entry/', {
            'exam_subject_id': es_math.id,
            'is_draft': False,
            'records': [{'student_id': self.stu1.id, 'attendance_status': 'PRESENT', 'marks_obtained': '85.00'}]
        }, format='json')
        self.assertEqual(unauth.status_code, status.HTTP_403_FORBIDDEN)

        # Teacher 1 enters Math marks (stu1=92, stu2=80)
        self.client.force_authenticate(user=self.teacher1_user)
        m_res = self.client.post('/api/examinations/marks/bulk-entry/', {
            'exam_subject_id': es_math.id,
            'is_draft': False,
            'records': [
                {'student_id': self.stu1.id, 'attendance_status': 'PRESENT', 'marks_obtained': '92.00'},
                {'student_id': self.stu2.id, 'attendance_status': 'PRESENT', 'marks_obtained': '80.00'},
            ]
        }, format='json')
        self.assertEqual(m_res.status_code, status.HTTP_200_OK)

        # Before English marks are entered, preview shows INCOMPLETE
        self.client.force_authenticate(user=self.principal_user)
        prev_inc = self.client.get(f'/api/examinations/{exam.id}/preview-results/?section_id={self.sec10A.id}')
        self.assertEqual(prev_inc.data['students'][0]['overall_status'], 'INCOMPLETE')
        self.assertIsNone(prev_inc.data['students'][0]['overall_percentage'])

        # Teacher 2 enters English marks (stu1=88, stu2=ABSENT)
        self.client.force_authenticate(user=self.teacher2_user)
        self.client.post('/api/examinations/marks/bulk-entry/', {
            'exam_subject_id': es_eng.id,
            'is_draft': False,
            'records': [
                {'student_id': self.stu1.id, 'attendance_status': 'PRESENT', 'marks_obtained': '88.00'},
                {'student_id': self.stu2.id, 'attendance_status': 'ABSENT', 'remarks': 'Medical'},
            ]
        }, format='json')

        # Principal cannot publish until all subjects approved/locked
        self.client.force_authenticate(user=self.principal_user)
        pub_fail = self.client.post(f'/api/examinations/{exam.id}/publish-results/')
        self.assertEqual(pub_fail.status_code, status.HTTP_400_BAD_REQUEST)

        # Approve both and lock
        self.client.post(f'/api/examinations/subjects/{es_math.id}/approve/')
        self.client.post(f'/api/examinations/subjects/{es_eng.id}/lock/')

        # Teacher 1 cannot edit locked marks
        self.client.force_authenticate(user=self.teacher1_user)
        # Approve math locks or approved blocks edits:
        locked_edit = self.client.post('/api/examinations/marks/bulk-entry/', {
            'exam_subject_id': es_math.id,
            'is_draft': False,
            'records': [{'student_id': self.stu1.id, 'attendance_status': 'PRESENT', 'marks_obtained': '99.00'}]
        }, format='json')
        self.assertEqual(locked_edit.status_code, status.HTTP_403_FORBIDDEN)

        # Student cannot view unpublished report card
        self.client.force_authenticate(user=self.stu1_user)
        self.assertEqual(self.client.get(f'/api/examinations/results/report-card/?exam_id={exam.id}').status_code, status.HTTP_403_FORBIDDEN)

        # Principal publishes results
        self.client.force_authenticate(user=self.principal_user)
        pub_ok = self.client.post(f'/api/examinations/{exam.id}/publish-results/')
        self.assertEqual(pub_ok.status_code, status.HTTP_200_OK)
        self.assertTrue(pub_ok.data['results_published'])

        # Notifications sent to student and parent
        self.assertTrue(Notification.objects.filter(user=self.stu1_user, notification_type='EXAM').exists())
        self.assertTrue(Notification.objects.filter(user=self.parent_user, notification_type='EXAM').exists())

        # Student 1 views published report card: (92 + 88) / 200 = 90.00%, Grade A+, Rank 1, PASS
        self.client.force_authenticate(user=self.stu1_user)
        rc_res = self.client.get(f'/api/examinations/results/report-card/?exam_id={exam.id}')
        self.assertEqual(rc_res.status_code, status.HTTP_200_OK)
        self.assertEqual(rc_res.data['overall_percentage'], '90.00')
        self.assertEqual(rc_res.data['overall_grade'], 'A+')
        self.assertEqual(rc_res.data['overall_status'], 'PASS')
        self.assertEqual(rc_res.data['rank'], 1)

        # Parent views linked child's published results
        self.client.force_authenticate(user=self.parent_user)
        p_res = self.client.get(f'/api/examinations/results/student-results/?student_id={self.stu1.id}')
        self.assertEqual(p_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(p_res.data['results']), 1)

        # Student 2 failed due to ABSENT in English
        self.client.force_authenticate(user=self.stu2_user)
        rc2_res = self.client.get(f'/api/examinations/results/report-card/?exam_id={exam.id}')
        self.assertEqual(rc2_res.data['overall_status'], 'FAIL')
        self.assertIsNone(rc2_res.data['rank'])

        # Audit logs recorded
        self.assertTrue(AuditLog.objects.filter(action='RESULTS_PUBLISHED').exists())
