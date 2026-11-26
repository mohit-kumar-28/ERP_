from django.contrib import admin
from .models import FeeStructure, StudentInvoice, Payment


class PaymentInline(admin.TabularInline):
    model = Payment
    extra = 0
    readonly_fields = ('receipt_number', 'created_at')


@admin.register(FeeStructure)
class FeeStructureAdmin(admin.ModelAdmin):
    list_display = ('fee_name', 'category', 'academic_class', 'academic_year', 'amount', 'frequency', 'due_date', 'is_active')
    list_filter = ('academic_year', 'academic_class', 'category', 'frequency', 'is_active')
    search_fields = ('fee_name', 'academic_class__name')


@admin.register(StudentInvoice)
class StudentInvoiceAdmin(admin.ModelAdmin):
    list_display = ('invoice_number', 'student', 'fee_structure', 'billing_period', 'total_amount', 'discount', 'late_fee', 'paid_amount', 'balance_amount', 'status')
    list_filter = ('status', 'fee_structure__academic_year', 'fee_structure__category')
    search_fields = ('invoice_number', 'student__admission_number', 'student__user__first_name', 'student__user__last_name')
    inlines = [PaymentInline]


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ('receipt_number', 'invoice', 'amount', 'payment_method', 'payment_date', 'transaction_reference', 'is_reversed')
    list_filter = ('payment_method', 'payment_date', 'is_reversed')
    search_fields = ('receipt_number', 'transaction_reference', 'invoice__invoice_number', 'invoice__student__admission_number')
    date_hierarchy = 'payment_date'
