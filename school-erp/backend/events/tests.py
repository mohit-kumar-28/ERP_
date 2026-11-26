from datetime import date, timedelta
from django.contrib.auth.models import Permission
from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import User
from academics.models import AcademicYear, Class, Section, Subject, TeacherAssignment
from notifications.models import Notification
from parents.models import Parent, StudentParent
from students.models import Student
from teachers.models import Teacher
from .models import Event


class EventManagementTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.ay = AcademicYear.objects.create(
            name='2026-2027',
            start_date=date(2026, 4, 1),
            end_date=date(2027, 3, 31),
            is_active=True
        )
        self.cls10 = Class.objects.create(name='Grade 10', academic_year=self.ay)
        self.sec_a = Section.objects.create(academic_class=self.cls10, name='Section A')
        self.sec_b = Section.objects.create(academic_class=self.cls10, name='Section B')
        self.subj = Subject.objects.create(name='Mathematics', subject_code='MATH10')

        self.principal = User.objects.create_user(username='prin_ev', password='Password@123', role='PRINCIPAL', first_name='Principal', last_name='User')
        self.teacher_user = User.objects.create_user(username='teach_ev', password='Password@123', role='TEACHER', first_name='Teacher', last_name='One')
        self.teacher = Teacher.objects.create(user=self.teacher_user, employee_id='EMP-EV-1', joining_date=date(2025, 1, 1))
        TeacherAssignment.objects.create(teacher=self.teacher, section=self.sec_a, subject=self.subj, academic_year=self.ay)

        self.stu_a_user = User.objects.create_user(username='stu_ev_a', password='Password@123', role='STUDENT')
        self.stu_a = Student.objects.create(user=self.stu_a_user, admission_number='EV-A1', date_of_birth=date(2011, 5, 5), gender='MALE', class_section=self.sec_a, academic_year=self.ay)

        self.stu_b_user = User.objects.create_user(username='stu_ev_b', password='Password@123', role='STUDENT')
        self.stu_b = Student.objects.create(user=self.stu_b_user, admission_number='EV-B1', date_of_birth=date(2011, 6, 6), gender='FEMALE', class_section=self.sec_b, academic_year=self.ay)

        self.parent_user = User.objects.create_user(username='par_ev', password='Password@123', role='PARENT')
        self.parent = Parent.objects.create(user=self.parent_user)
        StudentParent.objects.create(student=self.stu_a, parent=self.parent, relationship='FATHER', is_primary_contact=True)

    def test_event_crud_date_validation_publish_cancel_and_notifications(self):
        self.client.force_authenticate(self.principal)
        now = timezone.now()

        # Invalid dates (end <= start)
        bad_res = self.client.post('/api/events/items/', {
            'title': 'Invalid Event',
            'description': 'Should fail',
            'category': 'ACADEMIC',
            'start_datetime': (now + timedelta(days=2)).isoformat(),
            'end_datetime': (now + timedelta(days=1)).isoformat(),
            'audience_type': 'ALL_SCHOOL',
        }, format='json')
        self.assertEqual(bad_res.status_code, 400)

        # Create Draft event -> should NOT notify users
        draft_res = self.client.post('/api/events/items/', {
            'title': 'Science Exhibition',
            'description': 'Annual science fair',
            'category': 'ACADEMIC',
            'start_datetime': (now + timedelta(hours=10)).isoformat(),
            'end_datetime': (now + timedelta(hours=14)).isoformat(),
            'venue': 'Main Hall',
            'audience_type': 'SPECIFIC_CLASS',
            'target_section': self.sec_a.id,
            'status': 'DRAFT',
            'requires_registration': True,
        }, format='json')
        self.assertEqual(draft_res.status_code, 201)
        event_id = draft_res.data['id']
        self.assertEqual(Notification.objects.filter(notification_type='EVENT').count(), 0)

        # Publish event -> notifies Section A student, parent, and assigned teacher (not Section B student)
        pub_res = self.client.post(f'/api/events/items/{event_id}/publish/')
        self.assertEqual(pub_res.status_code, 200)
        self.assertTrue(Notification.objects.filter(user=self.stu_a_user, related_object_id=str(event_id)).exists())
        self.assertTrue(Notification.objects.filter(user=self.parent_user, related_object_id=str(event_id)).exists())
        self.assertFalse(Notification.objects.filter(user=self.stu_b_user, related_object_id=str(event_id)).exists())

        # Reminder command dispatches reminder and deduplicates on second run
        call_command('send_event_reminders', hours=24)
        count_after_first = Notification.objects.filter(user=self.stu_a_user, notification_type='EVENT').count()
        self.assertEqual(count_after_first, 2)  # New Event + Event Reminder
        call_command('send_event_reminders', hours=24)
        self.assertEqual(Notification.objects.filter(user=self.stu_a_user, notification_type='EVENT').count(), 2)

        # Cancel event -> notifies recipients
        cancel_res = self.client.post(f'/api/events/items/{event_id}/cancel/', {'reason': 'Weather alert'}, format='json')
        self.assertEqual(cancel_res.status_code, 200)
        self.assertEqual(cancel_res.data['event']['status'], 'CANCELLED')
        self.assertTrue(Notification.objects.filter(user=self.stu_a_user, title__startswith='Event Cancelled:').exists())

    def test_teacher_student_parent_permissions_and_calendar_filters(self):
        now = timezone.now()
        ev_all = Event.objects.create(
            title='Sports Day',
            description='School-wide sports',
            category='SPORTS',
            start_datetime=now + timedelta(days=3),
            end_datetime=now + timedelta(days=3, hours=4),
            audience_type='ALL_SCHOOL',
            status='PUBLISHED',
            created_by=self.principal,
        )
        ev_sec_b = Event.objects.create(
            title='Section B Workshop',
            description='Only B',
            category='WORKSHOP',
            start_datetime=now + timedelta(days=5),
            end_datetime=now + timedelta(days=5, hours=2),
            audience_type='SPECIFIC_CLASS',
            target_section=self.sec_b,
            status='PUBLISHED',
            created_by=self.principal,
        )

        # Student A sees ev_all, NOT ev_sec_b
        self.client.force_authenticate(self.stu_a_user)
        stu_res = self.client.get('/api/events/items/')
        self.assertEqual(stu_res.status_code, 200)
        ids = [e['id'] for e in (stu_res.data.get('results') or stu_res.data)]
        self.assertIn(ev_all.id, ids)
        self.assertNotIn(ev_sec_b.id, ids)
        # Student cannot create events
        self.assertEqual(self.client.post('/api/events/items/', {'title': 'Hack'}, format='json').status_code, 403)

        # Parent sees ev_all (linked to stu_a), NOT ev_sec_b
        self.client.force_authenticate(self.parent_user)
        par_res = self.client.get(f'/api/events/items/?student_id={self.stu_a.id}&category=SPORTS')
        self.assertEqual(par_res.status_code, 200)
        p_ids = [e['id'] for e in (par_res.data.get('results') or par_res.data)]
        self.assertEqual(p_ids, [ev_all.id])

        # Unauthorized teacher cannot create events
        self.client.force_authenticate(self.teacher_user)
        t_unauth = self.client.post('/api/events/items/', {
            'title': 'Class Quiz',
            'description': 'Quiz',
            'category': 'ACADEMIC',
            'start_datetime': (now + timedelta(days=4)).isoformat(),
            'end_datetime': (now + timedelta(days=4, hours=1)).isoformat(),
            'audience_type': 'SPECIFIC_CLASS',
            'target_section': self.sec_a.id,
        }, format='json')
        self.assertEqual(t_unauth.status_code, 403)

        # Grant explicit permission -> Teacher can create class-specific event for assigned section, NOT school-wide
        perm = Permission.objects.get(codename='add_event')
        self.teacher_user.user_permissions.add(perm)
        self.teacher_user = User.objects.get(pk=self.teacher_user.pk)
        self.client.force_authenticate(self.teacher_user)

        t_school = self.client.post('/api/events/items/', {
            'title': 'School Wide Attempt',
            'description': 'No',
            'category': 'OTHER',
            'start_datetime': (now + timedelta(days=4)).isoformat(),
            'end_datetime': (now + timedelta(days=4, hours=1)).isoformat(),
            'audience_type': 'ALL_SCHOOL',
        }, format='json')
        self.assertEqual(t_school.status_code, 400)

        t_ok = self.client.post('/api/events/items/', {
            'title': 'Sec A Math Prep',
            'description': 'Extra class',
            'category': 'ACADEMIC',
            'start_datetime': (now + timedelta(days=4)).isoformat(),
            'end_datetime': (now + timedelta(days=4, hours=1)).isoformat(),
            'audience_type': 'SPECIFIC_CLASS',
            'target_section': self.sec_a.id,
        }, format='json')
        self.assertEqual(t_ok.status_code, 201)
