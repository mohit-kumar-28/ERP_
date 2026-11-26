import csv
from decimal import Decimal
from django.db import transaction
from django.db.models import Sum, Count, Q
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import viewsets, permissions, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied

from accounts.models import User
from accounts.permissions import IsPrincipal
from students.models import Student
from notifications.models import Notification
from notifications.utils import create_user_notification
from reports.models import AuditLog

from .models import FeeStructure, StudentInvoice, Payment
from .serializers import (
    FeeStructureSerializer,
    StudentInvoiceSerializer,
    PaymentSerializer,
    BulkInvoiceGenerateSerializer,
    ApplyConcessionSerializer,
    CancelInvoiceSerializer,
    ReversePaymentSerializer,
)


def notify_student_and_parents(student, title, message, target_id=None):
    create_user_notification(
        user=student.user,
        title=title,
        message=message,
        notification_type=Notification.NotificationType.FEES,
        related_object_id=target_id,
        target_url='/student/fees',
    )
    for sp in student.student_parents.select_related('parent__user').all():
        create_user_notification(
            user=sp.parent.user,
            title=title,
            message=message,
            notification_type=Notification.NotificationType.FEES,
            related_object_id=target_id,
            target_url='/parent/fees',
        )


class FeeRolePermission(permissions.BasePermission):
    """
    - Principal: Full access school-wide.
    - Teacher: Denied (403 Forbidden) for financial records.
    - Student: Read-only access to own invoices/payments.
    - Parent: Read-only access to linked children's invoices/payments.
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.role == User.Role.PRINCIPAL or request.user.is_superuser:
            return True
        if request.user.role == User.Role.TEACHER:
            return False
        if request.user.role in [User.Role.STUDENT, User.Role.PARENT]:
            return request.method in permissions.SAFE_METHODS
        return False


class FeeStructureViewSet(viewsets.ModelViewSet):
    serializer_class = FeeStructureSerializer
    permission_classes = [FeeRolePermission]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['fee_name', 'description', 'academic_class__name', 'category']
    ordering_fields = ['due_date', 'amount', 'created_at']
    ordering = ['due_date', 'fee_name']

    def get_queryset(self):
        qs = FeeStructure.objects.select_related('academic_year', 'academic_class').all()
        ay_id = self.request.query_params.get('academic_year')
        if ay_id:
            qs = qs.filter(academic_year_id=ay_id)
        cls_id = self.request.query_params.get('academic_class')
        if cls_id:
            qs = qs.filter(academic_class_id=cls_id)
        category = self.request.query_params.get('category')
        if category:
            qs = qs.filter(category=category.upper())
        is_active = self.request.query_params.get('is_active')
        if is_active is not None and is_active != '':
            qs = qs.filter(is_active=is_active.lower() in ['true', '1'])
        return qs

    def perform_create(self, serializer):
        instance = serializer.save()
        AuditLog.objects.create(
            actor=self.request.user,
            action='FEE_STRUCTURE_CREATED',
            model_name='FeeStructure',
            object_id=str(instance.id),
            description=f"Created fee structure '{instance.fee_name}' (₹{instance.amount}) for {instance.academic_class.name}"
        )

    def perform_update(self, serializer):
        instance = serializer.save()
        AuditLog.objects.create(
            actor=self.request.user,
            action='FEE_STRUCTURE_UPDATED',
            model_name='FeeStructure',
            object_id=str(instance.id),
            description=f"Updated fee structure '{instance.fee_name}' (₹{instance.amount})"
        )


class StudentInvoiceViewSet(viewsets.ModelViewSet):
    serializer_class = StudentInvoiceSerializer
    permission_classes = [FeeRolePermission]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        'invoice_number',
        'student__admission_number',
        'student__user__first_name',
        'student__user__last_name',
        'fee_structure__fee_name',
    ]
    ordering_fields = ['created_at', 'due_date', 'balance_amount', 'status']
    ordering = ['-created_at']

    def get_queryset(self):
        user = self.request.user
        qs = StudentInvoice.objects.select_related(
            'student__user',
            'student__class_section__academic_class',
            'fee_structure__academic_year',
            'fee_structure__academic_class',
        ).prefetch_related('payments__recorded_by').all()

        # Filters
        status_param = self.request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param.upper())

        ay_id = self.request.query_params.get('academic_year')
        if ay_id:
            qs = qs.filter(fee_structure__academic_year_id=ay_id)

        cls_id = self.request.query_params.get('academic_class')
        if cls_id:
            qs = qs.filter(student__class_section__academic_class_id=cls_id)

        sec_id = self.request.query_params.get('section')
        if sec_id:
            qs = qs.filter(student__class_section_id=sec_id)

        # Role scoping
        if user.role == User.Role.PRINCIPAL or user.is_superuser:
            student_id = self.request.query_params.get('student_id')
            if student_id:
                qs = qs.filter(student_id=student_id)
            return qs

        if user.role == User.Role.STUDENT:
            return qs.filter(student__user=user)

        if user.role == User.Role.PARENT:
            student_id = self.request.query_params.get('student_id')
            base = qs.filter(student__student_parents__parent__user=user).distinct()
            if student_id:
                base = base.filter(student_id=student_id)
            return base

        return qs.none()

    @action(detail=False, methods=['post'], url_path='generate-bulk', permission_classes=[IsPrincipal])
    def generate_bulk(self, request):
        serializer = BulkInvoiceGenerateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        vdata = serializer.validated_data

        fee_structure = FeeStructure.objects.filter(id=vdata['fee_structure_id'], is_active=True).first()
        if not fee_structure:
            return Response({'detail': 'Active fee structure not found.'}, status=status.HTTP_404_NOT_FOUND)

        billing_period = vdata['billing_period'].strip()
        due_date = vdata.get('due_date') or fee_structure.due_date

        # Resolve target students
        if vdata.get('student_id'):
            students_qs = Student.objects.filter(id=vdata['student_id'], status=Student.Status.ACTIVE)
        elif vdata.get('section_id'):
            students_qs = Student.objects.filter(class_section_id=vdata['section_id'], status=Student.Status.ACTIVE)
        else:
            students_qs = Student.objects.filter(
                class_section__academic_class=fee_structure.academic_class,
                status=Student.Status.ACTIVE
            )

        if not students_qs.exists():
            return Response({'detail': 'No active students found for the selected criteria.'}, status=status.HTTP_400_BAD_REQUEST)

        created_count = 0
        skipped_count = 0

        with transaction.atomic():
            for stu in students_qs.select_related('user').prefetch_related('student_parents__parent__user'):
                if StudentInvoice.objects.filter(
                    student=stu,
                    fee_structure=fee_structure,
                    billing_period=billing_period
                ).exists():
                    skipped_count += 1
                    continue

                inv = StudentInvoice.objects.create(
                    student=stu,
                    fee_structure=fee_structure,
                    billing_period=billing_period,
                    due_date=due_date,
                    total_amount=fee_structure.amount,
                )
                created_count += 1

                notify_student_and_parents(
                    student=stu,
                    title=f"New Fee Invoice: {fee_structure.fee_name}",
                    message=f"Invoice {inv.invoice_number} for ₹{inv.total_amount} ({billing_period}) has been generated. Due: {due_date.strftime('%d-%m-%Y')}.",
                    target_id=inv.id
                )

            AuditLog.objects.create(
                actor=request.user,
                action='INVOICES_GENERATED',
                model_name='StudentInvoice',
                object_id=str(fee_structure.id),
                description=f"Generated {created_count} invoices for '{fee_structure.fee_name}' ({billing_period}); skipped {skipped_count} duplicates."
            )

        return Response({
            'detail': f'Successfully generated {created_count} invoices ({skipped_count} existing skipped).',
            'created_count': created_count,
            'skipped_count': skipped_count,
        }, status=status.HTTP_201_CREATED if created_count > 0 else status.HTTP_200_OK)

    @action(detail=True, methods=['post'], url_path='apply-concession', permission_classes=[IsPrincipal])
    def apply_concession(self, request, pk=None):
        invoice = self.get_object()
        if invoice.status in [StudentInvoice.Status.CANCELLED, StudentInvoice.Status.PAID]:
            return Response({'detail': f'Cannot apply concession to a {invoice.get_status_display()} invoice.'}, status=status.HTTP_400_BAD_REQUEST)

        serializer = ApplyConcessionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        c_type = serializer.validated_data['concession_type']
        val = serializer.validated_data['value']
        reason = serializer.validated_data['reason'].strip()

        if val < 0:
            return Response({'value': ['Concession value cannot be negative.']}, status=status.HTTP_400_BAD_REQUEST)

        if c_type == StudentInvoice.ConcessionType.PERCENTAGE:
            if val > 100:
                return Response({'value': ['Percentage concession cannot exceed 100%.']}, status=status.HTTP_400_BAD_REQUEST)
            discount_amount = (invoice.total_amount * val / Decimal('100.00')).quantize(Decimal('0.01'))
        else:
            discount_amount = val

        if discount_amount > invoice.total_amount:
            return Response({'value': ['Concession amount cannot exceed the original fee amount.']}, status=status.HTTP_400_BAD_REQUEST)

        if invoice.paid_amount > (invoice.total_amount + invoice.late_fee - discount_amount):
            return Response({'value': ['Concession would reduce payable below already paid amount.']}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            invoice.discount = discount_amount
            invoice.concession_type = c_type
            invoice.concession_reason = reason
            invoice.concession_approved_by = request.user
            invoice.concession_date = timezone.now()
            invoice.save()

            AuditLog.objects.create(
                actor=request.user,
                action='FEE_CONCESSION_APPLIED',
                model_name='StudentInvoice',
                object_id=str(invoice.id),
                description=f"Applied {c_type} concession of ₹{discount_amount} on {invoice.invoice_number}. Reason: {reason}"
            )

        return Response(StudentInvoiceSerializer(invoice).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'], permission_classes=[IsPrincipal])
    def cancel(self, request, pk=None):
        invoice = self.get_object()
        if invoice.paid_amount > 0:
            return Response(
                {'detail': 'Cannot cancel an invoice that has active recorded payments. Reverse payments first.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        serializer = CancelInvoiceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reason = serializer.validated_data['reason'].strip()

        with transaction.atomic():
            invoice.status = StudentInvoice.Status.CANCELLED
            invoice.cancellation_reason = reason
            invoice.cancelled_by = request.user
            invoice.cancelled_at = timezone.now()
            invoice.save()

            AuditLog.objects.create(
                actor=request.user,
                action='INVOICE_CANCELLED',
                model_name='StudentInvoice',
                object_id=str(invoice.id),
                description=f"Cancelled invoice {invoice.invoice_number}. Reason: {reason}"
            )

        return Response(StudentInvoiceSerializer(invoice).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'], url_path='apply-late-fee', permission_classes=[IsPrincipal])
    def apply_late_fee(self, request, pk=None):
        invoice = self.get_object()
        if invoice.status in [StudentInvoice.Status.PAID, StudentInvoice.Status.CANCELLED]:
            return Response({'detail': 'Late fee is not applicable to paid or cancelled invoices.'}, status=status.HTTP_400_BAD_REQUEST)
        if invoice.late_fee_applied:
            return Response({'detail': 'Late fee has already been applied to this invoice.'}, status=status.HTTP_400_BAD_REQUEST)

        fs = invoice.fee_structure
        if fs.late_fee_type == FeeStructure.LateFeeType.NONE or fs.late_fee_value <= 0:
            return Response({'detail': 'No late fee policy configured on this fee structure.'}, status=status.HTTP_400_BAD_REQUEST)

        if fs.late_fee_type == FeeStructure.LateFeeType.PERCENTAGE:
            fee_amt = (invoice.total_amount * fs.late_fee_value / Decimal('100.00')).quantize(Decimal('0.01'))
        else:
            fee_amt = fs.late_fee_value

        with transaction.atomic():
            invoice.late_fee = fee_amt
            invoice.late_fee_applied = True
            invoice.save()

            AuditLog.objects.create(
                actor=request.user,
                action='LATE_FEE_APPLIED',
                model_name='StudentInvoice',
                object_id=str(invoice.id),
                description=f"Applied late fee of ₹{fee_amt} to {invoice.invoice_number}."
            )

        return Response(StudentInvoiceSerializer(invoice).data, status=status.HTTP_200_OK)


class PaymentViewSet(viewsets.ModelViewSet):
    serializer_class = PaymentSerializer
    permission_classes = [FeeRolePermission]
    http_method_names = ['get', 'post', 'head', 'options']  # Prevent raw PUT/PATCH/DELETE on recorded payments
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        'receipt_number',
        'transaction_reference',
        'invoice__invoice_number',
        'invoice__student__admission_number',
        'invoice__student__user__first_name',
    ]
    ordering_fields = ['payment_date', 'amount', 'created_at']
    ordering = ['-payment_date', '-created_at']

    def get_queryset(self):
        user = self.request.user
        qs = Payment.objects.select_related(
            'invoice__student__user',
            'invoice__student__class_section',
            'invoice__fee_structure',
            'recorded_by'
        ).all()

        method = self.request.query_params.get('payment_method')
        if method:
            qs = qs.filter(payment_method=method.upper())

        if user.role == User.Role.PRINCIPAL or user.is_superuser:
            return qs

        if user.role == User.Role.STUDENT:
            return qs.filter(invoice__student__user=user)

        if user.role == User.Role.PARENT:
            student_id = self.request.query_params.get('student_id')
            base = qs.filter(invoice__student__student_parents__parent__user=user).distinct()
            if student_id:
                base = base.filter(invoice__student_id=student_id)
            return base

        return qs.none()

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            # Lock invoice row to prevent concurrent overpayments
            inv = StudentInvoice.objects.select_for_update().get(id=serializer.validated_data['invoice'].id)
            amount = serializer.validated_data['amount']
            if amount > inv.balance_amount:
                return Response(
                    {'amount': [f'Payment amount (₹{amount}) exceeds outstanding balance (₹{inv.balance_amount}).']},
                    status=status.HTTP_400_BAD_REQUEST
                )

            payment = serializer.save(recorded_by=request.user)

            inv.paid_amount = inv.paid_amount + amount
            inv.save()

            notify_student_and_parents(
                student=inv.student,
                title=f"Payment Receipt Issued: {payment.receipt_number}",
                message=f"Payment of ₹{payment.amount} received for {inv.fee_structure.fee_name} ({inv.invoice_number}). Remaining balance: ₹{inv.balance_amount}.",
                target_id=payment.id
            )

            AuditLog.objects.create(
                actor=request.user,
                action='FEE_PAYMENT_RECORDED',
                model_name='Payment',
                object_id=str(payment.id),
                description=f"Recorded {payment.payment_method} payment of ₹{payment.amount} (Receipt: {payment.receipt_number}) for {inv.invoice_number}."
            )

        return Response(PaymentSerializer(payment).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'], permission_classes=[IsPrincipal])
    def reverse(self, request, pk=None):
        payment = self.get_object()
        if payment.is_reversed:
            return Response({'detail': 'Payment is already reversed.'}, status=status.HTTP_400_BAD_REQUEST)

        serializer = ReversePaymentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reason = serializer.validated_data['reason'].strip()

        with transaction.atomic():
            inv = StudentInvoice.objects.select_for_update().get(id=payment.invoice_id)
            payment.is_reversed = True
            payment.reversal_reason = reason
            payment.reversed_by = request.user
            payment.reversed_at = timezone.now()
            payment.save()

            inv.paid_amount = max(Decimal('0.00'), inv.paid_amount - payment.amount)
            inv.save()

            AuditLog.objects.create(
                actor=request.user,
                action='FEE_PAYMENT_REVERSED',
                model_name='Payment',
                object_id=str(payment.id),
                description=f"Reversed payment {payment.receipt_number} (₹{payment.amount}). Reason: {reason}"
            )

        return Response(PaymentSerializer(payment).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['get'])
    def receipt(self, request, pk=None):
        payment = self.get_object()
        inv = payment.invoice
        stu = inv.student
        return Response({
            'school_name': 'School ERP Academy',
            'receipt_number': payment.receipt_number,
            'payment_date': payment.payment_date.strftime('%d-%m-%Y'),
            'student_name': stu.user.get_full_name() or stu.user.username,
            'admission_number': stu.admission_number,
            'class_section': str(stu.class_section) if stu.class_section else inv.fee_structure.academic_class.name,
            'academic_year': inv.fee_structure.academic_year.name,
            'invoice_number': inv.invoice_number,
            'fee_name': inv.fee_structure.fee_name,
            'fee_category': inv.fee_structure.get_category_display(),
            'billing_period': inv.billing_period,
            'original_amount': str(inv.total_amount),
            'discount': str(inv.discount),
            'late_fee': str(inv.late_fee),
            'net_payable': str(inv.net_payable),
            'amount_received': str(payment.amount),
            'remaining_balance': str(inv.balance_amount),
            'payment_method': payment.get_payment_method_display(),
            'transaction_reference': payment.transaction_reference or 'N/A',
            'notes': payment.notes or '',
            'recorded_by': payment.recorded_by.get_full_name() if payment.recorded_by else 'Administration',
            'is_reversed': payment.is_reversed,
        }, status=status.HTTP_200_OK)


class FeeReportViewSet(viewsets.ViewSet):
    permission_classes = [IsPrincipal]

    @action(detail=False, methods=['get'])
    def summary(self, request):
        ay_id = request.query_params.get('academic_year')
        invoices = StudentInvoice.objects.exclude(status=StudentInvoice.Status.CANCELLED)
        if ay_id:
            invoices = invoices.filter(fee_structure__academic_year_id=ay_id)

        totals = invoices.aggregate(
            total_invoiced=Sum('total_amount'),
            total_discount=Sum('discount'),
            total_late_fee=Sum('late_fee'),
            total_collected=Sum('paid_amount'),
            total_outstanding=Sum('balance_amount'),
        )

        invoiced = (totals['total_invoiced'] or Decimal('0.00')) + (totals['total_late_fee'] or Decimal('0.00')) - (totals['total_discount'] or Decimal('0.00'))
        collected = totals['total_collected'] or Decimal('0.00')
        outstanding = totals['total_outstanding'] or Decimal('0.00')
        collection_pct = round(float((collected / invoiced) * 100), 1) if invoiced > 0 else 0.0

        status_counts = {
            'paid': invoices.filter(status=StudentInvoice.Status.PAID).count(),
            'partial': invoices.filter(status=StudentInvoice.Status.PARTIAL).count(),
            'unpaid': invoices.filter(status=StudentInvoice.Status.UNPAID).count(),
            'overdue': invoices.filter(status=StudentInvoice.Status.OVERDUE).count(),
        }

        class_wise = list(
            invoices.values('fee_structure__academic_class__name')
            .annotate(
                invoiced=Sum('total_amount'),
                collected=Sum('paid_amount'),
                outstanding=Sum('balance_amount'),
                count=Count('id')
            )
            .order_by('fee_structure__academic_class__name')
        )

        category_wise = list(
            invoices.values('fee_structure__category')
            .annotate(
                invoiced=Sum('total_amount'),
                collected=Sum('paid_amount'),
                outstanding=Sum('balance_amount'),
            )
            .order_by('fee_structure__category')
        )

        return Response({
            'total_invoiced': str(invoiced),
            'total_collected': str(collected),
            'total_outstanding': str(outstanding),
            'collection_percentage': collection_pct,
            'status_counts': status_counts,
            'class_wise': class_wise,
            'category_wise': category_wise,
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='export-csv')
    def export_csv(self, request):
        invoices = StudentInvoice.objects.select_related(
            'student__user', 'student__class_section', 'fee_structure'
        ).all()

        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = 'attachment; filename="school_fee_report.csv"'

        writer = csv.writer(response)
        writer.writerow([
            'Invoice No', 'Admission No', 'Student Name', 'Class & Section',
            'Fee Name', 'Billing Period', 'Original (INR)', 'Concession (INR)',
            'Late Fee (INR)', 'Paid (INR)', 'Balance (INR)', 'Status', 'Due Date'
        ])

        for inv in invoices:
            writer.writerow([
                inv.invoice_number,
                inv.student.admission_number,
                inv.student.user.get_full_name(),
                str(inv.student.class_section) if inv.student.class_section else inv.fee_structure.academic_class.name,
                inv.fee_structure.fee_name,
                inv.billing_period,
                inv.total_amount,
                inv.discount,
                inv.late_fee,
                inv.paid_amount,
                inv.balance_amount,
                inv.get_status_display(),
                inv.due_date.strftime('%d-%m-%Y') if inv.due_date else '',
            ])

        return response
