import re
from datetime import date
from django.core.exceptions import ValidationError
from academics.models import AcademicYear, Class, Section, Subject


STANDARD_CLASSES = [
    'Nursery (Nur)',
    'LKG',
    'UKG',
    'Class 1',
    'Class 2',
    'Class 3',
    'Class 4',
    'Class 5',
    'Class 6',
    'Class 7',
    'Class 8',
    'Class 9',
    'Class 10',
]

STANDARD_SECTIONS = ['A', 'B', 'C', 'D']

STANDARD_SUBJECTS = [
    ('English', 'ENG'),
    ('Hindi', 'HIN'),
    ('Maths', 'MATH'),
    ('Science', 'SCI'),
    ('SST', 'SST'),
    ('Computer', 'COMP'),
    ('GK', 'GK'),
    ('Mother Teacher', 'MT'),
]


def normalize_phone_number(raw_phone):
    """Normalizes an Indian phone number to its 10-digit core if possible."""
    if not raw_phone:
        return ''
    cleaned = re.sub(r'[\s\-\(\)]+', '', str(raw_phone).strip())
    if cleaned.startswith('+91') and len(cleaned) == 13:
        cleaned = cleaned[3:]
    elif cleaned.startswith('91') and len(cleaned) == 12:
        cleaned = cleaned[2:]
    elif cleaned.startswith('0') and len(cleaned) == 11:
        cleaned = cleaned[1:]
    return cleaned


def validate_indian_phone(raw_phone, field_label='Phone number'):
    """Validates that a phone number is non-empty and matches 10-digit Indian mobile format."""
    if not raw_phone or not str(raw_phone).strip():
        raise ValidationError(f"{field_label} is required.")
    normalized = normalize_phone_number(raw_phone)
    if not re.match(r'^[6-9]\d{9}$', normalized):
        raise ValidationError(
            f"{field_label} must be a valid 10-digit Indian mobile number starting with 6-9."
        )
    return normalized


def get_or_create_active_academic_year():
    ay = AcademicYear.objects.filter(is_active=True).first()
    if not ay:
        ay, _ = AcademicYear.objects.get_or_create(
            name='2026-2027',
            defaults={
                'start_date': date(2026, 4, 1),
                'end_date': date(2027, 3, 31),
                'is_active': True,
            }
        )
    return ay


def resolve_class_section(class_section_id=None, class_name=None, section_name=None, academic_year=None):
    """
    Resolves a Section either by explicit ID or by (class_name, section_name),
    creating the Class/Section under the active AcademicYear if needed.
    """
    if class_section_id:
        return Section.objects.select_related('academic_class').filter(id=class_section_id).first()

    if class_name:
        ay = academic_year or get_or_create_active_academic_year()
        cls_obj, _ = Class.objects.get_or_create(name=class_name.strip(), academic_year=ay)
        sec_label = (section_name or 'A').strip()
        # Normalize 'Section A' vs 'A' if already present
        sec_obj = Section.objects.filter(academic_class=cls_obj, name__iexact=sec_label).first()
        if not sec_obj:
            sec_obj = Section.objects.filter(academic_class=cls_obj, name__iexact=f"Section {sec_label}").first()
        if not sec_obj:
            sec_obj = Section.objects.create(academic_class=cls_obj, name=sec_label)
        return sec_obj
    return None


def resolve_subject(subject_id=None, subject_name=None):
    """Resolves a Subject by ID or name, creating standard subjects if absent."""
    if subject_id:
        return Subject.objects.filter(id=subject_id).first()
    if subject_name:
        clean_name = subject_name.strip()
        existing = Subject.objects.filter(name__iexact=clean_name).first()
        if existing:
            return existing
        code_map = {name.lower(): code for name, code in STANDARD_SUBJECTS}
        code = code_map.get(clean_name.lower(), re.sub(r'[^A-Z0-9]', '', clean_name.upper())[:10] or 'SUBJ')
        base_code = code
        idx = 1
        while Subject.objects.filter(subject_code__iexact=code).exists():
            code = f"{base_code[:8]}{idx}"
            idx += 1
        return Subject.objects.create(name=clean_name, subject_code=code)
    return None
