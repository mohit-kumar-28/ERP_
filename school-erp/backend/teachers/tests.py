from datetime import date
from rest_framework import status
from rest_framework.test import APITestCase
from accounts.models import User
from teachers.models import Teacher


class TeacherManagementTests(APITestCase):
    def setUp(self):
        self.principal_user = User.objects.create_user(
            username='principal_t',
            email='principal_t@test.com',
            password='TestPassword123!',
            role=User.Role.PRINCIPAL,
            first_name='Principal',
            last_name='Leader'
        )

        self.teacher_user = User.objects.create_user(
            username='teacher_t',
            email='teacher_t@test.com',
            password='TestPassword123!',
            role=User.Role.TEACHER,
            first_name='Ramesh',
            last_name='Patel'
        )
        self.teacher = Teacher.objects.create(
            user=self.teacher_user,
            employee_id='EMP-101',
            qualification='B.Ed, M.Sc Physics',
            joining_date=date(2022, 5, 10),
            phone_number='9876543210'
        )

    def test_principal_can_create_teacher(self):
        self.client.force_authenticate(user=self.principal_user)
        payload = {
            'employee_id': 'EMP-102',
            'first_name': 'Sita',
            'last_name': 'Iyer',
            'email': 'sita.iyer@school.edu',
            'phone_number': '9876543211',
            'qualification': 'M.A. English Literature',
            'designation': 'Senior English Teacher',
            'joining_date': '2024-01-15',
            'address': '45 MG Road, Bengaluru'
        }
        response = self.client.post('/api/teachers/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(Teacher.objects.filter(employee_id='EMP-102').exists())
        created_user = User.objects.get(username='emp-102')
        self.assertEqual(created_user.role, User.Role.TEACHER)
        self.assertEqual(created_user.first_name, 'Sita')

    def test_duplicate_employee_id_rejected(self):
        self.client.force_authenticate(user=self.principal_user)
        payload = {
            'employee_id': 'EMP-101',  # duplicate
            'first_name': 'Duplicate',
            'last_name': 'Teacher',
            'qualification': 'B.Sc',
            'joining_date': '2024-01-15'
        }
        response = self.client.post('/api/teachers/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_principal_can_toggle_teacher_status(self):
        self.client.force_authenticate(user=self.principal_user)
        response = self.client.post(f'/api/teachers/{self.teacher.id}/toggle_status/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.teacher.refresh_from_db()
        self.assertFalse(self.teacher.user.is_active)
