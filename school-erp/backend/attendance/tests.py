from datetime import date, timedelta
from rest_framework import status
from rest_framework.test import APITestCase
from accounts.models import User
from academics.models import AcademicYear, Class, Section, TeacherAssignment, Subject
from students.models import Student
from teachers.models import Teacher
from parents.models import Parent, StudentParent
from attendance.models import Attendance
from attendance.views import calculate_attendance_percentage


class AttendanceManagementTests(APITestCase):
    def setUp(self):
        # 1. Principal User
        self.principal_user = User.objects.create_user(
            username='principal_att',
            email='principal_att@school.edu',
            password='TestPassword123!',
            role=User.Role.PRINCIPAL,
            first_name='Principal',
            last_name='Director'
        )

        # 2. Academic Cycle
        self.academic_year = AcademicYear.objects.create(
            name='2026-2027',
            start_date=date(2026, 4, 1),
            end_date=date(2027, 3, 31),
            is_active=True
        )

        # 3. Two Teachers
        self.teacher1_user = User.objects.create_user(
            username='teacher1_att',
            email='teacher1@school.edu',
            password='TestPassword123!',
            role=User.Role.TEACHER,
            first_name='Anita',
            last_name='Desai'
        )
        self.teacher1 = Teacher.objects.create(
            user=self.teacher1_user,
            employee_id='TCH-001',
            qualification='M.Sc Mathematics',
            joining_date=date(2023, 6, 1)
        )

        self.teacher2_user = User.objects.create_user(
            username='teacher2_att',
            email='teacher2@school.edu',
            password='TestPassword123!',
            role=User.Role.TEACHER,
            first_name='Vikram',
            last_name='Rathore'
        )
        self.teacher2 = Teacher.objects.create(
            user=self.teacher2_user,
            employee_id='TCH-002',
            qualification='M.A. English',
            joining_date=date(2023, 6, 1)
        )

        # 4. Classes & Sections
        self.class10 = Class.objects.create(
            name='Grade 10',
            academic_year=self.academic_year,
            class_teacher=self.teacher1  # teacher1 is class teacher of Grade 10
        )
        self.section10A = Section.objects.create(
            academic_class=self.class10,
            name='Section A'
        )

        self.class9 = Class.objects.create(
            name='Grade 9',
            academic_year=self.academic_year,
            class_teacher=self.teacher2  # teacher2 is class teacher of Grade 9
        )
        self.section9A = Section.objects.create(
            academic_class=self.class9,
            name='Section A'
        )

        # 5. Students in Section 10A
        self.student1_user = User.objects.create_user(
            username='stu_101',
            email='stu101@school.edu',
            password='TestPassword123!',
            role=User.Role.STUDENT,
            first_name='Aarav',
            last_name='Kumar'
        )
        self.student1 = Student.objects.create(
            user=self.student1_user,
            admission_number='ADM-101',
            date_of_birth=date(2010, 5, 12),
            gender=Student.Gender.MALE,
            class_section=self.section10A,
            academic_year=self.academic_year,
            status=Student.Status.ACTIVE
        )

        self.student2_user = User.objects.create_user(
            username='stu_102',
            email='stu102@school.edu',
            password='TestPassword123!',
            role=User.Role.STUDENT,
            first_name='Diya',
            last_name='Sharma'
        )
        self.student2 = Student.objects.create(
            user=self.student2_user,
            admission_number='ADM-102',
            date_of_birth=date(2010, 8, 20),
            gender=Student.Gender.FEMALE,
            class_section=self.section10A,
            academic_year=self.academic_year,
            status=Student.Status.ACTIVE
        )

        # Student in Section 9A
        self.student3_user = User.objects.create_user(
            username='stu_103',
            email='stu103@school.edu',
            password='TestPassword123!',
            role=User.Role.STUDENT,
            first_name='Rohan',
            last_name='Verma'
        )
        self.student3 = Student.objects.create(
            user=self.student3_user,
            admission_number='ADM-103',
            date_of_birth=date(2011, 2, 14),
            gender=Student.Gender.MALE,
            class_section=self.section9A,
            academic_year=self.academic_year,
            status=Student.Status.ACTIVE
        )

        # 6. Parent of Student 1
        self.parent_user = User.objects.create_user(
            username='parent_101',
            email='parent101@school.edu',
            password='TestPassword123!',
            role=User.Role.PARENT,
            first_name='Rajesh',
            last_name='Kumar'
        )
        self.parent = Parent.objects.create(
            user=self.parent_user,
            phone_number='9876543210'
        )
        StudentParent.objects.create(
            student=self.student1,
            parent=self.parent,
            relationship=StudentParent.Relationship.FATHER,
            is_primary_contact=True
        )

        self.today = date(2026, 11, 24)

    def test_teacher_can_mark_attendance_for_assigned_section(self):
        """Teacher 1 marks attendance for student in Section 10A (supervised)"""
        self.client.force_authenticate(user=self.teacher1_user)
        payload = {
            'student': self.student1.id,
            'date': str(self.today),
            'status': 'PRESENT',
            'remarks': 'On time'
        }
        response = self.client.post('/api/attendance/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(Attendance.objects.filter(student=self.student1, date=self.today).exists())

    def test_teacher_cannot_mark_attendance_for_unassigned_section(self):
        """Teacher 1 cannot mark attendance for Student 3 in Section 9A (supervised by Teacher 2)"""
        self.client.force_authenticate(user=self.teacher1_user)
        payload = {
            'student': self.student3.id,
            'date': str(self.today),
            'status': 'PRESENT'
        }
        response = self.client.post('/api/attendance/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_duplicate_attendance_prevented(self):
        """Cannot record duplicate attendance for same student and date"""
        Attendance.objects.create(
            student=self.student1,
            date=self.today,
            status=Attendance.Status.PRESENT
        )
        self.client.force_authenticate(user=self.principal_user)
        payload = {
            'student': self.student1.id,
            'date': str(self.today),
            'status': 'ABSENT'
        }
        response = self.client.post('/api/attendance/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_bulk_attendance_submission(self):
        """Bulk submission records all students in section atomically"""
        self.client.force_authenticate(user=self.teacher1_user)
        payload = {
            'section_id': self.section10A.id,
            'date': str(self.today),
            'records': [
                {'student_id': self.student1.id, 'status': 'PRESENT', 'remarks': ''},
                {'student_id': self.student2.id, 'status': 'LATE', 'remarks': '15 mins late'},
            ]
        }
        response = self.client.post('/api/attendance/bulk-mark/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['records_count'], 2)

        att1 = Attendance.objects.get(student=self.student1, date=self.today)
        att2 = Attendance.objects.get(student=self.student2, date=self.today)
        self.assertEqual(att1.status, Attendance.Status.PRESENT)
        self.assertEqual(att2.status, Attendance.Status.LATE)

    def test_bulk_attendance_rolls_back_on_invalid_student(self):
        """Bulk operation is transactional; fails and rolls back if an invalid student is included"""
        self.client.force_authenticate(user=self.teacher1_user)
        payload = {
            'section_id': self.section10A.id,
            'date': str(self.today),
            'records': [
                {'student_id': self.student1.id, 'status': 'PRESENT', 'remarks': ''},
                {'student_id': self.student3.id, 'status': 'PRESENT', 'remarks': ''},  # student 3 belongs to section 9A!
            ]
        }
        response = self.client.post('/api/attendance/bulk-mark/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        # Verify rollback: student 1 attendance was NOT created
        self.assertFalse(Attendance.objects.filter(student=self.student1, date=self.today).exists())

    def test_invalid_status_rejected(self):
        """Reject invalid attendance status"""
        self.client.force_authenticate(user=self.principal_user)
        payload = {
            'student': self.student1.id,
            'date': str(self.today),
            'status': 'INVALID_STATUS'
        }
        response = self.client.post('/api/attendance/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_student_can_only_view_own_attendance(self):
        """Student 1 can only see own attendance and cannot modify"""
        Attendance.objects.create(student=self.student1, date=self.today, status=Attendance.Status.PRESENT)
        Attendance.objects.create(student=self.student2, date=self.today, status=Attendance.Status.PRESENT)

        self.client.force_authenticate(user=self.student1_user)
        response = self.client.get('/api/attendance/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        results = response.data.get('results', response.data)
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]['student'], self.student1.id)

        # Student cannot create attendance
        post_res = self.client.post('/api/attendance/', {'student': self.student1.id, 'date': str(self.today + timedelta(days=1)), 'status': 'PRESENT'})
        self.assertEqual(post_res.status_code, status.HTTP_403_FORBIDDEN)

    def test_parent_can_only_view_linked_child_attendance(self):
        """Parent can only view attendance for linked children"""
        Attendance.objects.create(student=self.student1, date=self.today, status=Attendance.Status.PRESENT)
        Attendance.objects.create(student=self.student2, date=self.today, status=Attendance.Status.PRESENT)

        self.client.force_authenticate(user=self.parent_user)
        response = self.client.get('/api/attendance/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        results = response.data.get('results', response.data)
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]['student'], self.student1.id)

    def test_attendance_percentage_calculation_policy(self):
        """
        Verify:
        Attendance % = (Present + Late + Half Day) / Total Working Days * 100
        Denominator includes all 5 statuses: Present, Late, Half_Day, Absent, Leave.
        """
        # 10 working days: 6 Present, 1 Late, 1 Half Day, 1 Absent, 1 Leave
        # Attended = 6 + 1 + 1 = 8
        # Total = 10
        # Percentage = 8 / 10 * 100 = 80.0%
        pct = calculate_attendance_percentage(
            present=6,
            late=1,
            half_day=1,
            total=10
        )
        self.assertEqual(pct, 80.0)

        # Verify through student-summary endpoint
        dates = [self.today - timedelta(days=i) for i in range(10)]
        statuses = [
            Attendance.Status.PRESENT, Attendance.Status.PRESENT, Attendance.Status.PRESENT,
            Attendance.Status.PRESENT, Attendance.Status.PRESENT, Attendance.Status.PRESENT,
            Attendance.Status.LATE,
            Attendance.Status.HALF_DAY,
            Attendance.Status.ABSENT,
            Attendance.Status.LEAVE,
        ]
        for d, s in zip(dates, statuses):
            Attendance.objects.create(student=self.student1, date=d, status=s)

        self.client.force_authenticate(user=self.student1_user)
        summary_res = self.client.get('/api/attendance/student-summary/')
        self.assertEqual(summary_res.status_code, status.HTTP_200_OK)
        self.assertEqual(summary_res.data['total_working_days'], 10)
        self.assertEqual(summary_res.data['present_days'], 6)
        self.assertEqual(summary_res.data['late_days'], 1)
        self.assertEqual(summary_res.data['half_day_days'], 1)
        self.assertEqual(summary_res.data['absent_days'], 1)
        self.assertEqual(summary_res.data['leave_days'], 1)
        self.assertEqual(summary_res.data['attendance_percentage'], 80.0)

    def test_principal_school_wide_and_csv_export(self):
        """Principal has school-wide access and can export CSV"""
        Attendance.objects.create(student=self.student1, date=self.today, status=Attendance.Status.PRESENT)
        Attendance.objects.create(student=self.student3, date=self.today, status=Attendance.Status.ABSENT)

        self.client.force_authenticate(user=self.principal_user)
        response = self.client.get('/api/attendance/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        results = response.data.get('results', response.data)
        self.assertEqual(len(results), 2)

        csv_response = self.client.get('/api/attendance/export-csv/')
        self.assertEqual(csv_response.status_code, status.HTTP_200_OK)
        self.assertEqual(csv_response['Content-Type'], 'text/csv')
        self.assertIn('ADM-101', csv_response.content.decode('utf-8'))
        self.assertIn('ADM-103', csv_response.content.decode('utf-8'))
