from datetime import date, time, timedelta
from decimal import Decimal
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import User
from academics.models import AcademicYear, Class, Section
from teachers.models import Teacher
from students.models import Student
from parents.models import Parent, StudentParent
from fees.models import FeeStructure, StudentInvoice
from notifications.models import Notification
from reports.models import AuditLog
from transport.models import Vehicle, Driver, TransportRoute, TransportStop, StudentTransport


class TransportManagementTests(APITestCase):
    def setUp(self):
        self.today = timezone.localdate()

        self.principal_user = User.objects.create_user(
            username='principal_tr',
            email='p_tr@school.edu',
            password='TestPassword123!',
            role=User.Role.PRINCIPAL,
            first_name='Principal',
            last_name='Admin'
        )
        self.teacher_user = User.objects.create_user(
            username='teacher_tr',
            email='t_tr@school.edu',
            password='TestPassword123!',
            role=User.Role.TEACHER
        )
        Teacher.objects.create(
            user=self.teacher_user,
            employee_id='TCH-TR-01',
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
            username='stu_tr_1',
            email='s1_tr@school.edu',
            password='TestPassword123!',
            role=User.Role.STUDENT,
            first_name='Aarav',
            last_name='Nair'
        )
        self.stu1 = Student.objects.create(
            user=self.stu1_user,
            admission_number='ADM-TR-01',
            date_of_birth=date(2010, 5, 10),
            gender=Student.Gender.MALE,
            class_section=self.sec10A,
            academic_year=self.ay,
            status=Student.Status.ACTIVE
        )

        self.stu2_user = User.objects.create_user(
            username='stu_tr_2',
            email='s2_tr@school.edu',
            password='TestPassword123!',
            role=User.Role.STUDENT,
            first_name='Diya',
            last_name='Nair'
        )
        self.stu2 = Student.objects.create(
            user=self.stu2_user,
            admission_number='ADM-TR-02',
            date_of_birth=date(2010, 8, 20),
            gender=Student.Gender.FEMALE,
            class_section=self.sec10A,
            academic_year=self.ay,
            status=Student.Status.ACTIVE
        )

        self.parent_user = User.objects.create_user(
            username='par_tr_1',
            email='par_tr@school.edu',
            password='TestPassword123!',
            role=User.Role.PARENT,
            first_name='Mohan',
            last_name='Nair'
        )
        self.parent = Parent.objects.create(user=self.parent_user, phone_number='9876543210')
        StudentParent.objects.create(student=self.stu1, parent=self.parent)

    def test_vehicle_driver_route_conflicts_and_warnings(self):
        self.client.force_authenticate(user=self.principal_user)

        # Vehicle with expired insurance -> warning generated
        v_res = self.client.post('/api/transport/vehicles/', {
            'registration_number': 'KA-01-AB-1234',
            'vehicle_type': 'BUS',
            'capacity': 1,  # capacity 1 for testing capacity check later
            'insurance_expiry': str(self.today - timedelta(days=5)),
            'is_active': True
        }, format='json')
        self.assertEqual(v_res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(len(v_res.data['document_warnings']) > 0)
        v1_id = v_res.data['id']

        # Inactive vehicle cannot be assigned to active route
        v2 = Vehicle.objects.create(registration_number='KA-01-CD-5678', capacity=30, is_active=False)
        bad_route = self.client.post('/api/transport/routes/', {
            'route_name': 'Inactive Bus Route',
            'vehicle': v2.id,
            'status': 'ACTIVE'
        }, format='json')
        self.assertEqual(bad_route.status_code, status.HTTP_400_BAD_REQUEST)

        # Driver CRUD
        d_res = self.client.post('/api/transport/drivers/', {
            'name': 'Raju Kumar',
            'phone_number': '9876500001',
            'license_number': 'DL-KA01-9988',
            'license_expiry': str(self.today + timedelta(days=365)),
            'assigned_vehicle': v1_id,
            'is_active': True
        }, format='json')
        self.assertEqual(d_res.status_code, status.HTTP_201_CREATED)
        d1_id = d_res.data['id']

        # Active route 1 created
        r1_res = self.client.post('/api/transport/routes/', {
            'route_name': 'Route 1 - North',
            'vehicle': v1_id,
            'driver': d1_id,
            'academic_year': self.ay.id,
            'route_fee': '2500.00',
            'start_time': '07:30:00',
            'end_time': '08:30:00',
            'status': 'ACTIVE'
        }, format='json')
        self.assertEqual(r1_res.status_code, status.HTTP_201_CREATED)

        # Overlapping active route 2 with same vehicle rejected
        r2_res = self.client.post('/api/transport/routes/', {
            'route_name': 'Route 2 - Conflict',
            'vehicle': v1_id,
            'start_time': '08:00:00',
            'end_time': '09:00:00',
            'status': 'ACTIVE'
        }, format='json')
        self.assertEqual(r2_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_stops_allocation_capacity_history_and_fee_integration(self):
        v1 = Vehicle.objects.create(registration_number='KA-02-XY-1111', capacity=1, is_active=True)
        d1 = Driver.objects.create(name='Driver A', phone_number='9888811111', license_number='DL-1111', license_expiry=self.today + timedelta(days=100))
        r1 = TransportRoute.objects.create(route_name='East Express', vehicle=v1, driver=d1, academic_year=self.ay, route_fee=Decimal('3000.00'))
        r2 = TransportRoute.objects.create(route_name='West Express', academic_year=self.ay, route_fee=Decimal('3500.00'))

        s1 = TransportStop.objects.create(route=r1, stop_name='MG Road', stop_order=1, pickup_time=time(7, 45), drop_time=time(15, 30), transport_fee=Decimal('3200.00'))
        s2 = TransportStop.objects.create(route=r2, stop_name='Indiranagar', stop_order=1, pickup_time=time(8, 0), drop_time=time(15, 45), transport_fee=Decimal('3500.00'))

        self.client.force_authenticate(user=self.principal_user)

        # Stop from r2 cannot be used on r1
        mismatch = self.client.post('/api/transport/allocations/', {
            'student': self.stu1.id,
            'route': r1.id,
            'stop': s2.id,
            'academic_year': self.ay.id
        }, format='json')
        self.assertEqual(mismatch.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid allocation for stu1 on r1 (capacity 1)
        alloc_res = self.client.post('/api/transport/allocations/', {
            'student': self.stu1.id,
            'route': r1.id,
            'stop': s1.id,
            'academic_year': self.ay.id
        }, format='json')
        self.assertEqual(alloc_res.status_code, status.HTTP_201_CREATED)
        alloc1_id = alloc_res.data['id']
        self.assertEqual(Decimal(alloc_res.data['transport_fee']), Decimal('3200.00'))

        # Capacity check: stu2 on r1 rejected (1/1 seats occupied)
        cap_fail = self.client.post('/api/transport/allocations/', {
            'student': self.stu2.id,
            'route': r1.id,
            'stop': s1.id,
            'academic_year': self.ay.id
        }, format='json')
        self.assertEqual(cap_fail.status_code, status.HTTP_400_BAD_REQUEST)

        # Generate transport fee invoice & prevent duplicate for same billing period
        inv_res = self.client.post(f'/api/transport/allocations/{alloc1_id}/generate-invoice/', {
            'billing_period': 'Term 1'
        }, format='json')
        self.assertEqual(inv_res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(StudentInvoice.objects.filter(student=self.stu1, fee_structure__category=FeeStructure.Category.TRANSPORT).exists())

        inv_dup = self.client.post(f'/api/transport/allocations/{alloc1_id}/generate-invoice/', {
            'billing_period': 'Term 1'
        }, format='json')
        self.assertEqual(inv_dup.status_code, status.HTTP_400_BAD_REQUEST)

        # Change route: preserves historical allocation (INACTIVE) + creates new ACTIVE allocation
        chg_res = self.client.post(f'/api/transport/allocations/{alloc1_id}/change-route/', {
            'route_id': r2.id,
            'stop_id': s2.id
        }, format='json')
        self.assertEqual(chg_res.status_code, status.HTTP_200_OK)
        self.assertEqual(StudentTransport.objects.filter(student=self.stu1).count(), 2)
        self.assertEqual(StudentTransport.objects.filter(student=self.stu1, status='ACTIVE').count(), 1)

        # Notifications & Audit logs created
        self.assertTrue(Notification.objects.filter(user=self.stu1_user).exists())
        self.assertTrue(Notification.objects.filter(user=self.parent_user).exists())
        self.assertTrue(AuditLog.objects.filter(action='TRANSPORT_ROUTE_CHANGED').exists())

        # Route-wise student list & CSV export
        list_res = self.client.get(f'/api/transport/routes/{r2.id}/student-list/')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(list_res.data['occupied'], 1)
        csv_res = self.client.get('/api/transport/reports/export-csv/')
        self.assertEqual(csv_res.status_code, status.HTTP_200_OK)

    def test_rbac_teacher_blocked_student_parent_scoped(self):
        r1 = TransportRoute.objects.create(route_name='South Route', academic_year=self.ay)
        s1 = TransportStop.objects.create(route=r1, stop_name='Stop 1', stop_order=1, pickup_time=time(8, 0), drop_time=time(15, 0))
        alloc1 = StudentTransport.objects.create(student=self.stu1, route=r1, stop=s1, academic_year=self.ay)
        alloc2 = StudentTransport.objects.create(student=self.stu2, route=r1, stop=s1, academic_year=self.ay)

        # Teacher blocked from transport endpoints
        self.client.force_authenticate(user=self.teacher_user)
        self.assertEqual(self.client.get('/api/transport/allocations/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get('/api/transport/drivers/').status_code, status.HTTP_403_FORBIDDEN)

        # Student 1 only sees alloc1, blocked from drivers
        self.client.force_authenticate(user=self.stu1_user)
        s_res = self.client.get('/api/transport/allocations/')
        self.assertEqual([a['id'] for a in s_res.data.get('results', s_res.data)], [alloc1.id])
        self.assertEqual(self.client.get('/api/transport/drivers/').status_code, status.HTTP_403_FORBIDDEN)

        # Parent only sees linked child alloc1
        self.client.force_authenticate(user=self.parent_user)
        p_res = self.client.get('/api/transport/allocations/')
        self.assertEqual([a['id'] for a in p_res.data.get('results', p_res.data)], [alloc1.id])
