from datetime import date, time
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import User
from academics.models import AcademicYear, Class, Section, Subject, TeacherAssignment
from teachers.models import Teacher
from students.models import Student
from parents.models import Parent, StudentParent
from timetable.models import TimetableEntry


class TimetableManagementTests(APITestCase):
    def setUp(self):
        # 1. Principal
        self.principal_user = User.objects.create_user(
            username='principal_tt',
            email='principal_tt@school.edu',
            password='TestPassword123!',
            role=User.Role.PRINCIPAL,
            first_name='Principal',
            last_name='Leader'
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
            username='t1_tt',
            email='t1@school.edu',
            password='TestPassword123!',
            role=User.Role.TEACHER,
            first_name='Aditi',
            last_name='Sharma'
        )
        self.teacher1 = Teacher.objects.create(
            user=self.teacher1_user,
            employee_id='TCH-101',
            qualification='M.Sc. Mathematics',
            joining_date=date(2023, 6, 1)
        )

        self.teacher2_user = User.objects.create_user(
            username='t2_tt',
            email='t2@school.edu',
            password='TestPassword123!',
            role=User.Role.TEACHER,
            first_name='Suresh',
            last_name='Raina'
        )
        self.teacher2 = Teacher.objects.create(
            user=self.teacher2_user,
            employee_id='TCH-102',
            qualification='M.Sc. Physics',
            joining_date=date(2023, 6, 1)
        )

        # 4. Classes & Sections
        self.class10 = Class.objects.create(name='Grade 10', academic_year=self.academic_year)
        self.sec10A = Section.objects.create(academic_class=self.class10, name='Section A')
        self.sec10B = Section.objects.create(academic_class=self.class10, name='Section B')

        # 5. Subjects
        self.math = Subject.objects.create(name='Mathematics', subject_code='MATH101')
        self.physics = Subject.objects.create(name='Physics', subject_code='PHY101')

        # 6. Official Teacher Assignments
        # Teacher 1 assigned to teach Math for 10A and 10B
        self.asg1 = TeacherAssignment.objects.create(
            teacher=self.teacher1,
            section=self.sec10A,
            subject=self.math,
            academic_year=self.academic_year
        )
        self.asg2 = TeacherAssignment.objects.create(
            teacher=self.teacher1,
            section=self.sec10B,
            subject=self.math,
            academic_year=self.academic_year
        )
        # Teacher 2 assigned to teach Physics for 10A
        self.asg3 = TeacherAssignment.objects.create(
            teacher=self.teacher2,
            section=self.sec10A,
            subject=self.physics,
            academic_year=self.academic_year
        )

        # 7. Student in Section 10A
        self.student_user = User.objects.create_user(
            username='stu_tt_101',
            email='stu_tt@school.edu',
            password='TestPassword123!',
            role=User.Role.STUDENT,
            first_name='Aarav',
            last_name='Kumar'
        )
        self.student = Student.objects.create(
            user=self.student_user,
            admission_number='ADM-TT-101',
            date_of_birth=date(2010, 5, 12),
            gender=Student.Gender.MALE,
            class_section=self.sec10A,
            academic_year=self.academic_year
        )

        # 8. Parent of Student
        self.parent_user = User.objects.create_user(
            username='parent_tt_101',
            email='parent_tt@school.edu',
            password='TestPassword123!',
            role=User.Role.PARENT,
            first_name='Rajesh',
            last_name='Kumar'
        )
        self.parent = Parent.objects.create(user=self.parent_user, phone_number='9876543210')
        StudentParent.objects.create(
            student=self.student,
            parent=self.parent,
            relationship=StudentParent.Relationship.FATHER
        )

    def test_principal_can_create_timetable_entry(self):
        """Principal creates a valid timetable slot with official teacher assignment"""
        self.client.force_authenticate(user=self.principal_user)
        payload = {
            'academic_year': self.academic_year.id,
            'section': self.sec10A.id,
            'subject': self.math.id,
            'teacher': self.teacher1.id,
            'day_of_week': 'MON',
            'period_number': 1,
            'start_time': '08:30:00',
            'end_time': '09:15:00',
            'room_number': 'Room 101',
            'entry_type': 'LECTURE'
        }
        response = self.client.post('/api/timetable/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(TimetableEntry.objects.count(), 1)

    def test_teacher_conflict_prevented(self):
        """Teacher cannot teach two different sections at overlapping times"""
        # Teacher 1 scheduled for Section 10A on Monday 08:30–09:15
        TimetableEntry.objects.create(
            academic_year=self.academic_year,
            section=self.sec10A,
            subject=self.math,
            teacher=self.teacher1,
            day_of_week='MON',
            period_number=1,
            start_time=time(8, 30),
            end_time=time(9, 15),
            room_number='Room 101'
        )

        # Attempt to schedule Teacher 1 for Section 10B overlapping Monday 09:00–09:45
        self.client.force_authenticate(user=self.principal_user)
        payload = {
            'academic_year': self.academic_year.id,
            'section': self.sec10B.id,
            'subject': self.math.id,
            'teacher': self.teacher1.id,
            'day_of_week': 'MON',
            'period_number': 2,
            'start_time': '09:00:00',
            'end_time': '09:45:00',
            'room_number': 'Room 102',
            'entry_type': 'LECTURE'
        }
        response = self.client.post('/api/timetable/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('teacher', response.data)

    def test_class_section_conflict_prevented(self):
        """Section 10A cannot have two subjects at overlapping times"""
        TimetableEntry.objects.create(
            academic_year=self.academic_year,
            section=self.sec10A,
            subject=self.math,
            teacher=self.teacher1,
            day_of_week='MON',
            period_number=1,
            start_time=time(8, 30),
            end_time=time(9, 15)
        )

        # Attempt to schedule Physics for Section 10A at overlapping time
        self.client.force_authenticate(user=self.principal_user)
        payload = {
            'academic_year': self.academic_year.id,
            'section': self.sec10A.id,
            'subject': self.physics.id,
            'teacher': self.teacher2.id,
            'day_of_week': 'MON',
            'period_number': 2,
            'start_time': '08:45:00',
            'end_time': '09:30:00',
            'entry_type': 'LECTURE'
        }
        response = self.client.post('/api/timetable/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('section', response.data)

    def test_room_conflict_prevented(self):
        """Same room cannot be booked by two classes at overlapping times"""
        TimetableEntry.objects.create(
            academic_year=self.academic_year,
            section=self.sec10A,
            subject=self.math,
            teacher=self.teacher1,
            day_of_week='TUE',
            period_number=1,
            start_time=time(9, 0),
            end_time=time(9, 45),
            room_number='Lab 1'
        )

        # Attempt to book Lab 1 for Section 10B at overlapping time
        self.client.force_authenticate(user=self.principal_user)
        payload = {
            'academic_year': self.academic_year.id,
            'section': self.sec10B.id,
            'subject': self.math.id,
            'teacher': self.teacher1.id,
            'day_of_week': 'TUE',
            'period_number': 2,
            'start_time': '09:30:00',
            'end_time': '10:15:00',
            'room_number': 'Lab 1',
            'entry_type': 'LECTURE'
        }
        response = self.client.post('/api/timetable/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('room_number', response.data)

    def test_invalid_teacher_assignment_rejected(self):
        """Teacher 2 is NOT assigned to teach Math for 10B -> rejected"""
        self.client.force_authenticate(user=self.principal_user)
        payload = {
            'academic_year': self.academic_year.id,
            'section': self.sec10B.id,
            'subject': self.math.id,
            'teacher': self.teacher2.id,  # not assigned to teach math for 10B
            'day_of_week': 'WED',
            'period_number': 1,
            'start_time': '10:00:00',
            'end_time': '10:45:00',
            'entry_type': 'LECTURE'
        }
        response = self.client.post('/api/timetable/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('teacher', response.data)

    def test_invalid_time_range_rejected(self):
        """start_time >= end_time is rejected"""
        self.client.force_authenticate(user=self.principal_user)
        payload = {
            'academic_year': self.academic_year.id,
            'section': self.sec10A.id,
            'subject': self.math.id,
            'teacher': self.teacher1.id,
            'day_of_week': 'THU',
            'period_number': 1,
            'start_time': '10:00:00',
            'end_time': '09:30:00',  # invalid: ends before it starts!
            'entry_type': 'LECTURE'
        }
        response = self.client.post('/api/timetable/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('end_time', response.data)

    def test_teacher_can_only_view_own_timetable(self):
        """Teacher 1 can view only their own scheduled classes"""
        entry1 = TimetableEntry.objects.create(
            academic_year=self.academic_year,
            section=self.sec10A,
            subject=self.math,
            teacher=self.teacher1,
            day_of_week='MON',
            period_number=1,
            start_time=time(8, 30),
            end_time=time(9, 15)
        )
        entry2 = TimetableEntry.objects.create(
            academic_year=self.academic_year,
            section=self.sec10A,
            subject=self.physics,
            teacher=self.teacher2,
            day_of_week='MON',
            period_number=2,
            start_time=time(9, 30),
            end_time=time(10, 15)
        )

        self.client.force_authenticate(user=self.teacher1_user)
        response = self.client.get('/api/timetable/teacher-view/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['schedule']['MON']), 1)
        self.assertEqual(response.data['schedule']['MON'][0]['id'], entry1.id)

        # Teacher cannot modify timetable
        post_res = self.client.post('/api/timetable/', {'period_number': 3})
        self.assertEqual(post_res.status_code, status.HTTP_403_FORBIDDEN)

    def test_student_and_parent_can_only_view_published_class_timetable(self):
        """Student and Parent see only published timetable for their section"""
        TimetableEntry.objects.create(
            academic_year=self.academic_year,
            section=self.sec10A,
            subject=self.math,
            teacher=self.teacher1,
            day_of_week='MON',
            period_number=1,
            start_time=time(8, 30),
            end_time=time(9, 15),
            is_published=True
        )

        # Student view
        self.client.force_authenticate(user=self.student_user)
        stu_res = self.client.get('/api/timetable/student-view/')
        self.assertEqual(stu_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(stu_res.data['schedule']['MON']), 1)

        # Parent view
        self.client.force_authenticate(user=self.parent_user)
        parent_res = self.client.get(f'/api/timetable/parent-view/?student_id={self.student.id}')
        self.assertEqual(parent_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(parent_res.data['schedule']['MON']), 1)

    def test_copy_section_timetable(self):
        """Principal copies timetable from Section 10A to Section 10B"""
        TimetableEntry.objects.create(
            academic_year=self.academic_year,
            section=self.sec10A,
            subject=self.math,
            teacher=self.teacher1,
            day_of_week='MON',
            period_number=1,
            start_time=time(8, 30),
            end_time=time(9, 15)
        )

        self.client.force_authenticate(user=self.principal_user)
        payload = {
            'source_section_id': self.sec10A.id,
            'target_section_id': self.sec10B.id,
            'academic_year_id': self.academic_year.id,
            'overwrite': True
        }
        response = self.client.post('/api/timetable/copy-section/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['copied_count'], 1)
        self.assertTrue(TimetableEntry.objects.filter(section=self.sec10B).exists())
