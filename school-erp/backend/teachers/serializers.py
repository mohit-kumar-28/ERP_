from django.db import transaction
from django.contrib.auth import get_user_model
from rest_framework import serializers
from .models import Teacher

User = get_user_model()


class TeacherSerializer(serializers.ModelSerializer):
    first_name = serializers.CharField(source='user.first_name', required=True)
    last_name = serializers.CharField(source='user.last_name', required=True)
    email = serializers.EmailField(source='user.email', required=False, allow_blank=True)
    username = serializers.CharField(source='user.username', required=False)
    is_active = serializers.BooleanField(source='user.is_active', required=False, default=True)
    password = serializers.CharField(write_only=True, required=False, default='SchoolERP@123')
    full_name = serializers.SerializerMethodField()
    assigned_classes = serializers.SerializerMethodField()
    assigned_subjects = serializers.SerializerMethodField()

    class Meta:
        model = Teacher
        fields = [
            'id',
            'user',
            'employee_id',
            'first_name',
            'last_name',
            'full_name',
            'email',
            'username',
            'phone_number',
            'qualification',
            'designation',
            'joining_date',
            'address',
            'is_active',
            'password',
            'assigned_classes',
            'assigned_subjects',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'user', 'created_at', 'updated_at']

    def get_full_name(self, obj):
        return obj.user.get_full_name() or obj.user.username

    def get_assigned_classes(self, obj):
        return list(
            obj.assignments.values_list('section__academic_class__name', flat=True).distinct()
        )

    def get_assigned_subjects(self, obj):
        return list(
            obj.assignments.values_list('subject__name', flat=True).distinct()
        )

    def validate_employee_id(self, value):
        emp_id = value.strip().upper()
        qs = Teacher.objects.filter(employee_id__iexact=emp_id)
        if self.instance:
            qs = qs.exclude(id=self.instance.id)
        if qs.exists():
            raise serializers.ValidationError("A teacher with this Employee ID already exists.")
        return emp_id

    @transaction.atomic
    def create(self, validated_data):
        user_data = validated_data.pop('user', {})
        employee_id = validated_data.get('employee_id').strip().upper()

        # Defaults for user
        username = user_data.get('username') or employee_id.lower()
        email = user_data.get('email') or f"{employee_id.lower()}@school.edu"
        raw_password = validated_data.pop('password', 'SchoolERP@123')
        first_name = user_data.get('first_name', '')
        last_name = user_data.get('last_name', '')
        is_active = user_data.get('is_active', True)

        # Check existing user
        if User.objects.filter(username__iexact=username).exists():
            raise serializers.ValidationError({"username": f"User account '{username}' already exists."})

        user = User.objects.create_user(
            username=username,
            email=email,
            password=raw_password,
            first_name=first_name,
            last_name=last_name,
            role=User.Role.TEACHER,
            phone_number=validated_data.get('phone_number', ''),
            is_active=is_active
        )

        teacher = Teacher.objects.create(user=user, **validated_data)
        return teacher

    @transaction.atomic
    def update(self, instance, validated_data):
        user_data = validated_data.pop('user', None)

        if user_data:
            user = instance.user
            if 'first_name' in user_data:
                user.first_name = user_data['first_name']
            if 'last_name' in user_data:
                user.last_name = user_data['last_name']
            if 'email' in user_data and user_data['email']:
                user.email = user_data['email']
            if 'is_active' in user_data:
                user.is_active = user_data['is_active']
            user.save()

        if 'password' in validated_data and validated_data['password']:
            instance.user.set_password(validated_data.pop('password'))
            instance.user.save()

        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.save()
        return instance
