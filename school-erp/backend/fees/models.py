import uuid
from decimal import Decimal
from django.conf import settings
from django.db import models
from django.core.exceptions import ValidationError
from django.utils import timezone
from django.utils.translation import gettext_lazy as _


class FeeStructure(models.Model):
    class Category(models.TextChoices):
        TUITION = 'TUITION', _('Tuition Fee')
        ADMISSION = 'ADMISSION', _('Admission Fee')
        EXAMINATION = 'EXAMINATION', _('Examination Fee')
        TRANSPORT = 'TRANSPORT', _('Transport Fee')
        LIBRARY = 'LIBRARY', _('Library Fee')
        LABORATORY = 'LABORATORY', _('Laboratory Fee')
        ACTIVITY = 'ACTIVITY', _('Activity Fee')
        OTHER = 'OTHER', _('Other Fee')

    class Frequency(models.TextChoices):
        ONE_TIME = 'ONE_TIME', _('One-Time')
        MONTHLY = 'MONTHLY', _('Monthly')
        QUARTERLY = 'QUARTERLY', _('Quarterly')
        HALF_YEARLY = 'HALF_YEARLY', _('Half-Yearly')
        YEARLY = 'YEARLY', _('Yearly')

    class LateFeeType(models.TextChoices):
        NONE = 'NONE', _('No Late Fee')
        FIXED = 'FIXED', _('Fixed Amount (₹)')
        PERCENTAGE = 'PERCENTAGE', _('Percentage (%)')

    academic_year = models.ForeignKey(
        'academics.AcademicYear',
        on_delete=models.CASCADE,
        related_name='fee_structures'
    )
    academic_class = models.ForeignKey(
        'academics.Class',
        on_delete=models.CASCADE,
        related_name='fee_structures'
    )
    fee_name = models.CharField(max_length=150, help_text=_('e.g. Annual Tuition Fee, Lab Charge'))
    description = models.TextField(blank=True, null=True)
    category = models.CharField(
        max_length=30,
        choices=Category.choices,
        default=Category.TUITION,
        db_index=True
    )
    frequency = models.CharField(
        max_length=20,
        choices=Frequency.choices,
        default=Frequency.ONE_TIME
    )
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    due_date = models.DateField()
    late_fee_type = models.CharField(
        max_length=20,
        choices=LateFeeType.choices,
        default=LateFeeType.NONE
    )
    late_fee_value = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _('Fee Structure')
        verbose_name_plural = _('Fee Structures')
        unique_together = ('academic_year', 'academic_class', 'fee_name')
        ordering = ['due_date', 'fee_name']

    def __str__(self):
        return f"{self.fee_name} - {self.academic_class.name} (₹{self.amount})"

    def clean(self):
        if self.amount is not None and self.amount <= 0:
            raise ValidationError({'amount': _('Fee amount must be greater than zero.')})
        if self.late_fee_value is not None and self.late_fee_value < 0:
            raise ValidationError({'late_fee_value': _('Late fee value cannot be negative.')})
        if self.late_fee_type == self.LateFeeType.PERCENTAGE and self.late_fee_value > 100:
            raise ValidationError({'late_fee_value': _('Percentage late fee cannot exceed 100%.')})


class StudentInvoice(models.Model):
    class Status(models.TextChoices):
        UNPAID = 'UNPAID', _('Unpaid')
        PARTIAL = 'PARTIAL', _('Partially Paid')
        PAID = 'PAID', _('Paid')
        OVERDUE = 'OVERDUE', _('Overdue')
        CANCELLED = 'CANCELLED', _('Cancelled')

    class ConcessionType(models.TextChoices):
        NONE = 'NONE', _('None')
        FIXED = 'FIXED', _('Fixed Concession')
        PERCENTAGE = 'PERCENTAGE', _('Percentage Concession')
        SCHOLARSHIP = 'SCHOLARSHIP', _('Scholarship')
        ADJUSTMENT = 'ADJUSTMENT', _('Authorized Adjustment')

    invoice_number = models.CharField(max_length=50, unique=True, db_index=True, blank=True)
    student = models.ForeignKey(
        'students.Student',
        on_delete=models.CASCADE,
        related_name='invoices'
    )
    fee_structure = models.ForeignKey(
        FeeStructure,
        on_delete=models.CASCADE,
        related_name='invoices'
    )
    billing_period = models.CharField(max_length=50, default='Annual')
    due_date = models.DateField(null=True, blank=True)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2)
    discount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    late_fee = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    late_fee_applied = models.BooleanField(default=False)
    paid_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    balance_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.UNPAID,
        db_index=True
    )

    # Concession / Scholarship Metadata
    concession_type = models.CharField(
        max_length=30,
        choices=ConcessionType.choices,
        default=ConcessionType.NONE
    )
    concession_reason = models.TextField(blank=True, null=True)
    concession_approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='approved_concessions'
    )
    concession_date = models.DateTimeField(null=True, blank=True)

    # Cancellation Metadata
    cancellation_reason = models.TextField(blank=True, null=True)
    cancelled_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='cancelled_invoices'
    )
    cancelled_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _('Student Invoice')
        verbose_name_plural = _('Student Invoices')
        unique_together = ('student', 'fee_structure', 'billing_period')
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['student', 'status']),
            models.Index(fields=['due_date', 'status']),
        ]

    def __str__(self):
        return f"{self.invoice_number or f'INV-{self.id}'} | {self.student.admission_number} | Bal: ₹{self.balance_amount}"

    @property
    def net_payable(self):
        return max(Decimal('0.00'), (self.total_amount + self.late_fee) - self.discount)

    def clean(self):
        if self.discount < 0:
            raise ValidationError({'discount': _('Concession/discount cannot be negative.')})
        if self.discount > self.total_amount:
            raise ValidationError({'discount': _('Concession cannot exceed the original fee amount.')})
        if self.paid_amount > self.net_payable:
            raise ValidationError({'paid_amount': _('Paid amount cannot exceed net payable amount.')})

    def save(self, *args, **kwargs):
        if not self.invoice_number:
            year = timezone.localdate().year
            self.invoice_number = f"INV-{year}-{uuid.uuid4().hex[:6].upper()}"
        if not self.due_date and self.fee_structure_id:
            self.due_date = self.fee_structure.due_date

        if self.status == self.Status.CANCELLED:
            self.balance_amount = Decimal('0.00')
        else:
            net_due = self.net_payable
            self.balance_amount = max(Decimal('0.00'), net_due - self.paid_amount)
            effective_due = self.due_date or (self.fee_structure.due_date if self.fee_structure_id else timezone.localdate())

            if self.paid_amount >= net_due and net_due >= 0 and (self.paid_amount > 0 or net_due == 0):
                self.status = self.Status.PAID
            elif self.paid_amount > 0:
                self.status = self.Status.PARTIAL
            elif effective_due < timezone.localdate():
                self.status = self.Status.OVERDUE
            else:
                self.status = self.Status.UNPAID

        super().save(*args, **kwargs)


class Payment(models.Model):
    class PaymentMethod(models.TextChoices):
        CASH = 'CASH', _('Cash')
        BANK_TRANSFER = 'BANK_TRANSFER', _('Bank Transfer')
        UPI = 'UPI', _('UPI')
        CHEQUE = 'CHEQUE', _('Cheque')
        ONLINE = 'ONLINE', _('Online Portal')
        OTHER = 'OTHER', _('Other Offline')

    invoice = models.ForeignKey(
        StudentInvoice,
        on_delete=models.CASCADE,
        related_name='payments'
    )
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    payment_date = models.DateField(default=timezone.localdate, db_index=True)
    payment_method = models.CharField(
        max_length=30,
        choices=PaymentMethod.choices,
        default=PaymentMethod.CASH
    )
    transaction_reference = models.CharField(max_length=100, blank=True, null=True, db_index=True)
    receipt_number = models.CharField(max_length=100, unique=True, db_index=True, blank=True)
    notes = models.TextField(blank=True, null=True)
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='recorded_payments'
    )
    is_reversed = models.BooleanField(default=False, db_index=True)
    reversal_reason = models.TextField(blank=True, null=True)
    reversed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reversed_payments'
    )
    reversed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = _('Fee Payment')
        verbose_name_plural = _('Fee Payments')
        ordering = ['-payment_date', '-created_at']

    def __str__(self):
        return f"RCPT #{self.receipt_number} - ₹{self.amount} ({self.invoice.student})"

    def clean(self):
        if self.amount is not None and self.amount <= 0:
            raise ValidationError({'amount': _('Payment amount must be greater than zero.')})
        if self.invoice_id and not self.pk:
            if self.invoice.status == StudentInvoice.Status.CANCELLED:
                raise ValidationError(_('Cannot record payment against a cancelled invoice.'))
            if self.amount > self.invoice.balance_amount:
                raise ValidationError(
                    _(f'Payment amount (₹{self.amount}) exceeds outstanding balance (₹{self.invoice.balance_amount}).')
                )

    def save(self, *args, **kwargs):
        if not self.receipt_number:
            year = timezone.localdate().year
            self.receipt_number = f"RCPT-{year}-{uuid.uuid4().hex[:6].upper()}"
        super().save(*args, **kwargs)
