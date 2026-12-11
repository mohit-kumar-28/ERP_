from datetime import date
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken

from academics.models import AcademicYear, Class, Section, Subject, TeacherAssignment
from parents.models import Parent, StudentParent
from reports.models import AuditLog
from students.models import Student
from teachers.models import Teacher

from .models import User
from .permissions import IsParent, IsPrincipal
from .serializers import (
    ChangePasswordSerializer,
    LinkedChildSerializer,
    LoginSerializer,
    ManagedUserListSerializer,
    UserSerializer,
    generate_secure_temp_password,
    generate_unique_username,
)
from .validators import (
    STANDARD_CLASSES,
    STANDARD_SECTIONS,
    STANDARD_SUBJECTS,
    get_or_create_active_academic_year,
    normalize_phone_number,
    resolve_class_section,
    resolve_subject,
    validate_indian_phone,
)


def _revoke_user_refresh_tokens(user):
    """Blacklists all outstanding refresh tokens for the specified user."""
    for token in OutstandingToken.objects.filter(user=user):
        BlacklistedToken.objects.get_or_create(token=token)


class LoginView(APIView):
    """
    Unified authentication endpoint accepting username or email.
    Returns access, refresh tokens, and sanitized user profile metadata.
    """
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        serializer = LoginSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data['user']

        refresh = RefreshToken.for_user(user)
        user_data = UserSerializer(user).data

        return Response({
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'user': user_data,
        }, status=status.HTTP_200_OK)


class LogoutView(APIView):
    """
    Invalidates the refresh token and terminates the session.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        refresh_token = request.data.get('refresh')
        if not refresh_token:
            return Response(
                {'detail': 'Refresh token is required to log out.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            token = RefreshToken(refresh_token)
            token.blacklist()
            return Response(
                {'detail': 'Successfully logged out.'},
                status=status.HTTP_200_OK
            )
        except Exception:
            return Response(
                {'detail': 'Invalid or expired token.'},
                status=status.HTTP_400_BAD_REQUEST
            )


class UserProfileView(APIView):
    """
    Retrieves the currently authenticated user's profile and permissions.
    If the user is a Parent, also embeds their linked children records.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        user = request.user
        data = UserSerializer(user).data

        if user.role == User.Role.PARENT and hasattr(user, 'parent_profile'):
            linked_records = user.parent_profile.parent_students.select_related(
                'student__user', 'student__class_section'
            ).all()
            data['linked_children'] = LinkedChildSerializer(linked_records, many=True).data

        return Response(data, status=status.HTTP_200_OK)


class ChangePasswordView(APIView):
    """
    Enables authenticated users to update their credentials securely.
    Revokes all previous refresh tokens and issues a fresh JWT pair.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)

        user = request.user
        new_password = serializer.validated_data['new_password']

        with transaction.atomic():
            _revoke_user_refresh_tokens(user)
            user.set_password(new_password)
            user.must_change_password = False
            user.save(update_fields=['password', 'must_change_password'])

            AuditLog.objects.create(
                actor=user,
                action='USER_PASSWORD_CHANGED',
                model_name='User',
                object_id=str(user.id),
                description=f"User '{user.username}' changed their password."
            )

        refresh = RefreshToken.for_user(user)
        return Response(
            {
                'detail': 'Password changed successfully.',
                'access': str(refresh.access_token),
                'refresh': str(refresh),
                'user': UserSerializer(user).data,
            },
            status=status.HTTP_200_OK
        )


class ParentChildrenView(APIView):
    """
    Returns only the children linked to the authenticated parent's account.
    """
    permission_classes = [IsAuthenticated, IsParent]

    def get(self, request, *args, **kwargs):
        parent_profile = request.user.parent_profile
        linked_records = parent_profile.parent_students.select_related(
            'student__user', 'student__class_section'
        ).all()
        serializer = LinkedChildSerializer(linked_records, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class UserPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100


class PrincipalUserManagementViewSet(viewsets.ModelViewSet):
    """
    Principal-only User Account & Onboarding Management ViewSet.
    Supports creating Teachers, Students, Parents atomically with one-time
    temporary password generation, editing details, class/subject assignments,
    parent-child linking, account activation/deactivation, and password resets.
    """
    serializer_class = ManagedUserListSerializer
    permission_classes = [IsPrincipal]
    pagination_class = UserPagination
    http_method_names = ['get', 'post', 'patch', 'head', 'options']

    def get_queryset(self):
        qs = User.objects.select_related(
            'student_profile__class_section__academic_class',
            'teacher_profile',
            'parent_profile',
        ).prefetch_related(
            'teacher_profile__assignments__section__academic_class',
            'teacher_profile__assignments__subject',
            'parent_profile__parent_students__student__user',
            'parent_profile__parent_students__student__class_section__academic_class',
        ).all()

        params = self.request.query_params
        role = params.get('role')
        if role:
            qs = qs.filter(role=role.upper())

        is_active = params.get('is_active')
        if is_active in ('true', 'false'):
            qs = qs.filter(is_active=(is_active == 'true'))

        class_id = params.get('class_id')
        if class_id:
            qs = qs.filter(
                Q(student_profile__class_section__academic_class_id=class_id) |
                Q(teacher_profile__assignments__section__academic_class_id=class_id)
            ).distinct()

        section_id = params.get('section_id')
        if section_id:
            qs = qs.filter(
                Q(student_profile__class_section_id=section_id) |
                Q(teacher_profile__assignments__section_id=section_id)
            ).distinct()

        search = params.get('search')
        if search:
            s = search.strip()
            qs = qs.filter(
                Q(username__icontains=s) |
                Q(email__icontains=s) |
                Q(first_name__icontains=s) |
                Q(last_name__icontains=s) |
                Q(student_profile__admission_number__icontains=s) |
                Q(teacher_profile__employee_id__icontains=s)
            ).distinct()

        return qs.order_by('-date_joined')

    def create(self, request, *args, **kwargs):
        data = request.data
        role = (data.get('role') or '').upper().strip()
        if role not in (User.Role.TEACHER, User.Role.STUDENT, User.Role.PARENT):
            return Response(
                {'role': 'Principal can only create TEACHER, STUDENT, or PARENT accounts here.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        first_name = (data.get('first_name') or '').strip()
        last_name = (data.get('last_name') or '').strip()
        email = (data.get('email') or '').strip()
        raw_phone = (data.get('phone_number') or '').strip()
        username = (data.get('username') or '').strip()

        if not first_name:
            return Response({'first_name': 'First name is required.'}, status=status.HTTP_400_BAD_REQUEST)

        # Mandatory phone validation for Teacher, Student, Parent
        phone_label = f"{role.title()} phone number"
        try:
            phone_number = validate_indian_phone(raw_phone, field_label=phone_label)
        except DjangoValidationError as exc:
            return Response({'phone_number': exc.message}, status=status.HTTP_400_BAD_REQUEST)

        # Role-specific pre-validations before user creation
        parent_phone_normalized = ''
        if role == User.Role.STUDENT:
            raw_parent_phone = (data.get('parent_phone') or '').strip()
            try:
                parent_phone_normalized = validate_indian_phone(raw_parent_phone, field_label='Parent phone number')
            except DjangoValidationError as exc:
                return Response({'parent_phone': exc.message}, status=status.HTTP_400_BAD_REQUEST)

            if not data.get('class_section_id') and not (data.get('class_name') or '').strip():
                return Response({'class_name': 'Class selection is required for student accounts.'}, status=status.HTTP_400_BAD_REQUEST)

        if role == User.Role.PARENT:
            if Parent.objects.filter(phone_number=phone_number).exists() or User.objects.filter(role=User.Role.PARENT, phone_number=phone_number).exists():
                return Response(
                    {'phone_number': 'A parent account with this phone number already exists.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            student_ids = data.get('student_ids') or []
            if not isinstance(student_ids, list) or len(student_ids) == 0:
                return Response(
                    {'student_ids': 'Please select at least one student to link with this parent account.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

        if email and User.objects.filter(email__iexact=email).exists():
            return Response({'email': 'A user with this email address already exists.'}, status=status.HTTP_400_BAD_REQUEST)

        if username:
            if User.objects.filter(username__iexact=username).exists():
                return Response({'username': 'A user with this username already exists.'}, status=status.HTTP_400_BAD_REQUEST)
        else:
            username = generate_unique_username(first_name, last_name, role)

        generate_temp = bool(data.get('generate_temp_password', False))
        raw_password = data.get('initial_password') or ''

        if generate_temp or not raw_password:
            temp_password = generate_secure_temp_password()
            password_to_set = temp_password
            was_generated = True
        else:
            temp_user = User(username=username, email=email, first_name=first_name, last_name=last_name, role=role)
            try:
                validate_password(raw_password, user=temp_user)
            except DjangoValidationError as exc:
                return Response({'initial_password': list(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)
            password_to_set = raw_password
            temp_password = raw_password
            was_generated = False

        try:
            with transaction.atomic():
                new_user = User.objects.create_user(
                    username=username,
                    email=email,
                    password=password_to_set,
                    first_name=first_name,
                    last_name=last_name,
                    phone_number=phone_number,
                    role=role,
                    is_active=True,
                    must_change_password=True,
                )

                active_ay = get_or_create_active_academic_year()

                if role == User.Role.TEACHER:
                    emp_id = (data.get('employee_id') or '').strip()
                    if not emp_id:
                        emp_id = f"EMP-{new_user.id:04d}"
                    if Teacher.objects.filter(employee_id__iexact=emp_id).exists():
                        raise ValueError(f"Employee ID '{emp_id}' already exists.")
                    teacher = Teacher.objects.create(
                        user=new_user,
                        employee_id=emp_id,
                        qualification=(data.get('qualification') or 'B.Ed').strip(),
                        designation=(data.get('designation') or 'Teacher').strip(),
                        joining_date=data.get('joining_date') or timezone.localdate(),
                        phone_number=phone_number,
                        address=(data.get('address') or '').strip(),
                    )
                    # Multi-class independent per-class subject assignments
                    class_subject_assignments = data.get('class_subject_assignments') or []
                    for item in class_subject_assignments:
                        sec = resolve_class_section(
                            class_section_id=item.get('section_id'),
                            class_name=item.get('class_name'),
                            section_name=item.get('section_name') or 'A',
                            academic_year=active_ay,
                        )
                        if not sec:
                            raise ValueError('Invalid class or section in teacher assignments.')
                        subj_list = item.get('subjects') or []
                        for subj_entry in subj_list:
                            subj_obj = (
                                resolve_subject(subject_id=subj_entry)
                                if isinstance(subj_entry, int) or (isinstance(subj_entry, str) and subj_entry.isdigit())
                                else resolve_subject(subject_name=str(subj_entry))
                            )
                            if subj_obj:
                                TeacherAssignment.objects.get_or_create(
                                    teacher=teacher,
                                    section=sec,
                                    subject=subj_obj,
                                    academic_year=active_ay,
                                )

                    # Backward-compatible single section_id + subject_id
                    section_id = data.get('section_id')
                    subject_id = data.get('subject_id')
                    if section_id and subject_id:
                        TeacherAssignment.objects.get_or_create(
                            teacher=teacher,
                            section_id=section_id,
                            subject_id=subject_id,
                            academic_year=active_ay,
                        )

                elif role == User.Role.STUDENT:
                    adm_no = (data.get('admission_number') or '').strip()
                    if not adm_no:
                        adm_no = f"ADM-{timezone.localdate().year}-{new_user.id:04d}"
                    if Student.objects.filter(admission_number__iexact=adm_no).exists():
                        raise ValueError(f"Admission number '{adm_no}' already exists.")
                    dob = data.get('date_of_birth') or date(2012, 1, 1)
                    gender = (data.get('gender') or Student.Gender.OTHER).upper()
                    sec_obj = resolve_class_section(
                        class_section_id=data.get('class_section_id'),
                        class_name=data.get('class_name'),
                        section_name=data.get('section_name') or 'A',
                        academic_year=active_ay,
                    )
                    if not sec_obj:
                        raise ValueError('Valid class and section are required for student creation.')
                    Student.objects.create(
                        user=new_user,
                        admission_number=adm_no,
                        roll_number=(data.get('roll_number') or '').strip() or None,
                        date_of_birth=dob,
                        gender=gender,
                        phone_number=phone_number,
                        parent_phone=parent_phone_normalized,
                        address=(data.get('address') or '').strip(),
                        class_section=sec_obj,
                        academic_year_id=data.get('academic_year_id') or active_ay.id,
                        status=Student.Status.ACTIVE,
                    )

                elif role == User.Role.PARENT:
                    parent = Parent.objects.create(
                        user=new_user,
                        phone_number=phone_number,
                        address=(data.get('address') or '').strip(),
                        occupation=(data.get('occupation') or '').strip(),
                    )
                    student_ids = data.get('student_ids') or []
                    relationship = (data.get('relationship') or StudentParent.Relationship.FATHER).upper()
                    for idx, sid in enumerate(student_ids):
                        stu = Student.objects.filter(id=sid).first()
                        if not stu:
                            raise ValueError(f"Linked student ID {sid} does not exist.")
                        stu_parent_phone = normalize_phone_number(stu.parent_phone)
                        if not stu_parent_phone or stu_parent_phone != phone_number:
                            raise ValueError(
                                f"Parent phone number ({phone_number}) does not match the parent phone number stored for student {stu.admission_number}."
                            )
                        StudentParent.objects.get_or_create(
                            student=stu,
                            parent=parent,
                            defaults={'relationship': relationship, 'is_primary_contact': idx == 0}
                        )

                AuditLog.objects.create(
                    actor=request.user,
                    action='USER_CREATED',
                    model_name='User',
                    object_id=str(new_user.id),
                    description=f"Created {role} account '{new_user.username}' (must_change_password=True)."
                )
        except ValueError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as exc:
            return Response({'detail': f'Account creation failed: {str(exc)}'}, status=status.HTTP_400_BAD_REQUEST)

        payload = ManagedUserListSerializer(new_user).data
        payload['temporary_password'] = temp_password
        payload['password_generated'] = was_generated
        return Response(payload, status=status.HTTP_201_CREATED)

    def partial_update(self, request, *args, **kwargs):
        target = self.get_object()
        if target.role == User.Role.PRINCIPAL and target.id != request.user.id and not request.user.is_superuser:
            return Response(
                {'detail': 'You cannot modify another Principal account.'},
                status=status.HTTP_403_FORBIDDEN
            )

        data = request.data
        email = data.get('email')
        if email is not None:
            email = email.strip()
            if email and User.objects.filter(email__iexact=email).exclude(id=target.id).exists():
                return Response({'email': 'Email is already in use by another account.'}, status=status.HTTP_400_BAD_REQUEST)
            target.email = email

        if 'first_name' in data:
            target.first_name = (data['first_name'] or '').strip()
        if 'last_name' in data:
            target.last_name = (data['last_name'] or '').strip()
        if 'phone_number' in data:
            target.phone_number = (data['phone_number'] or '').strip()

        with transaction.atomic():
            target.save()
            if target.role == User.Role.STUDENT and hasattr(target, 'student_profile'):
                stu = target.student_profile
                if 'class_section_id' in data:
                    stu.class_section_id = data['class_section_id'] or None
                if 'roll_number' in data:
                    stu.roll_number = (data['roll_number'] or '').strip() or None
                stu.save()
            elif target.role == User.Role.TEACHER and hasattr(target, 'teacher_profile'):
                t = target.teacher_profile
                if 'qualification' in data:
                    t.qualification = (data['qualification'] or '').strip()
                if 'designation' in data:
                    t.designation = (data['designation'] or '').strip()
                if 'phone_number' in data:
                    t.phone_number = (data['phone_number'] or '').strip()
                t.save()
            elif target.role == User.Role.PARENT and hasattr(target, 'parent_profile'):
                p = target.parent_profile
                if 'occupation' in data:
                    p.occupation = (data['occupation'] or '').strip()
                if 'phone_number' in data:
                    p.phone_number = (data['phone_number'] or '').strip()
                p.save()

            AuditLog.objects.create(
                actor=request.user,
                action='USER_UPDATED',
                model_name='User',
                object_id=str(target.id),
                description=f"Updated account details for '{target.username}'."
            )

        return Response(ManagedUserListSerializer(target).data)

    @action(detail=True, methods=['post'], url_path='toggle-active')
    def toggle_active(self, request, pk=None):
        target = self.get_object()
        if target.id == request.user.id:
            return Response({'detail': 'You cannot deactivate your own active Principal account.'}, status=status.HTTP_400_BAD_REQUEST)
        if target.role == User.Role.PRINCIPAL and not request.user.is_superuser:
            return Response({'detail': 'You cannot deactivate another Principal account.'}, status=status.HTTP_403_FORBIDDEN)

        with transaction.atomic():
            target.is_active = not target.is_active
            target.save(update_fields=['is_active'])
            if not target.is_active:
                _revoke_user_refresh_tokens(target)

            AuditLog.objects.create(
                actor=request.user,
                action='USER_ACTIVATED' if target.is_active else 'USER_DEACTIVATED',
                model_name='User',
                object_id=str(target.id),
                description=f"{'Activated' if target.is_active else 'Deactivated'} user '{target.username}'."
            )

        return Response(ManagedUserListSerializer(target).data)

    @action(detail=True, methods=['post'], url_path='reset-password')
    def reset_password(self, request, pk=None):
        target = self.get_object()
        if target.role == User.Role.PRINCIPAL and target.id != request.user.id and not request.user.is_superuser:
            return Response({'detail': 'You cannot reset another Principal account password.'}, status=status.HTTP_403_FORBIDDEN)

        generate_temp = bool(request.data.get('generate_temp_password', True))
        raw_password = request.data.get('new_password') or ''

        if generate_temp or not raw_password:
            temp_password = generate_secure_temp_password()
            was_generated = True
        else:
            try:
                validate_password(raw_password, user=target)
            except DjangoValidationError as exc:
                return Response({'new_password': list(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)
            temp_password = raw_password
            was_generated = False

        with transaction.atomic():
            _revoke_user_refresh_tokens(target)
            target.set_password(temp_password)
            target.must_change_password = True
            target.save(update_fields=['password', 'must_change_password'])

            AuditLog.objects.create(
                actor=request.user,
                action='USER_PASSWORD_RESET',
                model_name='User',
                object_id=str(target.id),
                description=f"Reset password for '{target.username}' (must_change_password=True, refresh tokens revoked)."
            )

        return Response({
            'detail': 'Password reset successfully. User must change password on next login.',
            'username': target.username,
            'temporary_password': temp_password,
            'password_generated': was_generated,
        })

    @action(detail=False, methods=['get'], url_path='catalog')
    def catalog(self, request):
        """Returns standard + configured classes, sections, subjects, and students for account creation."""
        db_classes = [
            {
                'id': c.id,
                'name': c.name,
                'sections': [{'id': s.id, 'name': s.name} for s in c.sections.all()],
            }
            for c in Class.objects.prefetch_related('sections').all()
        ]
        db_subjects = [{'id': s.id, 'name': s.name, 'subject_code': s.subject_code} for s in Subject.objects.all()]
        students = [
            {
                'id': st.id,
                'admission_number': st.admission_number,
                'full_name': st.user.get_full_name() or st.user.username,
                'class_section': str(st.class_section) if st.class_section else 'Unassigned',
                'parent_phone': st.parent_phone or '',
            }
            for st in Student.objects.select_related('user', 'class_section__academic_class').filter(status=Student.Status.ACTIVE).order_by('admission_number')
        ]
        return Response({
            'standard_classes': STANDARD_CLASSES,
            'standard_sections': STANDARD_SECTIONS,
            'standard_subjects': [name for name, _ in STANDARD_SUBJECTS],
            'classes': db_classes,
            'subjects': db_subjects,
            'students': students,
        })

    @action(detail=True, methods=['post'], url_path='assign-teacher')
    def assign_teacher(self, request, pk=None):
        target = self.get_object()
        if target.role != User.Role.TEACHER or not hasattr(target, 'teacher_profile'):
            return Response({'detail': 'Target user is not a Teacher.'}, status=status.HTTP_400_BAD_REQUEST)

        ay_id = request.data.get('academic_year_id')
        ay = AcademicYear.objects.filter(id=ay_id).first() if ay_id else get_or_create_active_academic_year()
        teacher = target.teacher_profile

        class_subject_assignments = request.data.get('class_subject_assignments')
        if isinstance(class_subject_assignments, list):
            if request.data.get('replace', False):
                TeacherAssignment.objects.filter(teacher=teacher, academic_year=ay).delete()
            created_count = 0
            with transaction.atomic():
                for item in class_subject_assignments:
                    sec = resolve_class_section(
                        class_section_id=item.get('section_id'),
                        class_name=item.get('class_name'),
                        section_name=item.get('section_name') or 'A',
                        academic_year=ay,
                    )
                    if not sec:
                        return Response({'detail': 'Valid class or section is required.'}, status=status.HTTP_400_BAD_REQUEST)
                    for subj_entry in (item.get('subjects') or []):
                        subj_obj = (
                            resolve_subject(subject_id=subj_entry)
                            if isinstance(subj_entry, int) or (isinstance(subj_entry, str) and subj_entry.isdigit())
                            else resolve_subject(subject_name=str(subj_entry))
                        )
                        if subj_obj:
                            _, created = TeacherAssignment.objects.get_or_create(
                                teacher=teacher, section=sec, subject=subj_obj, academic_year=ay
                            )
                            if created:
                                created_count += 1
            AuditLog.objects.create(
                actor=request.user,
                action='TEACHER_ASSIGNED',
                model_name='TeacherAssignment',
                object_id=str(teacher.id),
                description=f"Updated class-subject assignments for teacher '{target.username}' ({created_count} added)."
            )
            return Response(ManagedUserListSerializer(target).data)

        section_id = request.data.get('section_id')
        subject_id = request.data.get('subject_id')
        if not section_id or not subject_id:
            return Response({'detail': 'section_id and subject_id (or class_subject_assignments) are required.'}, status=status.HTTP_400_BAD_REQUEST)

        assignment, _ = TeacherAssignment.objects.get_or_create(
            teacher=teacher,
            section_id=section_id,
            subject_id=subject_id,
            academic_year=ay,
        )
        AuditLog.objects.create(
            actor=request.user,
            action='TEACHER_ASSIGNED',
            model_name='TeacherAssignment',
            object_id=str(assignment.id),
            description=f"Assigned teacher '{target.username}' to {assignment.section} / {assignment.subject}."
        )
        return Response(ManagedUserListSerializer(target).data)

    @action(detail=True, methods=['post'], url_path='assign-student-class')
    def assign_student_class(self, request, pk=None):
        target = self.get_object()
        if target.role != User.Role.STUDENT or not hasattr(target, 'student_profile'):
            return Response({'detail': 'Target user is not a Student.'}, status=status.HTTP_400_BAD_REQUEST)

        sec_obj = resolve_class_section(
            class_section_id=request.data.get('class_section_id'),
            class_name=request.data.get('class_name'),
            section_name=request.data.get('section_name') or 'A',
        )
        if not sec_obj:
            return Response({'detail': 'Valid class and section are required.'}, status=status.HTTP_400_BAD_REQUEST)

        stu = target.student_profile
        stu.class_section = sec_obj
        if 'roll_number' in request.data:
            stu.roll_number = request.data.get('roll_number') or None
        stu.save(update_fields=['class_section', 'roll_number'])

        AuditLog.objects.create(
            actor=request.user,
            action='STUDENT_CLASS_ASSIGNED',
            model_name='Student',
            object_id=str(stu.id),
            description=f"Assigned student '{target.username}' to section {stu.class_section}."
        )
        return Response(ManagedUserListSerializer(target).data)

    @action(detail=True, methods=['post'], url_path='link-children')
    def link_children(self, request, pk=None):
        target = self.get_object()
        if target.role != User.Role.PARENT or not hasattr(target, 'parent_profile'):
            return Response({'detail': 'Target user is not a Parent.'}, status=status.HTTP_400_BAD_REQUEST)

        student_ids = request.data.get('student_ids') or []
        relationship = (request.data.get('relationship') or StudentParent.Relationship.FATHER).upper()
        if not isinstance(student_ids, list) or len(student_ids) == 0:
            return Response({'detail': 'At least one student_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

        parent = target.parent_profile
        parent_phone_norm = normalize_phone_number(parent.phone_number or target.phone_number)
        with transaction.atomic():
            for idx, sid in enumerate(student_ids):
                stu = Student.objects.filter(id=sid).first()
                if not stu:
                    return Response({'detail': f'Student ID {sid} not found.'}, status=status.HTTP_404_NOT_FOUND)
                if stu.parent_phone and parent_phone_norm and normalize_phone_number(stu.parent_phone) != parent_phone_norm:
                    return Response(
                        {'detail': f"Parent phone number does not match the parent phone stored for {stu.admission_number}."},
                        status=status.HTTP_400_BAD_REQUEST
                    )
                StudentParent.objects.get_or_create(
                    student=stu,
                    parent=parent,
                    defaults={'relationship': relationship, 'is_primary_contact': idx == 0}
                )

            AuditLog.objects.create(
                actor=request.user,
                action='PARENT_CHILD_LINKED',
                model_name='Parent',
                object_id=str(parent.id),
                description=f"Linked parent '{target.username}' to student IDs {student_ids}."
            )

        return Response(ManagedUserListSerializer(target).data)
