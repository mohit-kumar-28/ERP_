from datetime import date, timedelta
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import User
from academics.models import AcademicYear, Class, Section, Subject, TeacherAssignment
from teachers.models import Teacher
from students.models import Student
from parents.models import Parent, StudentParent
from notifications.models import Notification
from notices.models import Notice


class NoticeBoardTests(APITestCase):
    def setUp(self):
        self.now = timezone.now()

        self.principal_user = User.objects.create_user(
            username='principal_not',
            email='p_not@school.edu',
            password='TestPassword123!',
            role=User.Role.PRINCIPAL,
            first_name='Principal',
            last_name='Admin'
        )

        self.ay = AcademicYear.objects.create(
            name='2026-2027',
            start_date=date(2026, 4, 1),
            end_date=date(2027, 3, 31),
            is_active=True
        )

        self.teacher1_user = User.objects.create_user(
            username='t1_not',
            email='t1_not@school.edu',
            password='TestPassword123!',
            role=User.Role.TEACHER,
            first_name='Priya',
            last_name='Menon'
        )
        self.teacher1 = Teacher.objects.create(
            user=self.teacher1_user,
            employee_id='TCH-NOT-01',
            qualification='M.Sc.',
            joining_date=date(2023, 6, 1)
        )

        self.cls10 = Class.objects.create(name='Grade 10', academic_year=self.ay)
        self.sec10A = Section.objects.create(academic_class=self.cls10, name='Section A')
        self.sec10B = Section.objects.create(academic_class=self.cls10, name='Section B')
        self.math = Subject.objects.create(name='Mathematics', subject_code='MATH301')

        TeacherAssignment.objects.create(
            teacher=self.teacher1,
            section=self.sec10A,
            subject=self.math,
            academic_year=self.ay
        )

        self.stu1_user = User.objects.create_user(
            username='stu_not_1',
            email='s1_not@school.edu',
            password='TestPassword123!',
            role=User.Role.STUDENT,
            first_name='Riya',
            last_name='Kapoor'
        )
        self.stu1 = Student.objects.create(
            user=self.stu1_user,
            admission_number='ADM-NOT-01',
            date_of_birth=date(2010, 5, 1),
            gender=Student.Gender.FEMALE,
            class_section=self.sec10A,
            academic_year=self.ay,
            status=Student.Status.ACTIVE
        )

        self.stu2_user = User.objects.create_user(
            username='stu_not_2',
            email='s2_not@school.edu',
            password='TestPassword123!',
            role=User.Role.STUDENT,
            first_name='Arjun',
            last_name='Mehta'
        )
        self.stu2 = Student.objects.create(
            user=self.stu2_user,
            admission_number='ADM-NOT-02',
            date_of_birth=date(2010, 6, 1),
            gender=Student.Gender.MALE,
            class_section=self.sec10B,
            academic_year=self.ay,
            status=Student.Status.ACTIVE
        )

        self.parent_user = User.objects.create_user(
            username='par_not_1',
            email='par_not@school.edu',
            password='TestPassword123!',
            role=User.Role.PARENT,
            first_name='Sanjay',
            last_name='Kapoor'
        )
        self.parent = Parent.objects.create(user=self.parent_user, phone_number='9876543210')
        StudentParent.objects.create(student=self.stu1, parent=self.parent)

    def test_principal_creates_school_notice_and_notifies(self):
        self.client.force_authenticate(user=self.principal_user)
        res = self.client.post('/api/notices/', {
            'title': 'Annual Sports Day',
            'description': 'Sports day will be held next Friday.',
            'category': 'EVENT',
            'priority': 'HIGH',
            'audience_type': 'ALL_SCHOOL',
            'is_published': True,
            'is_pinned': True
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(Notification.objects.filter(user=self.stu1_user, notification_type='EVENT').exists())
        self.assertTrue(Notification.objects.filter(user=self.parent_user, notification_type='EVENT').exists())

    def test_teacher_class_notice_authorization(self):
        self.client.force_authenticate(user=self.teacher1_user)

        # School-wide rejected
        school_res = self.client.post('/api/notices/', {
            'title': 'School-wide by teacher',
            'description': 'Not allowed',
            'audience_type': 'ALL_SCHOOL'
        }, format='json')
        self.assertEqual(school_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Unassigned Section 10B rejected
        unassigned_res = self.client.post('/api/notices/', {
            'title': 'Class 10B Notice',
            'description': 'Not assigned',
            'audience_type': 'SPECIFIC_CLASS',
            'target_section': self.sec10B.id
        }, format='json')
        self.assertEqual(unassigned_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Assigned Section 10A accepted
        ok_res = self.client.post('/api/notices/', {
            'title': 'Math Quiz Tomorrow',
            'description': 'Bring graph paper.',
            'category': 'ACADEMIC',
            'audience_type': 'SPECIFIC_CLASS',
            'target_section': self.sec10A.id,
            'is_published': True
        }, format='json')
        self.assertEqual(ok_res.status_code, status.HTTP_201_CREATED)

    def test_student_and_parent_scoping_draft_and_expiry(self):
        # 1. Draft notice (hidden from student/parent)
        Notice.objects.create(
            title='Draft Notice',
            description='Hidden',
            posted_by=self.principal_user,
            audience_type=Notice.AudienceType.ALL_SCHOOL,
            is_published=False
        )
        # 2. Expired notice (hidden from student/parent)
        Notice.objects.create(
            title='Expired Notice',
            description='Old',
            posted_by=self.principal_user,
            audience_type=Notice.AudienceType.ALL_SCHOOL,
            is_published=True,
            expiry_date=self.now - timedelta(days=1)
        )
        # 3. Class 10A notice (visible to stu1 and parent, hidden from stu2)
        Notice.objects.create(
            title='10A Specific',
            description='Only 10A',
            posted_by=self.principal_user,
            audience_type=Notice.AudienceType.SPECIFIC_CLASS,
            target_section=self.sec10A,
            is_published=True
        )

        self.client.force_authenticate(user=self.stu1_user)
        s1_res = self.client.get('/api/notices/')
        s1_titles = [n['title'] for n in s1_res.data.get('results', s1_res.data)]
        self.assertEqual(s1_titles, ['10A Specific'])

        self.client.force_authenticate(user=self.stu2_user)
        s2_res = self.client.get('/api/notices/')
        self.assertEqual(len(s2_res.data.get('results', s2_res.data)), 0)

        self.client.force_authenticate(user=self.parent_user)
        p_res = self.client.get(f'/api/notices/?student_id={self.stu1.id}')
        p_titles = [n['title'] for n in p_res.data.get('results', p_res.data)]
        self.assertEqual(p_titles, ['10A Specific'])

    def test_scheduled_publication_command(self):
        # Future notice stays unpublished
        self.client.force_authenticate(user=self.principal_user)
        future_res = self.client.post('/api/notices/', {
            'title': 'Future Holiday',
            'description': 'Scheduled',
            'category': 'HOLIDAY',
            'audience_type': 'ALL_SCHOOL',
            'scheduled_for': (self.now + timedelta(hours=5)).isoformat(),
            'is_published': True
        }, format='json')
        self.assertEqual(future_res.status_code, status.HTTP_201_CREATED)
        self.assertFalse(future_res.data['is_published'])

        # Simulate due time and run management command
        notice = Notice.objects.get(id=future_res.data['id'])
        notice.scheduled_for = self.now - timedelta(minutes=1)
        notice.save()

        call_command('publish_scheduled_notices')
        notice.refresh_from_db()
        self.assertTrue(notice.is_published)
        self.assertTrue(notice.notification_sent)

        # Running again does not duplicate notifications
        initial_count = Notification.objects.count()
        call_command('publish_scheduled_notices')
        self.assertEqual(Notification.objects.count(), initial_count)

    def test_attachment_security_validation(self):
        self.client.force_authenticate(user=self.principal_user)
        bad_file = SimpleUploadedFile('script.exe', b'MZ...', content_type='application/octet-stream')
        bad_res = self.client.post('/api/notices/', {
            'title': 'Bad Attachment',
            'description': 'Test',
            'audience_type': 'ALL_SCHOOL',
            'attachment': bad_file
        }, format='multipart')
        self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)

        good_file = SimpleUploadedFile('circular.pdf', b'%PDF-1.4', content_type='application/pdf')
        good_res = self.client.post('/api/notices/', {
            'title': 'Valid Circular',
            'description': 'PDF attached',
            'audience_type': 'ALL_SCHOOL',
            'attachment': good_file
        }, format='multipart')
        self.assertEqual(good_res.status_code, status.HTTP_201_CREATED)

    def test_unauthorized_notice_edit_and_delete(self):
        notice = Notice.objects.create(
            title='Principal Official Notice',
            description='Immutable by students/teachers',
            posted_by=self.principal_user,
            audience_type=Notice.AudienceType.ALL_SCHOOL,
            is_published=True
        )
        self.client.force_authenticate(user=self.stu1_user)
        self.assertEqual(self.client.patch(f'/api/notices/{notice.id}/', {'title': 'Hacked'}).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.delete(f'/api/notices/{notice.id}/').status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.teacher1_user)
        self.assertEqual(self.client.delete(f'/api/notices/{notice.id}/').status_code, status.HTTP_403_FORBIDDEN)
