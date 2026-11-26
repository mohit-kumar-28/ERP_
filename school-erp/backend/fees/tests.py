from datetime import date, timedelta
from decimal import Decimal
from django.core.management import call_command
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import User
from academics.models import AcademicYear, Class, Section
from teachers.models import Teacher
from students.models import Student
from parents.models import Parent, StudentParent
from notifications.models import Notification
from reports.models import AuditLog
from fees.models import FeeStructure, StudentInvoice, Payment


class FeeManagementTests(APITestCase):
    def setUp(self):
        self.today = timezone.localdate()

        self.principal_user = User.objects.create_user(
            username='principal_fee',
            email='p_fee@school.edu',
            password='TestPassword123!',
            role=User.Role.PRINCIPAL,
            first_name='Principal',
            last_name='Admin'
        )
        self.teacher_user = User.objects.create_user(
            username='teacher_fee',
            email='t_fee@school.edu',
            password='TestPassword123!',
            role=User.Role.TEACHER,
            first_name='Teacher',
            last_name='User'
        )
        Teacher.objects.create(
            user=self.teacher_user,
            employee_id='TCH-FEE-01',
            qualification='M.Sc.',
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

        self.stu1_user = User.objects.create_user(
            username='stu_fee_1',
            email='s1_fee@school.edu',
            password='TestPassword123!',
            role=User.Role.STUDENT,
            first_name='Aarav',
            last_name='Patel'
        )
        self.stu1 = Student.objects.create(
            user=self.stu1_user,
            admission_number='ADM-FEE-01',
            date_of_birth=date(2010, 5, 10),
            gender=Student.Gender.MALE,
            class_section=self.sec10A,
            academic_year=self.ay,
            status=Student.Status.ACTIVE
        )

        self.stu2_user = User.objects.create_user(
            username='stu_fee_2',
            email='s2_fee@school.edu',
            password='TestPassword123!',
            role=User.Role.STUDENT,
            first_name='Diya',
            last_name='Patel'
        )
        self.stu2 = Student.objects.create(
            user=self.stu2_user,
            admission_number='ADM-FEE-02',
            date_of_birth=date(2010, 8, 20),
            gender=Student.Gender.FEMALE,
            class_section=self.sec10A,
            academic_year=self.ay,
            status=Student.Status.ACTIVE
        )

        self.stu3_user = User.objects.create_user(
            username='stu_fee_3',
            email='s3_fee@school.edu',
            password='TestPassword123!',
            role=User.Role.STUDENT,
            first_name='Other',
            last_name='Student'
        )
        self.stu3 = Student.objects.create(
            user=self.stu3_user,
            admission_number='ADM-FEE-03',
            date_of_birth=date(2010, 1, 1),
            gender=Student.Gender.MALE,
            class_section=self.sec10A,
            academic_year=self.ay,
            status=Student.Status.ACTIVE
        )

        self.parent_user = User.objects.create_user(
            username='par_fee_1',
            email='par_fee@school.edu',
            password='TestPassword123!',
            role=User.Role.PARENT,
            first_name='Ramesh',
            last_name='Patel'
        )
        self.parent = Parent.objects.create(user=self.parent_user, phone_number='9876543210')
        StudentParent.objects.create(student=self.stu1, parent=self.parent, relationship=StudentParent.Relationship.FATHER)
        StudentParent.objects.create(student=self.stu2, parent=self.parent, relationship=StudentParent.Relationship.FATHER)

    def test_fee_structure_crud_and_validation(self):
        self.client.force_authenticate(user=self.principal_user)

        # Negative amount rejected
        bad_res = self.client.post('/api/fees/structures/', {
            'academic_year': self.ay.id,
            'academic_class': self.cls10.id,
            'fee_name': 'Invalid Fee',
            'category': 'TUITION',
            'amount': '-500.00',
            'due_date': str(self.today + timedelta(days=10))
        }, format='json')
        self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid structure
        ok_res = self.client.post('/api/fees/structures/', {
            'academic_year': self.ay.id,
            'academic_class': self.cls10.id,
            'fee_name': 'Term 1 Tuition Fee',
            'category': 'TUITION',
            'frequency': 'QUARTERLY',
            'amount': '15000.00',
            'due_date': str(self.today + timedelta(days=10)),
            'late_fee_type': 'FIXED',
            'late_fee_value': '500.00'
        }, format='json')
        self.assertEqual(ok_res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(AuditLog.objects.filter(action='FEE_STRUCTURE_CREATED').exists())

    def test_bulk_invoice_generation_and_duplicate_prevention(self):
        fs = FeeStructure.objects.create(
            academic_year=self.ay,
            academic_class=self.cls10,
            fee_name='Annual Tuition',
            category=FeeStructure.Category.TUITION,
            amount=Decimal('20000.00'),
            due_date=self.today + timedelta(days=15)
        )
        self.client.force_authenticate(user=self.principal_user)
        res = self.client.post('/api/fees/invoices/generate-bulk/', {
            'fee_structure_id': fs.id,
            'billing_period': '2026-2027'
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['created_count'], 3)

        # Re-running skips existing duplicates
        dup_res = self.client.post('/api/fees/invoices/generate-bulk/', {
            'fee_structure_id': fs.id,
            'billing_period': '2026-2027'
        }, format='json')
        self.assertEqual(dup_res.data['created_count'], 0)
        self.assertEqual(dup_res.data['skipped_count'], 3)

        # Notifications generated for student & parent
        self.assertTrue(Notification.objects.filter(user=self.stu1_user, notification_type='FEES').exists())
        self.assertTrue(Notification.objects.filter(user=self.parent_user, notification_type='FEES').exists())

    def test_concessions_partial_full_payments_receipt_and_reversal(self):
        fs = FeeStructure.objects.create(
            academic_year=self.ay,
            academic_class=self.cls10,
            fee_name='Lab Fee',
            category=FeeStructure.Category.LABORATORY,
            amount=Decimal('10000.00'),
            due_date=self.today + timedelta(days=10)
        )
        inv = StudentInvoice.objects.create(
            student=self.stu1,
            fee_structure=fs,
            total_amount=Decimal('10000.00'),
            billing_period='Annual'
        )
        self.client.force_authenticate(user=self.principal_user)

        # Excessive concession rejected
        bad_conc = self.client.post(f'/api/fees/invoices/{inv.id}/apply-concession/', {
            'concession_type': 'FIXED',
            'value': '12000.00',
            'reason': 'Too high'
        }, format='json')
        self.assertEqual(bad_conc.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid 20% scholarship -> ₹2000 discount, balance ₹8000
        ok_conc = self.client.post(f'/api/fees/invoices/{inv.id}/apply-concession/', {
            'concession_type': 'PERCENTAGE',
            'value': '20.00',
            'reason': 'Merit Scholarship'
        }, format='json')
        self.assertEqual(ok_conc.status_code, status.HTTP_200_OK)
        self.assertEqual(Decimal(ok_conc.data['discount']), Decimal('2000.00'))
        self.assertEqual(Decimal(ok_conc.data['balance_amount']), Decimal('8000.00'))

        # Partial payment ₹5000 via UPI
        p1_res = self.client.post('/api/fees/payments/', {
            'invoice': inv.id,
            'amount': '5000.00',
            'payment_method': 'UPI',
            'transaction_reference': 'UPI-TXN-9991'
        }, format='json')
        self.assertEqual(p1_res.status_code, status.HTTP_201_CREATED)
        inv.refresh_from_db()
        self.assertEqual(inv.status, StudentInvoice.Status.PARTIAL)
        self.assertEqual(inv.balance_amount, Decimal('3000.00'))

        # Duplicate transaction reference rejected
        dup_ref = self.client.post('/api/fees/payments/', {
            'invoice': inv.id,
            'amount': '1000.00',
            'payment_method': 'UPI',
            'transaction_reference': 'UPI-TXN-9991'
        }, format='json')
        self.assertEqual(dup_ref.status_code, status.HTTP_400_BAD_REQUEST)

        # Overpayment rejected
        over_res = self.client.post('/api/fees/payments/', {
            'invoice': inv.id,
            'amount': '4000.00',
            'payment_method': 'CASH'
        }, format='json')
        self.assertEqual(over_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Full remaining payment ₹3000 -> PAID
        p2_res = self.client.post('/api/fees/payments/', {
            'invoice': inv.id,
            'amount': '3000.00',
            'payment_method': 'CASH'
        }, format='json')
        self.assertEqual(p2_res.status_code, status.HTTP_201_CREATED)
        inv.refresh_from_db()
        self.assertEqual(inv.status, StudentInvoice.Status.PAID)
        self.assertEqual(inv.balance_amount, Decimal('0.00'))

        # Receipt retrieval
        rcpt_res = self.client.get(f'/api/fees/payments/{p2_res.data["id"]}/receipt/')
        self.assertEqual(rcpt_res.status_code, status.HTTP_200_OK)
        self.assertEqual(rcpt_res.data['remaining_balance'], '0.00')

        # Cannot cancel invoice with paid amount > 0
        cancel_fail = self.client.post(f'/api/fees/invoices/{inv.id}/cancel/', {'reason': 'Test'})
        self.assertEqual(cancel_fail.status_code, status.HTTP_400_BAD_REQUEST)

        # Reverse payment -> balance restored
        rev_res = self.client.post(f'/api/fees/payments/{p2_res.data["id"]}/reverse/', {'reason': 'Cheque bounced'})
        self.assertEqual(rev_res.status_code, status.HTTP_200_OK)
        inv.refresh_from_db()
        self.assertEqual(inv.balance_amount, Decimal('3000.00'))
        self.assertEqual(inv.status, StudentInvoice.Status.PARTIAL)

    def test_late_fee_command_runs_once(self):
        fs = FeeStructure.objects.create(
            academic_year=self.ay,
            academic_class=self.cls10,
            fee_name='Transport Fee',
            category=FeeStructure.Category.TRANSPORT,
            amount=Decimal('5000.00'),
            due_date=self.today - timedelta(days=2),
            late_fee_type=FeeStructure.LateFeeType.FIXED,
            late_fee_value=Decimal('250.00')
        )
        inv = StudentInvoice.objects.create(
            student=self.stu1,
            fee_structure=fs,
            total_amount=Decimal('5000.00'),
            due_date=self.today - timedelta(days=2)
        )
        call_command('process_overdue_fees')
        inv.refresh_from_db()
        self.assertEqual(inv.status, StudentInvoice.Status.OVERDUE)
        self.assertEqual(inv.late_fee, Decimal('250.00'))
        self.assertEqual(inv.balance_amount, Decimal('5250.00'))

        # Running again does NOT double-charge late fee
        call_command('process_overdue_fees')
        inv.refresh_from_db()
        self.assertEqual(inv.late_fee, Decimal('250.00'))
        self.assertEqual(inv.balance_amount, Decimal('5250.00'))

    def test_rbac_teacher_blocked_student_parent_scoped(self):
        fs = FeeStructure.objects.create(
            academic_year=self.ay,
            academic_class=self.cls10,
            fee_name='Exam Fee',
            category=FeeStructure.Category.EXAMINATION,
            amount=Decimal('1200.00'),
            due_date=self.today + timedelta(days=5)
        )
        inv1 = StudentInvoice.objects.create(student=self.stu1, fee_structure=fs, total_amount=Decimal('1200.00'))
        inv2 = StudentInvoice.objects.create(student=self.stu2, fee_structure=fs, total_amount=Decimal('1200.00'))
        inv3 = StudentInvoice.objects.create(student=self.stu3, fee_structure=fs, total_amount=Decimal('1200.00'))

        # Teacher receives 403 on financial endpoints
        self.client.force_authenticate(user=self.teacher_user)
        self.assertEqual(self.client.get('/api/fees/invoices/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get('/api/fees/payments/').status_code, status.HTTP_403_FORBIDDEN)

        # Student 1 only sees inv1, cannot write
        self.client.force_authenticate(user=self.stu1_user)
        s_res = self.client.get('/api/fees/invoices/')
        s_ids = [i['id'] for i in s_res.data.get('results', s_res.data)]
        self.assertEqual(s_ids, [inv1.id])
        self.assertEqual(self.client.post('/api/fees/payments/', {'invoice': inv1.id, 'amount': '100.00'}).status_code, status.HTTP_403_FORBIDDEN)

        # Parent sees stu1 and stu2, never stu3
        self.client.force_authenticate(user=self.parent_user)
        p_res = self.client.get('/api/fees/invoices/')
        p_ids = {i['id'] for i in p_res.data.get('results', p_res.data)}
        self.assertEqual(p_ids, {inv1.id, inv2.id})
        self.assertNotIn(inv3.id, p_ids)

        # Parent filtering by specific child
        p_child_res = self.client.get(f'/api/fees/invoices/?student_id={self.stu2.id}')
        p_child_ids = [i['id'] for i in p_child_res.data.get('results', p_child_res.data)]
        self.assertEqual(p_child_ids, [inv2.id])
