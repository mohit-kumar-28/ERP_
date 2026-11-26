from decimal import Decimal
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from students.models import Student
from parents.models import Parent, StudentParent
from academics.models import AcademicYear, Class, Section

User = get_user_model()


class AuthenticationAndRBACTests(APITestCase):
    def setUp(self):
        # Create users for all 4 roles
        self.principal_user = User.objects.create_user(
            username='principal1',
            email='principal@school.edu',
            password='SecurePassword123!',
            first_name='Arthur',
            last_name='Pendleton',
            role=User.Role.PRINCIPAL
        )

        self.teacher_user = User.objects.create_user(
            username='teacher1',
            email='teacher@school.edu',
            password='SecurePassword123!',
            first_name='Minerva',
            last_name='McGonagall',
            role=User.Role.TEACHER
        )

        self.student_user = User.objects.create_user(
            username='student1',
            email='student@school.edu',
            password='SecurePassword123!',
            first_name='Harry',
            last_name='Potter',
            role=User.Role.STUDENT
        )

        self.parent_user = User.objects.create_user(
            username='parent1',
            email='parent@school.edu',
            password='SecurePassword123!',
            first_name='James',
            last_name='Potter',
            role=User.Role.PARENT
        )

        self.inactive_user = User.objects.create_user(
            username='inactive1',
            email='inactive@school.edu',
            password='SecurePassword123!',
            role=User.Role.STUDENT,
            is_active=False
        )

        # URLs
        self.login_url = reverse('auth_login')
        self.logout_url = reverse('auth_logout')
        self.me_url = reverse('user_profile')
        self.change_password_url = reverse('change_password')
        self.refresh_url = reverse('token_refresh')
        self.parent_children_url = reverse('parent_children')

    def test_login_with_username_success(self):
        response = self.client.post(self.login_url, {
            'username': 'principal1',
            'password': 'SecurePassword123!'
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)
        self.assertEqual(response.data['user']['username'], 'principal1')
        self.assertEqual(response.data['user']['role'], 'PRINCIPAL')
        self.assertNotIn('password', response.data['user'])

    def test_login_with_email_success(self):
        response = self.client.post(self.login_url, {
            'username': 'teacher@school.edu',
            'password': 'SecurePassword123!'
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['user']['role'], 'TEACHER')

    def test_login_invalid_password_rejected(self):
        response = self.client.post(self.login_url, {
            'username': 'principal1',
            'password': 'WrongPassword999!'
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_login_inactive_user_rejected(self):
        response = self.client.post(self.login_url, {
            'username': 'inactive1',
            'password': 'SecurePassword123!'
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_login_portal_role_mismatch_rejected(self):
        # Student attempts to log into Principal portal
        response = self.client.post(self.login_url, {
            'username': 'student1',
            'password': 'SecurePassword123!',
            'portal_role': 'PRINCIPAL'
        })
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('Access denied', str(response.data))

    def test_profile_api_authenticated_access(self):
        refresh = RefreshToken.for_user(self.teacher_user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {refresh.access_token}')

        response = self.client.get(self.me_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['username'], 'teacher1')
        self.assertEqual(response.data['role'], 'TEACHER')

    def test_profile_api_unauthorized_without_token(self):
        self.client.credentials()  # clear credentials
        response = self.client.get(self.me_url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_token_refresh(self):
        refresh = RefreshToken.for_user(self.student_user)
        response = self.client.post(self.refresh_url, {
            'refresh': str(refresh)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)

    def test_logout_blacklists_refresh_token(self):
        refresh = RefreshToken.for_user(self.principal_user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {refresh.access_token}')

        response = self.client.post(self.logout_url, {
            'refresh': str(refresh)
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        # Attempt to refresh with blacklisted token should fail
        refresh_attempt = self.client.post(self.refresh_url, {
            'refresh': str(refresh)
        })
        self.assertEqual(refresh_attempt.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_change_password(self):
        refresh = RefreshToken.for_user(self.principal_user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {refresh.access_token}')

        response = self.client.post(self.change_password_url, {
            'old_password': 'SecurePassword123!',
            'new_password': 'BrandNewPassword456!',
            'confirm_password': 'BrandNewPassword456!'
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        # Verify old password no longer authenticates
        login_old = self.client.post(self.login_url, {
            'username': 'principal1',
            'password': 'SecurePassword123!'
        })
        self.assertEqual(login_old.status_code, status.HTTP_400_BAD_REQUEST)

        # Verify new password authenticates
        login_new = self.client.post(self.login_url, {
            'username': 'principal1',
            'password': 'BrandNewPassword456!'
        })
        self.assertEqual(login_new.status_code, status.HTTP_200_OK)

    def test_parent_linked_children_access_boundary(self):
        # Create academic year and section
        acad_year = AcademicYear.objects.create(
            name='2026-2027',
            start_date='2026-09-01',
            end_date='2027-06-30',
            is_active=True
        )
        cls = Class.objects.create(name='Grade 10', academic_year=acad_year)
        sec = Section.objects.create(academic_class=cls, name='A')

        # Create student profile for student_user
        student = Student.objects.create(
            user=self.student_user,
            admission_number='ADM-2026-001',
            roll_number='101',
            date_of_birth='2010-05-15',
            gender='MALE',
            class_section=sec,
            academic_year=acad_year
        )

        # Create parent profile for parent_user
        parent = Parent.objects.create(
            user=self.parent_user,
            phone_number='1234567890',
            occupation='Engineer'
        )

        # Link parent to student
        StudentParent.objects.create(
            student=student,
            parent=parent,
            relationship='FATHER',
            is_primary_contact=True
        )

        # Create another unlinked student
        other_user = User.objects.create_user(
            username='other_student',
            email='other@school.edu',
            password='SecurePassword123!',
            role=User.Role.STUDENT
        )
        other_student = Student.objects.create(
            user=other_user,
            admission_number='ADM-2026-999',
            date_of_birth='2010-08-20',
            gender='FEMALE',
            academic_year=acad_year
        )

        # Authenticate as parent
        refresh = RefreshToken.for_user(self.parent_user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {refresh.access_token}')

        response = self.client.get(self.parent_children_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]['admission_number'], 'ADM-2026-001')

        # Non-parent attempting to access parent_children_url should be forbidden
        refresh_student = RefreshToken.for_user(self.student_user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {refresh_student.access_token}')
        forbidden_response = self.client.get(self.parent_children_url)
        self.assertEqual(forbidden_response.status_code, status.HTTP_403_FORBIDDEN)
