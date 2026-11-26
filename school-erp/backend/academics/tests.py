from datetime import date
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from accounts.models import User
from academics.models import AcademicYear, Class, Section, Subject, TeacherAssignment
from teachers.models import Teacher


class AcademicManagementTests(APITestCase):
    def setUp(self):
        # Create Principal User
        self.principal_user = User.objects.create_user(
            username='principal_test',
            email='principal@test.com',
            password='TestPassword123!',
            role=User.Role.PRINCIPAL,
            first_name='Principal',
            last_name='Admin'
        )

        # Create Teacher User & Profile
        self.teacher_user = User.objects.create_user(
            username='teacher_test',
            email='teacher@test.com',
            password='TestPassword123!',
            role=User.Role.TEACHER,
            first_name='Aditi',
            last_name='Sharma'
        )
        self.teacher = Teacher.objects.create(
            user=self.teacher_user,
            employee_id='EMP-TEST-001',
            qualification='M.Sc. Mathematics',
            joining_date=date(2023, 6, 1)
        )

        # Create Academic Year
        self.academic_year = AcademicYear.objects.create(
            name='2026-2027',
            start_date=date(2026, 4, 1),
            end_date=date(2027, 3, 31),
            is_active=True
        )

        # Create Class & Section
        self.cls = Class.objects.create(
            name='Grade 10',
            academic_year=self.academic_year,
            class_teacher=self.teacher
        )
        self.section = Section.objects.create(
            academic_class=self.cls,
            name='Section A'
        )

        # Create Subject
        self.subject = Subject.objects.create(
            name='Mathematics',
            subject_code='MATH101'
        )

    def test_principal_can_create_class_and_section(self):
        self.client.force_authenticate(user=self.principal_user)
        response = self.client.post('/api/academics/classes/', {
            'name': 'Grade 9',
            'academic_year': self.academic_year.id,
            'class_teacher': self.teacher.id
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        new_class_id = response.data['id']

        # Add section
        sec_response = self.client.post('/api/academics/sections/', {
            'academic_class': new_class_id,
            'name': 'Section B'
        })
        self.assertEqual(sec_response.status_code, status.HTTP_201_CREATED)

    def test_teacher_assignment_creation_and_unique_constraint(self):
        self.client.force_authenticate(user=self.principal_user)
        response = self.client.post('/api/academics/assignments/', {
            'teacher': self.teacher.id,
            'section': self.section.id,
            'subject': self.subject.id,
            'academic_year': self.academic_year.id
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        # Attempt duplicate assignment
        dup_response = self.client.post('/api/academics/assignments/', {
            'teacher': self.teacher.id,
            'section': self.section.id,
            'subject': self.subject.id,
            'academic_year': self.academic_year.id
        })
        self.assertEqual(dup_response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_teacher_cannot_create_classes(self):
        self.client.force_authenticate(user=self.teacher_user)
        response = self.client.post('/api/academics/classes/', {
            'name': 'Grade 11',
            'academic_year': self.academic_year.id
        })
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
