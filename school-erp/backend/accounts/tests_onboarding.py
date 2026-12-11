from datetime import date
from io import StringIO
from unittest.mock import patch
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import User
from academics.models import AcademicYear, Class, Section, Subject, TeacherAssignment
from parents.models import StudentParent
from students.models import Student
from teachers.models import Teacher


class SchoolOnboardingAndAccountManagementTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.ay = AcademicYear.objects.create(
            name='2026-2027', start_date=date(2026, 4, 1), end_date=date(2027, 3, 31), is_active=True
        )
        self.cls = Class.objects.create(name='Grade 9', academic_year=self.ay)
        self.sec = Section.objects.create(academic_class=self.cls, name='Section A')
        self.subj = Subject.objects.create(name='English', subject_code='ENG09')

    def test_create_initial_principal_command_and_duplicate_prevention(self):
        out = StringIO()
        with patch('builtins.input', side_effect=['Dr. Sunita Rao', 'sunita@school.test', 'principal_sunita']), \
             patch('getpass.getpass', side_effect=['StrongPass@2026', 'StrongPass@2026']):
            call_command('create_initial_principal', stdout=out)

        self.assertIn('created successfully', out.getvalue())
        prin = User.objects.get(username='principal_sunita')
        self.assertEqual(prin.role, User.Role.PRINCIPAL)
        self.assertTrue(prin.is_active)
        self.assertFalse(prin.must_change_password)

        # Running again stops safely without creating a duplicate
        out2 = StringIO()
        call_command('create_initial_principal', stdout=out2)
        self.assertIn('already exists', out2.getvalue())
        self.assertEqual(User.objects.filter(role=User.Role.PRINCIPAL).count(), 1)

    def test_principal_user_creation_password_reset_token_revocation_and_rbac(self):
        principal = User.objects.create_user(
            username='prin_onb', password='StrongPassword@123', role='PRINCIPAL'
        )
        other_principal = User.objects.create_user(
            username='prin_other', password='StrongPassword@123', role='PRINCIPAL'
        )

        self.client.force_authenticate(principal)

        # 1. Teacher without phone number fails
        no_phone_t = self.client.post('/api/accounts/users/', {
            'role': 'TEACHER',
            'first_name': 'NoPhone',
            'generate_temp_password': True,
        }, format='json')
        self.assertEqual(no_phone_t.status_code, 400)

        # 2. Create Teacher with valid phone & independent per-class subject assignments
        t_res = self.client.post('/api/accounts/users/', {
            'role': 'TEACHER',
            'first_name': 'Kavita',
            'last_name': 'Joshi',
            'email': 'kavita@school.test',
            'phone_number': '9876543210',
            'generate_temp_password': True,
            'class_subject_assignments': [
                {'class_name': 'Nursery (Nur)', 'section_name': 'A', 'subjects': ['English', 'Hindi', 'GK']},
                {'class_name': 'Class 1', 'section_name': 'B', 'subjects': ['English', 'Maths', 'Computer']},
                {'class_name': 'Class 5', 'section_name': 'A', 'subjects': ['Science', 'Maths', 'SST']},
            ],
        }, format='json')
        self.assertEqual(t_res.status_code, 201)
        self.assertTrue(t_res.data['username'].startswith('kavitajoshi'))
        self.assertTrue(t_res.data['must_change_password'])
        self.assertIn('temporary_password', t_res.data)
        self.assertNotIn('password', t_res.data)
        t_user = User.objects.get(id=t_res.data['id'])
        teacher_obj = Teacher.objects.get(user=t_user)
        self.assertEqual(teacher_obj.phone_number, '9876543210')
        self.assertEqual(TeacherAssignment.objects.filter(teacher=teacher_obj).count(), 9)
        temp_pwd = t_res.data['temporary_password']

        # 3. Student validation: missing phone, missing parent_phone, weak password
        self.assertEqual(self.client.post('/api/accounts/users/', {
            'role': 'STUDENT',
            'first_name': 'NoPhoneStu',
            'parent_phone': '9811111111',
            'class_name': 'Class 1',
            'section_name': 'A',
        }, format='json').status_code, 400)

        self.assertEqual(self.client.post('/api/accounts/users/', {
            'role': 'STUDENT',
            'first_name': 'NoParentPhoneStu',
            'phone_number': '9822222222',
            'class_name': 'Class 1',
            'section_name': 'A',
        }, format='json').status_code, 400)

        bad_stu = self.client.post('/api/accounts/users/', {
            'role': 'STUDENT',
            'first_name': 'Aarav',
            'last_name': 'Mehta',
            'phone_number': '9822222222',
            'parent_phone': '9811111111',
            'class_name': 'Nursery (Nur)',
            'section_name': 'B',
            'generate_temp_password': False,
            'initial_password': '123',
        }, format='json')
        self.assertEqual(bad_stu.status_code, 400)
        self.assertFalse(User.objects.filter(first_name='Aarav').exists())

        # Valid Student creation with Nursery (Nur) + Section B + phone + parent_phone
        s_res = self.client.post('/api/accounts/users/', {
            'role': 'STUDENT',
            'first_name': 'Aarav',
            'last_name': 'Mehta',
            'email': 'aarav@school.test',
            'phone_number': '+91 9822222222',
            'parent_phone': '9811111111',
            'class_name': 'Nursery (Nur)',
            'section_name': 'B',
            'generate_temp_password': True,
        }, format='json')
        self.assertEqual(s_res.status_code, 201)
        stu = Student.objects.get(user_id=s_res.data['id'])
        self.assertEqual(stu.phone_number, '9822222222')
        self.assertEqual(stu.parent_phone, '9811111111')
        self.assertEqual(stu.class_section.academic_class.name, 'Nursery (Nur)')
        self.assertEqual(stu.class_section.name, 'B')

        # 4. Parent validation: missing phone & mismatched parent phone rejected
        self.assertEqual(self.client.post('/api/accounts/users/', {
            'role': 'PARENT',
            'first_name': 'Vikram',
            'student_ids': [stu.id],
        }, format='json').status_code, 400)

        mismatch_p = self.client.post('/api/accounts/users/', {
            'role': 'PARENT',
            'first_name': 'Vikram',
            'last_name': 'Mehta',
            'phone_number': '9999999999',
            'student_ids': [stu.id],
        }, format='json')
        self.assertEqual(mismatch_p.status_code, 400)
        self.assertFalse(User.objects.filter(first_name='Vikram').exists())

        # Matching parent phone allows Parent creation & links student
        p_res = self.client.post('/api/accounts/users/', {
            'role': 'PARENT',
            'first_name': 'Vikram',
            'last_name': 'Mehta',
            'email': 'vikram@school.test',
            'phone_number': '9811111111',
            'student_ids': [stu.id],
            'relationship': 'FATHER',
            'generate_temp_password': True,
        }, format='json')
        self.assertEqual(p_res.status_code, 201)
        self.assertTrue(StudentParent.objects.filter(student=stu, parent__user_id=p_res.data['id']).exists())

        # Duplicate parent phone rejected
        dup_p = self.client.post('/api/accounts/users/', {
            'role': 'PARENT',
            'first_name': 'DuplicateParent',
            'phone_number': '9811111111',
            'student_ids': [stu.id],
        }, format='json')
        self.assertEqual(dup_p.status_code, 400)

        # 5. Principal cannot modify/reset/deactivate another Principal
        self.assertEqual(self.client.patch(f'/api/accounts/users/{other_principal.id}/', {'first_name': 'X'}, format='json').status_code, 403)
        self.assertEqual(self.client.post(f'/api/accounts/users/{other_principal.id}/reset-password/', {}, format='json').status_code, 403)
        self.assertEqual(self.client.post(f'/api/accounts/users/{other_principal.id}/toggle-active/').status_code, 403)

        # 6. Teacher logs in with temp password -> must_change_password=True -> forced change without old_password
        anon = APIClient()
        login1 = anon.post('/api/auth/login/', {'username': t_user.username, 'password': temp_pwd}, format='json')
        self.assertEqual(login1.status_code, 200)
        self.assertTrue(login1.data['user']['must_change_password'])
        old_refresh = login1.data['refresh']

        anon.credentials(HTTP_AUTHORIZATION=f"Bearer {login1.data['access']}")
        chg = anon.post('/api/auth/change-password/', {
            'new_password': 'NewStrongPass@2026',
            'confirm_password': 'NewStrongPass@2026',
        }, format='json')
        self.assertEqual(chg.status_code, 200)
        self.assertFalse(chg.data['user']['must_change_password'])
        self.assertEqual(anon.post('/api/auth/token/refresh/', {'refresh': old_refresh}, format='json').status_code, 401)

        # 7. Teacher, Student, Parent blocked from user management APIs
        self.client.force_authenticate(t_user)
        self.assertEqual(self.client.get('/api/accounts/users/').status_code, 403)
        self.assertEqual(self.client.post('/api/accounts/users/', {'role': 'STUDENT'}, format='json').status_code, 403)

        self.client.force_authenticate(stu.user)
        self.assertEqual(self.client.get('/api/accounts/users/').status_code, 403)

        # 8. Principal resets Teacher password -> must_change_password=True & refresh token invalidated
        new_refresh = chg.data['refresh']
        self.client.force_authenticate(principal)
        rst = self.client.post(f'/api/accounts/users/{t_user.id}/reset-password/', {'generate_temp_password': True}, format='json')
        self.assertEqual(rst.status_code, 200)
        t_user.refresh_from_db()
        self.assertTrue(t_user.must_change_password)
        self.assertEqual(anon.post('/api/auth/token/refresh/', {'refresh': new_refresh}, format='json').status_code, 401)

        # 9. Deactivated user cannot log in
        tog = self.client.post(f'/api/accounts/users/{t_user.id}/toggle-active/')
        self.assertEqual(tog.status_code, 200)
        self.assertFalse(tog.data['is_active'])
        deact_login = anon.post('/api/auth/login/', {'username': t_user.username, 'password': rst.data['temporary_password']}, format='json')
        self.assertIn(deact_login.status_code, (400, 401))
