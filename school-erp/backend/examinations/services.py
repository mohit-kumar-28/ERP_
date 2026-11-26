from decimal import Decimal
from django.db.models import Q
from attendance.models import Attendance
from attendance.views import calculate_attendance_percentage
from .models import GradeScale, Exam, ExamSubject, Marks, ReportCard


DEFAULT_GRADES = [
    ('A+', Decimal('90.00'), Decimal('100.00'), Decimal('10.0'), True, 'Outstanding'),
    ('A', Decimal('80.00'), Decimal('89.99'), Decimal('9.0'), True, 'Excellent'),
    ('B+', Decimal('70.00'), Decimal('79.99'), Decimal('8.0'), True, 'Very Good'),
    ('B', Decimal('60.00'), Decimal('69.99'), Decimal('7.0'), True, 'Good'),
    ('C', Decimal('50.00'), Decimal('59.99'), Decimal('6.0'), True, 'Above Average'),
    ('D', Decimal('40.00'), Decimal('49.99'), Decimal('5.0'), True, 'Pass'),
    ('F', Decimal('0.00'), Decimal('39.99'), Decimal('0.0'), False, 'Needs Improvement'),
]


def get_grade_for_percentage(percentage):
    if percentage is None:
        return None
    pct = Decimal(str(percentage)).quantize(Decimal('0.01'))
    scales = GradeScale.objects.filter(is_active=True).order_by('-min_percentage')
    if scales.exists():
        for s in scales:
            if s.min_percentage <= pct <= s.max_percentage:
                return s.grade
        return 'F'

    for grade, min_p, max_p, _, _, _ in DEFAULT_GRADES:
        if min_p <= pct <= max_p:
            return grade
    return 'F'


def get_applicable_exam_subjects(exam, section):
    return ExamSubject.objects.filter(
        exam=exam
    ).filter(
        Q(section=section) | Q(section__isnull=True)
    ).select_related('subject', 'section').order_by('exam_date', 'start_time')


def calculate_student_exam_result(exam, student, include_unpublished=False):
    """
    Calculates precise Decimal subject-wise and overall results for a student in an exam.
    Distinguishes: PRESENT (PASS/FAIL), ABSENT, EXEMPT, NOT_ENTERED.
    Never treats missing marks as 0 or full marks.
    """
    section = student.class_section
    exam_subjects = get_applicable_exam_subjects(exam, section)
    marks_qs = Marks.objects.filter(exam_subject__in=exam_subjects, student=student)
    if not include_unpublished:
        marks_qs = marks_qs.filter(is_published=True)

    marks_by_es = {m.exam_subject_id: m for m in marks_qs}

    subject_results = []
    total_obtained = Decimal('0.00')
    total_maximum = Decimal('0.00')
    is_complete = True
    any_fail = False

    for es in exam_subjects:
        m = marks_by_es.get(es.id)
        if not m or (include_unpublished and m.is_draft):
            is_complete = False
            subject_results.append({
                'exam_subject_id': es.id,
                'subject_id': es.subject_id,
                'subject_name': es.subject.name,
                'subject_code': es.subject.subject_code,
                'maximum_marks': str(es.maximum_marks),
                'passing_marks': str(es.passing_marks),
                'marks_obtained': None,
                'percentage': None,
                'grade': None,
                'result_status': 'NOT_ENTERED',
                'remarks': '',
            })
            continue

        if m.attendance_status == Marks.AttendanceStatus.EXEMPT:
            subject_results.append({
                'exam_subject_id': es.id,
                'subject_id': es.subject_id,
                'subject_name': es.subject.name,
                'subject_code': es.subject.subject_code,
                'maximum_marks': str(es.maximum_marks),
                'passing_marks': str(es.passing_marks),
                'marks_obtained': None,
                'percentage': None,
                'grade': 'EX',
                'result_status': 'EXEMPT',
                'remarks': m.remarks or 'Exempted',
            })
            continue

        if m.attendance_status == Marks.AttendanceStatus.ABSENT:
            any_fail = True
            total_maximum += es.maximum_marks
            subject_results.append({
                'exam_subject_id': es.id,
                'subject_id': es.subject_id,
                'subject_name': es.subject.name,
                'subject_code': es.subject.subject_code,
                'maximum_marks': str(es.maximum_marks),
                'passing_marks': str(es.passing_marks),
                'marks_obtained': '0.00',
                'percentage': '0.00',
                'grade': 'AB',
                'result_status': 'ABSENT',
                'remarks': m.remarks or 'Absent',
            })
            continue

        # PRESENT
        obtained = m.marks_obtained if m.marks_obtained is not None else Decimal('0.00')
        total_obtained += obtained
        total_maximum += es.maximum_marks

        sub_pct = ((obtained / es.maximum_marks) * Decimal('100.00')).quantize(Decimal('0.01')) if es.maximum_marks > 0 else Decimal('0.00')
        sub_grade = get_grade_for_percentage(sub_pct)
        passed = obtained >= es.passing_marks
        if not passed:
            any_fail = True

        subject_results.append({
            'exam_subject_id': es.id,
            'subject_id': es.subject_id,
            'subject_name': es.subject.name,
            'subject_code': es.subject.subject_code,
            'maximum_marks': str(es.maximum_marks),
            'passing_marks': str(es.passing_marks),
            'marks_obtained': str(obtained),
            'percentage': str(sub_pct),
            'grade': sub_grade,
            'result_status': 'PASS' if passed else 'FAIL',
            'remarks': m.remarks or '',
        })

    if not exam_subjects.exists():
        is_complete = False

    if is_complete and total_maximum > 0:
        overall_pct = ((total_obtained / total_maximum) * Decimal('100.00')).quantize(Decimal('0.01'))
        overall_grade = get_grade_for_percentage(overall_pct)
        overall_status = 'FAIL' if any_fail else 'PASS'
    else:
        overall_pct = None
        overall_grade = None
        overall_status = 'INCOMPLETE'

    # Attendance summary for report card
    att_qs = Attendance.objects.filter(student=student)
    att_total = att_qs.count()
    att_present = att_qs.filter(status__in=[Attendance.Status.PRESENT, Attendance.Status.LATE, Attendance.Status.HALF_DAY]).count()
    att_pct = calculate_attendance_percentage(att_present, 0, 0, att_total)

    rc = ReportCard.objects.filter(exam=exam, student=student).first()

    return {
        'exam_id': exam.id,
        'exam_name': exam.name,
        'exam_type': exam.get_exam_type_display(),
        'academic_year': exam.academic_year.name,
        'student_id': student.id,
        'student_name': student.user.get_full_name() or student.user.username,
        'admission_number': student.admission_number,
        'class_section': str(section) if section else 'N/A',
        'is_complete': is_complete,
        'total_obtained': str(total_obtained) if is_complete else None,
        'total_maximum': str(total_maximum) if is_complete else None,
        'overall_percentage': str(overall_pct) if overall_pct is not None else None,
        'overall_grade': overall_grade,
        'overall_status': overall_status,
        'rank': None,
        'subjects': subject_results,
        'attendance_summary': {
            'present_days': att_present,
            'total_days': att_total,
            'percentage': att_pct,
        },
        'teacher_remarks': rc.teacher_remarks if rc else '',
        'principal_remarks': rc.principal_remarks if rc else '',
        'report_card_published': rc.is_published if rc else exam.results_published,
    }


def compute_section_ranks(exam, section, include_unpublished=False):
    """
    Calculates dense/standard competition ranks for all students in a section with complete passing results.
    """
    students = section.students.filter(status='ACTIVE').select_related('user')
    results = [calculate_student_exam_result(exam, s, include_unpublished=include_unpublished) for s in students]

    if exam.enable_rank:
        rankable = [r for r in results if r['is_complete'] and r['overall_status'] == 'PASS' and r['overall_percentage'] is not None]
        rankable.sort(key=lambda x: Decimal(x['overall_percentage']), reverse=True)

        prev_pct = None
        current_rank = 0
        for idx, r in enumerate(rankable, start=1):
            if r['overall_percentage'] != prev_pct:
                current_rank = idx
                prev_pct = r['overall_percentage']
            r['rank'] = current_rank

    return results
