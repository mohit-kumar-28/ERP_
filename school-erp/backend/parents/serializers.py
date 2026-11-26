from django.db import transaction
from django.contrib.auth import get_user_model
from rest_framework import serializers
from .models import Parent, StudentParent
from students.models import Student

User = get_user_model()


class LinkedChildSerializer(serializers.ModelSerializer):
    student_id = serializers.IntegerField(source='student.id', read_only=True)
    admission_number = serializers.CharField(source='student.admission_number', read_only=True)
    student_name = serializers.SerializerMethodField()
    class_section = serializers.SerializerMethodField()

    class Meta:
        model = StudentParent
        fields = [
            'id',
            'student_id',
            'admission_number',
            'student_name',
            'class_section',
            'relationship',
            'is_primary_contact',
        ]

    def get_student_name(self, obj):
        return obj.student.user.get_full_name() or obj.student.user.username

    def get_class_section(self, obj):
        return str(obj.student.class_section) if obj.student.class_section else "N/A"


class ParentSerializer(serializers.ModelSerializer):
    first_name = serializers.CharField(source='user.first_name', required=True)
    last_name = serializers.CharField(source='user.last_name', required=True)
    email = serializers.EmailField(source='user.email', required=False, allow_blank=True)
    username = serializers.CharField(source='user.username', required=False)
    is_active = serializers.BooleanField(source='user.is_active', required=False, default=True)
    full_name = serializers.SerializerMethodField()
    children = LinkedChildSerializer(source='parent_students', many=True, read_only=True)

    class Meta:
        model = Parent
        fields = [
            'id',
            'user',
            'first_name',
            'last_name',
            'full_name',
            'email',
            'username',
            'phone_number',
            'address',
            'occupation',
            'is_active',
            'children',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'user', 'created_at', 'updated_at']

    def get_full_name(self, obj):
        return obj.user.get_full_name() or obj.user.username

    @transaction.atomic
    def create(self, validated_data):
        user_data = validated_data.pop('user', {})
        phone_number = validated_data.get('phone_number', '')

        # Generate unique username
        base_username = user_data.get('username') or f"parent_{phone_number[-4:] if len(phone_number) >= 4 else 'user'}"
        username = base_username
        counter = 1
        while User.objects.filter(username__iexact=username).exists():
            username = f"{base_username}_{counter}"
            counter += 1

        email = user_data.get('email') or f"{username}@school.edu"
        user = User.objects.create_user(
            username=username,
            email=email,
            password='SchoolERP@123',
            first_name=user_data.get('first_name', ''),
            last_name=user_data.get('last_name', ''),
            role=User.Role.PARENT,
            phone_number=phone_number,
            is_active=user_data.get('is_active', True)
        )

        parent = Parent.objects.create(user=user, **validated_data)
        return parent


class StudentParentSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    parent_name = serializers.SerializerMethodField()
    admission_number = serializers.CharField(source='student.admission_number', read_only=True)

    class Meta:
        model = StudentParent
        fields = [
            'id',
            'student',
            'parent',
            'student_name',
            'parent_name',
            'admission_number',
            'relationship',
            'is_primary_contact',
        ]

    def get_student_name(self, obj):
        return obj.student.user.get_full_name() or obj.student.user.username

    def get_parent_name(self, obj):
        return obj.parent.user.get_full_name() or obj.parent.user.username
