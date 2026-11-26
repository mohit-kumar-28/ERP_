from django.db import transaction
from django.contrib.auth import get_user_model
from rest_framework import serializers
from .models import Student
from academics.models import Section, AcademicYear
from parents.models import Parent, StudentParent

User = get_user_model()


class SafeDateField(serializers.DateField):
    def to_representation(self, value):
        if hasattr(value, 'date') and callable(getattr(value, 'date')):
            value = value.date()
        return super().to_representation(value)


class StudentParentNestedSerializer(serializers.ModelSerializer):
    parent_id = serializers.IntegerField(source='parent.id', read_only=True)
    parent_name = serializers.SerializerMethodField()
    phone_number = serializers.CharField(source='parent.phone_number', read_only=True)
    email = serializers.CharField(source='parent.user.email', read_only=True)
    occupation = serializers.CharField(source='parent.occupation', read_only=True)

    class Meta:
        model = StudentParent
        fields = [
            'id',
            'parent_id',
            'parent_name',
            'phone_number',
            'email',
            'occupation',
            'relationship',
            'is_primary_contact',
        ]

    def get_parent_name(self, obj):
        return obj.parent.user.get_full_name() or obj.parent.user.username


class StudentSerializer(serializers.ModelSerializer):
    first_name = serializers.CharField(source='user.first_name', required=True)
    last_name = serializers.CharField(source='user.last_name', required=True)
    email = serializers.EmailField(source='user.email', required=False, allow_blank=True)
    username = serializers.CharField(source='user.username', required=False)
    phone_number = serializers.CharField(source='user.phone_number', required=False, allow_blank=True)
    is_active = serializers.BooleanField(source='user.is_active', required=False, default=True)
    password = serializers.CharField(write_only=True, required=False, default='SchoolERP@123')
    admission_date = SafeDateField(required=False)

    full_name = serializers.SerializerMethodField()
    class_name = serializers.SerializerMethodField()
    section_name = serializers.SerializerMethodField()
    class_section_name = serializers.SerializerMethodField()
    academic_year_name = serializers.SerializerMethodField()
    parents = StudentParentNestedSerializer(source='student_parents', many=True, read_only=True)

    # Optional fields to link/create parent during student admission
    parent_name = serializers.CharField(write_only=True, required=False, allow_blank=True)
    parent_phone = serializers.CharField(write_only=True, required=False, allow_blank=True)
    parent_relationship = serializers.ChoiceField(
        choices=StudentParent.Relationship.choices,
        write_only=True,
        required=False,
        default=StudentParent.Relationship.FATHER
    )

    class Meta:
        model = Student
        fields = [
            'id',
            'user',
            'admission_number',
            'roll_number',
            'first_name',
            'last_name',
            'full_name',
            'email',
            'username',
            'phone_number',
            'date_of_birth',
            'gender',
            'address',
            'admission_date',
            'class_section',
            'class_name',
            'section_name',
            'class_section_name',
            'academic_year',
            'academic_year_name',
            'status',
            'is_active',
            'password',
            'parents',
            'parent_name',
            'parent_phone',
            'parent_relationship',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'user', 'created_at', 'updated_at']

    def get_full_name(self, obj):
        return obj.user.get_full_name() or obj.user.username

    def get_class_name(self, obj):
        if obj.class_section and obj.class_section.academic_class:
            return obj.class_section.academic_class.name
        return None

    def get_section_name(self, obj):
        if obj.class_section:
            return obj.class_section.name
        return None

    def get_class_section_name(self, obj):
        if obj.class_section:
            return str(obj.class_section)
        return "Not Assigned"

    def get_academic_year_name(self, obj):
        if obj.academic_year:
            return obj.academic_year.name
        return None

    def validate_admission_number(self, value):
        adm_no = value.strip().upper()
        qs = Student.objects.filter(admission_number__iexact=adm_no)
        if self.instance:
            qs = qs.exclude(id=self.instance.id)
        if qs.exists():
            raise serializers.ValidationError("A student with this admission number already exists.")
        return adm_no

    @transaction.atomic
    def create(self, validated_data):
        user_data = validated_data.pop('user', {})
        admission_number = validated_data.get('admission_number').strip().upper()

        parent_name = validated_data.pop('parent_name', '').strip()
        parent_phone = validated_data.pop('parent_phone', '').strip()
        parent_rel = validated_data.pop('parent_relationship', StudentParent.Relationship.FATHER)

        username = user_data.get('username') or admission_number.lower()
        email = user_data.get('email') or f"{admission_number.lower()}@student.school.edu"
        raw_password = validated_data.pop('password', 'SchoolERP@123')
        first_name = user_data.get('first_name', '')
        last_name = user_data.get('last_name', '')
        phone_number = user_data.get('phone_number', '')
        is_active = user_data.get('is_active', True)

        if User.objects.filter(username__iexact=username).exists():
            raise serializers.ValidationError({"username": f"User account '{username}' already exists."})

        user = User.objects.create_user(
            username=username,
            email=email,
            password=raw_password,
            first_name=first_name,
            last_name=last_name,
            role=User.Role.STUDENT,
            phone_number=phone_number,
            is_active=is_active
        )

        student = Student.objects.create(user=user, **validated_data)

        # Create or link parent record if provided
        if parent_name:
            p_parts = parent_name.split(' ', 1)
            p_first = p_parts[0]
            p_last = p_parts[1] if len(p_parts) > 1 else ''
            p_username = f"parent_{admission_number.lower()}"
            p_email = f"parent_{admission_number.lower()}@school.edu"

            # Check if parent user already exists
            p_user = User.objects.filter(username=p_username).first()
            if not p_user:
                p_user = User.objects.create_user(
                    username=p_username,
                    email=p_email,
                    password='SchoolERP@123',
                    first_name=p_first,
                    last_name=p_last,
                    role=User.Role.PARENT,
                    phone_number=parent_phone or '',
                )
            parent_profile, _ = Parent.objects.get_or_create(
                user=p_user,
                defaults={'phone_number': parent_phone or ''}
            )
            StudentParent.objects.get_or_create(
                student=student,
                parent=parent_profile,
                defaults={
                    'relationship': parent_rel,
                    'is_primary_contact': True
                }
            )

        return student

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
            if 'phone_number' in user_data:
                user.phone_number = user_data['phone_number']
            if 'is_active' in user_data:
                user.is_active = user_data['is_active']
            user.save()

        if 'password' in validated_data and validated_data['password']:
            instance.user.set_password(validated_data.pop('password'))
            instance.user.save()

        # Clean optional write-only parent fields if present
        validated_data.pop('parent_name', None)
        validated_data.pop('parent_phone', None)
        validated_data.pop('parent_relationship', None)

        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.save()
        return instance
