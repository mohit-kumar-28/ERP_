import re
import secrets
import string
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.db.models import Q
from rest_framework import serializers
from .models import User


def generate_secure_temp_password(length=12):
    """Generates a random temporary password meeting Django's complexity rules."""
    alphabet = string.ascii_letters + string.digits + '!@#$%^&*'
    while True:
        pwd = ''.join(secrets.choice(alphabet) for _ in range(length))
        if (
            any(c.islower() for c in pwd)
            and any(c.isupper() for c in pwd)
            and any(c.isdigit() for c in pwd)
            and any(c in '!@#$%^&*' for c in pwd)
        ):
            return pwd


def generate_unique_username(first_name, last_name, role):
    base = re.sub(r'[^a-z0-9]', '', f"{first_name}.{last_name}".lower().strip('.'))
    if not base:
        base = role.lower()
    candidate = base[:30]
    counter = 1
    while User.objects.filter(username__iexact=candidate).exists():
        suffix = str(counter)
        candidate = f"{base[:30 - len(suffix)]}{suffix}"
        counter += 1
    return candidate


class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    profile_id = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'email',
            'first_name',
            'last_name',
            'full_name',
            'role',
            'phone_number',
            'is_active',
            'must_change_password',
            'date_joined',
            'last_login',
            'profile_id',
        ]
        read_only_fields = ['id', 'role', 'is_active', 'must_change_password', 'date_joined', 'last_login']

    def get_full_name(self, obj):
        return obj.get_full_name() or obj.username

    def get_profile_id(self, obj):
        if obj.role == User.Role.STUDENT and hasattr(obj, 'student_profile'):
            return obj.student_profile.id
        elif obj.role == User.Role.TEACHER and hasattr(obj, 'teacher_profile'):
            return obj.teacher_profile.id
        elif obj.role == User.Role.PARENT and hasattr(obj, 'parent_profile'):
            return obj.parent_profile.id
        return None


class ManagedUserListSerializer(UserSerializer):
    profile_summary = serializers.SerializerMethodField()

    class Meta(UserSerializer.Meta):
        fields = UserSerializer.Meta.fields + ['profile_summary']

    def get_profile_summary(self, obj):
        if obj.role == User.Role.STUDENT and hasattr(obj, 'student_profile'):
            stu = obj.student_profile
            return {
                'type': 'STUDENT',
                'student_id': stu.id,
                'admission_number': stu.admission_number,
                'roll_number': stu.roll_number,
                'phone_number': stu.phone_number or obj.phone_number or '',
                'parent_phone': stu.parent_phone or '',
                'class_section_id': stu.class_section_id,
                'class_name': stu.class_section.academic_class.name if stu.class_section else None,
                'section_name': stu.class_section.name if stu.class_section else None,
                'class_section': str(stu.class_section) if stu.class_section else 'Unassigned',
                'status': stu.status,
            }
        if obj.role == User.Role.TEACHER and hasattr(obj, 'teacher_profile'):
            t = obj.teacher_profile
            assignments = [
                {
                    'id': a.id,
                    'class_id': a.section.academic_class_id,
                    'class_name': a.section.academic_class.name,
                    'section_id': a.section_id,
                    'section_name': a.section.name,
                    'section': str(a.section),
                    'subject_id': a.subject_id,
                    'subject': a.subject.name,
                }
                for a in t.assignments.select_related('section__academic_class', 'subject').all()
            ]
            return {
                'type': 'TEACHER',
                'teacher_id': t.id,
                'employee_id': t.employee_id,
                'phone_number': t.phone_number or obj.phone_number or '',
                'qualification': t.qualification,
                'designation': t.designation,
                'assignments': assignments,
            }
        if obj.role == User.Role.PARENT and hasattr(obj, 'parent_profile'):
            p = obj.parent_profile
            children = [
                {
                    'student_id': sp.student_id,
                    'admission_number': sp.student.admission_number,
                    'full_name': sp.student.user.get_full_name() or sp.student.user.username,
                    'class_section': str(sp.student.class_section) if sp.student.class_section else 'Unassigned',
                    'relationship': sp.relationship,
                }
                for sp in p.parent_students.select_related('student__user', 'student__class_section__academic_class').all()
            ]
            return {
                'type': 'PARENT',
                'parent_id': p.id,
                'phone_number': p.phone_number or obj.phone_number or '',
                'occupation': p.occupation,
                'children': children,
            }
        return {'type': obj.role}


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField(required=True, trim_whitespace=True)
    password = serializers.CharField(required=True, write_only=True, style={'input_type': 'password'})
    portal_role = serializers.CharField(required=False, allow_blank=True)

    def validate(self, attrs):
        identifier = attrs.get('username')
        password = attrs.get('password')
        portal_role = attrs.get('portal_role')

        if not identifier or not password:
            raise serializers.ValidationError("Both username/email and password are required.")

        user_match = User.objects.filter(
            Q(username__iexact=identifier) | Q(email__iexact=identifier)
        ).first()

        if not user_match:
            raise serializers.ValidationError({"detail": "Invalid credentials. Please verify your username or email."})

        authenticated_user = authenticate(username=user_match.username, password=password)
        if not authenticated_user:
            raise serializers.ValidationError({"detail": "Invalid credentials. Please verify your password."})

        if not authenticated_user.is_active:
            raise serializers.ValidationError({"detail": "This institutional account is inactive. Please contact administration."})

        if portal_role:
            portal_role_upper = portal_role.upper()
            if authenticated_user.role != portal_role_upper and not authenticated_user.is_superuser:
                portal_label = dict(User.Role.choices).get(portal_role_upper, portal_role)
                user_role_label = authenticated_user.get_role_display()
                raise serializers.ValidationError({
                    "detail": f"Access denied: You are registered as '{user_role_label}', but this login is reserved for '{portal_label}'. Please select the {user_role_label} portal."
                })

        attrs['user'] = authenticated_user
        return attrs


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(required=False, allow_blank=True, write_only=True)
    new_password = serializers.CharField(required=True, write_only=True)
    confirm_password = serializers.CharField(required=True, write_only=True)

    def validate_old_password(self, value):
        user = self.context['request'].user
        if user.must_change_password:
            return value
        if not value:
            raise serializers.ValidationError("Current password is required.")
        if not user.check_password(value):
            raise serializers.ValidationError("Current password does not match.")
        return value

    def validate(self, attrs):
        user = self.context['request'].user
        old_pwd = attrs.get('old_password', '')
        if not user.must_change_password:
            if not old_pwd:
                raise serializers.ValidationError({"old_password": "Current password is required."})
            if not user.check_password(old_pwd):
                raise serializers.ValidationError({"old_password": "Current password does not match."})

        if attrs['new_password'] != attrs['confirm_password']:
            raise serializers.ValidationError({"confirm_password": "New passwords do not match."})

        validate_password(attrs['new_password'], user=user)

        if old_pwd and old_pwd == attrs['new_password']:
            raise serializers.ValidationError({"new_password": "New password cannot be identical to current password."})
        if user.check_password(attrs['new_password']):
            raise serializers.ValidationError({"new_password": "New password cannot be identical to current password."})

        return attrs


class LinkedChildSerializer(serializers.Serializer):
    id = serializers.IntegerField(source='student.id')
    admission_number = serializers.CharField(source='student.admission_number')
    roll_number = serializers.CharField(source='student.roll_number')
    full_name = serializers.SerializerMethodField()
    class_section = serializers.SerializerMethodField()
    relationship = serializers.CharField()
    is_primary_contact = serializers.BooleanField()

    def get_full_name(self, obj):
        return obj.student.user.get_full_name() or obj.student.user.username

    def get_class_section(self, obj):
        return str(obj.student.class_section) if obj.student.class_section else "Unassigned"
