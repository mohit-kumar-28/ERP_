import getpass
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.core.validators import validate_email
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from accounts.models import User
from reports.models import AuditLog


class Command(BaseCommand):
    help = 'Interactively creates the school\'s initial Principal account without hardcoded credentials.'

    def handle(self, *args, **options):
        if User.objects.filter(role=User.Role.PRINCIPAL).exists():
            self.stdout.write(
                self.style.WARNING(
                    'A Principal account already exists. No duplicate Principal was created.\n'
                    'To proceed: log in with the existing Principal account, or use Django Admin / '
                    '`python manage.py changepassword <username>` for authorized account recovery.'
                )
            )
            return

        self.stdout.write(self.style.MIGRATE_HEADING('=== School ERP: Initial Principal Account Setup ==='))

        full_name = input('Principal Full Name: ').strip()
        if not full_name:
            raise CommandError('Full name is required.')
        parts = full_name.split(None, 1)
        first_name = parts[0]
        last_name = parts[1] if len(parts) > 1 else ''

        email = input('Principal Email: ').strip()
        if not email:
            raise CommandError('Email is required.')
        try:
            validate_email(email)
        except ValidationError as exc:
            raise CommandError(f'Invalid email address: {exc.message}')
        if User.objects.filter(email__iexact=email).exists():
            raise CommandError('A user with this email already exists.')

        username = input('Principal Username: ').strip()
        if not username:
            raise CommandError('Username is required.')
        if User.objects.filter(username__iexact=username).exists():
            raise CommandError('A user with this username already exists.')

        temp_user = User(
            username=username,
            email=email,
            first_name=first_name,
            last_name=last_name,
            role=User.Role.PRINCIPAL,
        )

        while True:
            password = getpass.getpass('Password: ')
            confirm = getpass.getpass('Confirm Password: ')
            if password != confirm:
                self.stderr.write(self.style.ERROR('Passwords do not match. Please try again.'))
                continue
            try:
                validate_password(password, user=temp_user)
                break
            except ValidationError as exc:
                for msg in exc.messages:
                    self.stderr.write(self.style.ERROR(f'Password error: {msg}'))

        with transaction.atomic():
            principal = User.objects.create_user(
                username=username,
                email=email,
                password=password,
                first_name=first_name,
                last_name=last_name,
                role=User.Role.PRINCIPAL,
                is_active=True,
                is_staff=True,
                must_change_password=False,
            )
            AuditLog.objects.create(
                actor=principal,
                action='INITIAL_PRINCIPAL_CREATED',
                model_name='User',
                object_id=str(principal.id),
                description=f"Initial Principal account '{principal.username}' created via management command."
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"Initial Principal account '{principal.username}' created successfully. You may now log in."
            )
        )
