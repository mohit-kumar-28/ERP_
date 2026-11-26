from datetime import date
from rest_framework import status
from rest_framework.test import APITestCase
from accounts.models import User
from academics.models import AcademicYear, Class, Section
from students.models import Student
from parents.models import Parent, StudentParent


class StudentManagementTests(APITestCase):
    def setUp(self):
        self.principal_user = User.objects.create_user(
            username='principal_s',
            email='principal_s@test.com',
            password='TestPassword123!',
            role=User.Role.PRINCIPAL,
            first_name='Principal',
            last_name='Leader'
        )

        self.academic_year = AcademicYear.objects.create(
            name='2026-2027',
            start_date=date(2026, 4, 1),
            end_date=date(2027, 3, 31),
            is_active=True
        )
        self.cls = Class.objects.create(
            name='Grade 10',
            academic_year=self.academic_year
        )
        self.section = Section.objects.create(
            academic_class=self.cls,
            name='Section A'
        )

        # Create existing student
        self.student_user = User.objects.create_user(
            username='stu-2026-001',
            email='stu001@school.edu',
            password='TestPassword123!',
            role=User.Role.STUDENT,
            first_name='Aarav',
            last_name='Kumar'
        )
        self.student = Student.objects.create(
            user=self.student_user,
            admission_number='ADM-2026-001',
            roll_number='101',
            date_of_birth=date(2010, 8, 15),
            gender=Student.Gender.MALE,
            admission_date=date(2026, 4, 1),
            class_section=self.section,
            academic_year=self.academic_year,
            status=Student.Status.ACTIVE
        )

    def test_principal_can_create_student_with_parent(self):
        self.client.force_authenticate(user=self.principal_user)
        payload = {
            'admission_number': 'ADM-2026-002',
            'roll_number': '102',
            'first_name': 'Diya',
            'last_name': 'Sharma',
            'email': 'diya@school.edu',
            'phone_number': '9876543220',
            'date_of_birth': '2011-03-22',
            'gender': 'FEMALE',
            'class_section': self.section.id,
            'academic_year': self.academic_year.id,
            'parent_name': 'Rajesh Sharma',
            'parent_phone': '9876543221',
            'parent_relationship': 'FATHER'
        }
        response = self.client.post('/api/students/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(Student.objects.filter(admission_number='ADM-2026-002').exists())

        # Check linked parent
        new_student = Student.objects.get(admission_number='ADM-2026-002')
        self.assertEqual(new_student.student_parents.count(), 1)
        self.assertEqual(new_student.student_parents.first().parent.user.first_name, 'Rajesh')

    def test_duplicate_admission_number_rejected(self):
        self.client.force_authenticate(user=self.principal_user)
        payload = {
            'admission_number': 'ADM-2026-001',  # duplicate
            'first_name': 'Duplicate',
            'last_name': 'Student',
            'date_of_birth': '2010-01-01',
            'gender': 'MALE'
        }
        response = self.client.post('/api/students/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_student_can_only_view_own_record(self):
        self.client.force_authenticate(user=self.student_user)
        response = self.client.get('/api/students/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        # Should only return 1 item (the student themselves)
        results = response.data.get('results', response.data)
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]['admission_number'], 'ADM-2026-001')
