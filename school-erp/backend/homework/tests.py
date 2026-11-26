from datetime import date, timedelta
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import User
from academics.models import AcademicYear, Class, Section, Subject, TeacherAssignment
from teachers.models import Teacher
from students.models import Student
from parents.models import Parent, StudentParent
from notifications.models import Notification
from homework.models import Homework, HomeworkSubmission


class HomeworkManagementTests(APITestCase):
    def setUp(self):
        self.today = timezone.localdate()

        # 1. Principal
        self.principal_user = User.objects.create_user(
            username='principal_hw',
            email='principal_hw@school.edu',
            password='TestPassword123!',
            role=User.Role.PRINCIPAL,
            first_name='Principal',
            last_name='Admin'
        )

        # 2. Academic Year
        self.academic_year = AcademicYear.objects.create(
            name='2026-2027',
            start_date=date(2026, 4, 1),
            end_date=date(2027, 3, 31),
            is_active=True
        )

        # 3. Teachers
        self.teacher1_user = User.objects.create_user(
            username='t1_hw',
            email='t1_hw@school.edu',
            password='TestPassword123!',
            role=User.Role.TEACHER,
            first_name='Meera',
            last_name='Nair'
        )
        self.teacher1 = Teacher.objects.create(
            user=self.teacher1_user,
            employee_id='TCH-HW-01',
            qualification='M.Sc. Physics',
            joining_date=date(2023, 6, 1)
        )

        self.teacher2_user = User.objects.create_user(
            username='t2_hw',
            email='t2_hw@school.edu',
            password='TestPassword123!',
            role=User.Role.TEACHER,
            first_name='Karan',
            last_name='Joshi'
        )
        self.teacher2 = Teacher.objects.create(
            user=self.teacher2_user,
            employee_id='TCH-HW-02',
            qualification='M.A. History',
            joining_date=date(2023, 6, 1)
        )

        # 4. Classes, Sections & Subjects
        self.cls10 = Class.objects.create(name='Grade 10', academic_year=self.academic_year)
        self.sec10A = Section.objects.create(academic_class=self.cls10, name='Section A')
        self.sec10B = Section.objects.create(academic_class=self.cls10, name='Section B')

        self.physics = Subject.objects.create(name='Physics', subject_code='PHY201')
        self.history = Subject.objects.create(name='History', subject_code='HIS201')

        # Teacher 1 teaches Physics in Section 10A
        TeacherAssignment.objects.create(
            teacher=self.teacher1,
            section=self.sec10A,
            subject=self.physics,
            academic_year=self.academic_year
        )

        # 5. Students
        self.student1_user = User.objects.create_user(
            username='stu_hw_1',
            email='stu1@school.edu',
            password='TestPassword123!',
            role=User.Role.STUDENT,
            first_name='Ananya',
            last_name='Rao'
        )
        self.student1 = Student.objects.create(
            user=self.student1_user,
            admission_number='ADM-HW-01',
            date_of_birth=date(2010, 4, 10),
            gender=Student.Gender.FEMALE,
            class_section=self.sec10A,
            academic_year=self.academic_year,
            status=Student.Status.ACTIVE
        )

        self.student2_user = User.objects.create_user(
            username='stu_hw_2',
            email='stu2@school.edu',
            password='TestPassword123!',
            role=User.Role.STUDENT,
            first_name='Kabir',
            last_name='Singh'
        )
        self.student2 = Student.objects.create(
            user=self.student2_user,
            admission_number='ADM-HW-02',
            date_of_birth=date(2010, 9, 15),
            gender=Student.Gender.MALE,
            class_section=self.sec10B,
            academic_year=self.academic_year,
            status=Student.Status.ACTIVE
        )

        # 6. Parent of Student 1
        self.parent_user = User.objects.create_user(
            username='par_hw_1',
            email='par1@school.edu',
            password='TestPassword123!',
            role=User.Role.PARENT,
            first_name='Vikram',
            last_name='Rao'
        )
        self.parent = Parent.objects.create(user=self.parent_user, phone_number='9876543210')
        StudentParent.objects.create(
            student=self.student1,
            parent=self.parent,
            relationship=StudentParent.Relationship.FATHER,
            is_primary_contact=True
        )

    def test_teacher_creates_homework_and_notifies(self):
        """Assigned teacher creates homework and student + parent receive notifications"""
        self.client.force_authenticate(user=self.teacher1_user)
        payload = {
            'section': self.sec10A.id,
            'subject': self.physics.id,
            'title': 'Laws of Motion Worksheet',
            'description': 'Solve problems 1 to 10 from Chapter 3.',
            'assigned_date': str(self.today),
            'due_date': str(self.today + timedelta(days=3)),
            'max_marks': 50,
            'is_published': True
        }
        response = self.client.post('/api/homework/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Homework.objects.count(), 1)

        # Verify notifications generated for student1 and parent (and deduplicated)
        self.assertTrue(Notification.objects.filter(user=self.student1_user, notification_type='HOMEWORK').exists())
        self.assertTrue(Notification.objects.filter(user=self.parent_user, notification_type='HOMEWORK').exists())
        self.assertFalse(Notification.objects.filter(user=self.student2_user).exists())

    def test_unauthorized_teacher_assignment_rejected(self):
        """Teacher 2 cannot create homework for Physics in Section 10A"""
        self.client.force_authenticate(user=self.teacher2_user)
        payload = {
            'section': self.sec10A.id,
            'subject': self.physics.id,
            'title': 'Unauthorized HW',
            'description': 'Test',
            'due_date': str(self.today + timedelta(days=2)),
            'max_marks': 20
        }
        response = self.client.post('/api/homework/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_student_homework_visibility_and_submission_lifecycle(self):
        """Student sees own section homework, submits on time, duplicate rejected"""
        hw = Homework.objects.create(
            teacher=self.teacher1,
            section=self.sec10A,
            subject=self.physics,
            title='Optics Assignment',
            description='Explain refraction.',
            assigned_date=self.today,
            due_date=self.today + timedelta(days=2),
            max_marks=100,
            is_published=True
        )

        # Student 2 (Section 10B) cannot see it
        self.client.force_authenticate(user=self.student2_user)
        s2_res = self.client.get('/api/homework/')
        self.assertEqual(len(s2_res.data.get('results', s2_res.data)), 0)

        # Student 1 (Section 10A) sees it and submits
        self.client.force_authenticate(user=self.student1_user)
        s1_res = self.client.get('/api/homework/')
        self.assertEqual(len(s1_res.data.get('results', s1_res.data)), 1)

        sub_res = self.client.post('/api/homework/submissions/', {
            'homework': hw.id,
            'text_response': 'Refraction is the bending of light.'
        }, format='json')
        self.assertEqual(sub_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(sub_res.data['status'], 'SUBMITTED')

        # Duplicate submission rejected
        dup_res = self.client.post('/api/homework/submissions/', {
            'homework': hw.id,
            'text_response': 'Duplicate attempt'
        }, format='json')
        self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_late_submission_detection(self):
        """Submission past due_date is marked LATE"""
        hw = Homework.objects.create(
            teacher=self.teacher1,
            section=self.sec10A,
            subject=self.physics,
            title='Past Due HW',
            description='Old task',
            assigned_date=self.today - timedelta(days=5),
            due_date=self.today - timedelta(days=1),
            max_marks=25,
            is_published=True
        )
        self.client.force_authenticate(user=self.student1_user)
        sub_res = self.client.post('/api/homework/submissions/', {
            'homework': hw.id,
            'text_response': 'Late work'
        }, format='json')
        self.assertEqual(sub_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(sub_res.data['status'], 'LATE')

    def test_file_upload_validation(self):
        """Dangerous file extensions (.exe) are rejected; valid .pdf accepted"""
        hw = Homework.objects.create(
            teacher=self.teacher1,
            section=self.sec10A,
            subject=self.physics,
            title='Lab Report',
            description='Upload PDF',
            assigned_date=self.today,
            due_date=self.today + timedelta(days=2),
            max_marks=50,
            is_published=True
        )
        self.client.force_authenticate(user=self.student1_user)

        # Dangerous .exe upload
        bad_file = SimpleUploadedFile('malware.exe', b'MZ...', content_type='application/x-msdownload')
        bad_res = self.client.post('/api/homework/submissions/', {
            'homework': hw.id,
            'attachment': bad_file
        }, format='multipart')
        self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid .pdf upload
        good_file = SimpleUploadedFile('report.pdf', b'%PDF-1.4 sample', content_type='application/pdf')
        good_res = self.client.post('/api/homework/submissions/', {
            'homework': hw.id,
            'attachment': good_file
        }, format='multipart')
        self.assertEqual(good_res.status_code, status.HTTP_201_CREATED)

    def test_grading_validation_and_controlled_resubmission(self):
        """Teacher validates marks range, grades submission, and handles resubmission"""
        hw = Homework.objects.create(
            teacher=self.teacher1,
            section=self.sec10A,
            subject=self.physics,
            title='Thermodynamics',
            description='Essay',
            assigned_date=self.today,
            due_date=self.today + timedelta(days=2),
            max_marks=50,
            allow_resubmission=True,
            is_published=True
        )
        sub = HomeworkSubmission.objects.create(
            homework=hw,
            student=self.student1,
            text_response='Initial answer',
            status=HomeworkSubmission.Status.SUBMITTED
        )

        # Student cannot grade
        self.client.force_authenticate(user=self.student1_user)
        stu_grade = self.client.post(f'/api/homework/submissions/{sub.id}/review/', {
            'marks_obtained': 50,
            'teacher_feedback': 'Self graded'
        })
        self.assertEqual(stu_grade.status_code, status.HTTP_403_FORBIDDEN)

        # Teacher 2 (not owner) cannot grade (404 from scoped queryset or 403)
        self.client.force_authenticate(user=self.teacher2_user)
        t2_grade = self.client.post(f'/api/homework/submissions/{sub.id}/review/', {
            'marks_obtained': 40,
            'teacher_feedback': 'Wrong teacher'
        })
        self.assertIn(t2_grade.status_code, [status.HTTP_403_FORBIDDEN, status.HTTP_404_NOT_FOUND])

        # Teacher 1 cannot give negative or > max_marks
        self.client.force_authenticate(user=self.teacher1_user)
        over_res = self.client.post(f'/api/homework/submissions/{sub.id}/review/', {
            'marks_obtained': 60,
            'teacher_feedback': 'Too high'
        })
        self.assertEqual(over_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Teacher 1 requests resubmission
        resub_req = self.client.post(f'/api/homework/submissions/{sub.id}/request-resubmission/', {
            'teacher_feedback': 'Please add diagrams.'
        })
        self.assertEqual(resub_req.status_code, status.HTTP_200_OK)
        self.assertTrue(resub_req.data['resubmission_requested'])

        # Student updates submission
        self.client.force_authenticate(user=self.student1_user)
        upd_res = self.client.patch(f'/api/homework/submissions/{sub.id}/', {
            'text_response': 'Updated answer with diagrams.'
        })
        self.assertEqual(upd_res.status_code, status.HTTP_200_OK)
        self.assertEqual(upd_res.data['submission_count'], 2)
        self.assertIn('Initial answer', upd_res.data['previous_response_note'])

        # Teacher 1 grades final submission
        self.client.force_authenticate(user=self.teacher1_user)
        grade_res = self.client.post(f'/api/homework/submissions/{sub.id}/review/', {
            'marks_obtained': 46,
            'teacher_feedback': 'Excellent improvement!'
        })
        self.assertEqual(grade_res.status_code, status.HTTP_200_OK)
        self.assertEqual(grade_res.data['status'], 'REVIEWED')
        self.assertEqual(float(grade_res.data['marks_obtained']), 46.0)

    def test_parent_linked_child_read_only_access(self):
        """Parent views linked child's homework and summary, cannot submit"""
        Homework.objects.create(
            teacher=self.teacher1,
            section=self.sec10A,
            subject=self.physics,
            title='Parent Visible HW',
            description='Read only',
            assigned_date=self.today,
            due_date=self.today + timedelta(days=3),
            max_marks=30,
            is_published=True
        )
        self.client.force_authenticate(user=self.parent_user)
        res = self.client.get(f'/api/homework/parent-summary/?student_id={self.student1.id}')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['total'], 1)
        self.assertEqual(res.data['pending'], 1)

        # Parent cannot submit
        post_res = self.client.post('/api/homework/submissions/', {'text_response': 'Parent submit'})
        self.assertEqual(post_res.status_code, status.HTTP_403_FORBIDDEN)
