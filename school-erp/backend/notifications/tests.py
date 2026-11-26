from rest_framework import status
from rest_framework.test import APITestCase
from accounts.models import User
from notifications.models import Notification
from notifications.utils import create_user_notification


class NotificationCenterTests(APITestCase):
    def setUp(self):
        self.user1 = User.objects.create_user(
            username='u1_notif',
            email='u1@school.edu',
            password='TestPassword123!',
            role=User.Role.STUDENT
        )
        self.user2 = User.objects.create_user(
            username='u2_notif',
            email='u2@school.edu',
            password='TestPassword123!',
            role=User.Role.STUDENT
        )

    def test_notification_deduplication_and_isolation(self):
        # Create notification twice with same title/type on same day -> deduplicated
        n1 = create_user_notification(
            user=self.user1,
            title='Fee Reminder',
            message='Due soon',
            notification_type=Notification.NotificationType.FEES
        )
        n2 = create_user_notification(
            user=self.user1,
            title='Fee Reminder',
            message='Due soon',
            notification_type=Notification.NotificationType.FEES
        )
        self.assertIsNotNone(n1)
        self.assertIsNone(n2)

        create_user_notification(
            user=self.user2,
            title='User 2 Private',
            message='Secret',
            notification_type=Notification.NotificationType.SYSTEM
        )

        # User 1 only sees their own 1 notification
        self.client.force_authenticate(user=self.user1)
        res = self.client.get('/api/notifications/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        results = res.data.get('results', res.data)
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]['title'], 'Fee Reminder')

        # User 1 cannot mark User 2's notification as read
        u2_notif = Notification.objects.get(user=self.user2)
        forbidden = self.client.patch(f'/api/notifications/{u2_notif.id}/read/')
        self.assertEqual(forbidden.status_code, status.HTTP_404_NOT_FOUND)

    def test_unread_count_and_mark_read(self):
        n1 = Notification.objects.create(user=self.user1, title='Alert 1', message='Msg 1')
        n2 = Notification.objects.create(user=self.user1, title='Alert 2', message='Msg 2')

        self.client.force_authenticate(user=self.user1)
        count_res = self.client.get('/api/notifications/unread-count/')
        self.assertEqual(count_res.data['unread_count'], 2)

        # Mark 1 as read
        read_res = self.client.patch(f'/api/notifications/{n1.id}/read/')
        self.assertEqual(read_res.status_code, status.HTTP_200_OK)
        self.assertTrue(read_res.data['is_read'])
        self.assertIsNotNone(read_res.data['read_at'])

        count_res2 = self.client.get('/api/notifications/unread-count/')
        self.assertEqual(count_res2.data['unread_count'], 1)

        # Mark all as read
        all_res = self.client.post('/api/notifications/mark-all-read/')
        self.assertEqual(all_res.status_code, status.HTTP_200_OK)
        self.assertEqual(all_res.data['updated_count'], 1)

        count_res3 = self.client.get('/api/notifications/unread-count/')
        self.assertEqual(count_res3.data['unread_count'], 0)
