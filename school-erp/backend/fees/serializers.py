from decimal import Decimal
from rest_framework import serializers
from .models import FeeStructure, StudentInvoice, Payment


class FeeStructureSerializer(serializers.ModelSerializer):
    academic_year_name = serializers.CharField(source='academic_year.name', read_only=True)
    academic_class_name = serializers.CharField(source='academic_class.name', read_only=True)
    category_display = serializers.CharField(source='get_category_display', read_only=True)
    frequency_display = serializers.CharField(source='get_frequency_display', read_only=True)
    late_fee_type_display = serializers.CharField(source='get_late_fee_type_display', read_only=True)

    class Meta:
        model = FeeStructure
        fields = [
            'id',
            'academic_year',
            'academic_year_name',
            'academic_class',
            'academic_class_name',
            'fee_name',
            'description',
            'category',
            'category_display',
            'frequency',
            'frequency_display',
            'amount',
            'due_date',
            'late_fee_type',
            'late_fee_type_display',
            'late_fee_value',
            'is_active',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def validate(self, attrs):
        amount = attrs.get('amount', self.instance.amount if self.instance else None)
        late_fee_type = attrs.get('late_fee_type', self.instance.late_fee_type if self.instance else FeeStructure.LateFeeType.NONE)
        late_fee_value = attrs.get('late_fee_value', self.instance.late_fee_value if self.instance else Decimal('0.00'))

        if amount is not None and amount <= 0:
            raise serializers.ValidationError({'amount': 'Fee amount must be greater than zero.'})
        if late_fee_value is not None and late_fee_value < 0:
            raise serializers.ValidationError({'late_fee_value': 'Late fee value cannot be negative.'})
        if late_fee_type == FeeStructure.LateFeeType.PERCENTAGE and late_fee_value > 100:
            raise serializers.ValidationError({'late_fee_value': 'Percentage late fee cannot exceed 100%.'})
        return attrs


class PaymentSerializer(serializers.ModelSerializer):
    invoice_number = serializers.CharField(source='invoice.invoice_number', read_only=True)
    student_name = serializers.SerializerMethodField()
    admission_number = serializers.CharField(source='invoice.student.admission_number', read_only=True)
    class_section_name = serializers.SerializerMethodField()
    fee_name = serializers.CharField(source='invoice.fee_structure.fee_name', read_only=True)
    payment_method_display = serializers.CharField(source='get_payment_method_display', read_only=True)
    recorded_by_name = serializers.SerializerMethodField()
    remaining_balance = serializers.DecimalField(source='invoice.balance_amount', max_digits=10, decimal_places=2, read_only=True)

    class Meta:
        model = Payment
        fields = [
            'id',
            'invoice',
            'invoice_number',
            'student_name',
            'admission_number',
            'class_section_name',
            'fee_name',
            'amount',
            'payment_date',
            'payment_method',
            'payment_method_display',
            'transaction_reference',
            'receipt_number',
            'notes',
            'recorded_by',
            'recorded_by_name',
            'remaining_balance',
            'is_reversed',
            'reversal_reason',
            'reversed_at',
            'created_at',
        ]
        read_only_fields = [
            'id',
            'receipt_number',
            'recorded_by',
            'is_reversed',
            'reversal_reason',
            'reversed_at',
            'created_at',
        ]

    def get_student_name(self, obj):
        return obj.invoice.student.user.get_full_name() or obj.invoice.student.user.username

    def get_class_section_name(self, obj):
        return str(obj.invoice.student.class_section) if obj.invoice.student.class_section else 'N/A'

    def get_recorded_by_name(self, obj):
        if obj.recorded_by:
            return obj.recorded_by.get_full_name() or obj.recorded_by.username
        return 'Administration'

    def validate(self, attrs):
        invoice = attrs.get('invoice')
        amount = attrs.get('amount')
        ref = (attrs.get('transaction_reference') or '').strip()

        if amount is not None and amount <= 0:
            raise serializers.ValidationError({'amount': 'Payment amount must be greater than zero.'})

        if invoice:
            if invoice.status == StudentInvoice.Status.CANCELLED:
                raise serializers.ValidationError({'invoice': 'Cannot record payment on a cancelled invoice.'})
            if amount is not None and amount > invoice.balance_amount:
                raise serializers.ValidationError({
                    'amount': f'Payment amount (₹{amount}) exceeds outstanding balance (₹{invoice.balance_amount}).'
                })

        if ref:
            if Payment.objects.filter(transaction_reference__iexact=ref, is_reversed=False).exists():
                raise serializers.ValidationError({
                    'transaction_reference': f"Duplicate payment reference '{ref}' already exists."
                })

        return attrs


class StudentInvoiceSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    admission_number = serializers.CharField(source='student.admission_number', read_only=True)
    class_name = serializers.SerializerMethodField()
    section_name = serializers.SerializerMethodField()
    class_section_name = serializers.SerializerMethodField()
    academic_year_name = serializers.CharField(source='fee_structure.academic_year.name', read_only=True)
    fee_name = serializers.CharField(source='fee_structure.fee_name', read_only=True)
    fee_category = serializers.CharField(source='fee_structure.category', read_only=True)
    fee_category_display = serializers.CharField(source='fee_structure.get_category_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    concession_type_display = serializers.CharField(source='get_concession_type_display', read_only=True)
    net_payable = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    payments = PaymentSerializer(many=True, read_only=True)

    class Meta:
        model = StudentInvoice
        fields = [
            'id',
            'invoice_number',
            'student',
            'student_name',
            'admission_number',
            'class_name',
            'section_name',
            'class_section_name',
            'academic_year_name',
            'fee_structure',
            'fee_name',
            'fee_category',
            'fee_category_display',
            'billing_period',
            'due_date',
            'total_amount',
            'discount',
            'late_fee',
            'late_fee_applied',
            'net_payable',
            'paid_amount',
            'balance_amount',
            'status',
            'status_display',
            'concession_type',
            'concession_type_display',
            'concession_reason',
            'concession_date',
            'cancellation_reason',
            'cancelled_at',
            'payments',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'invoice_number',
            'paid_amount',
            'balance_amount',
            'status',
            'late_fee_applied',
            'concession_date',
            'cancelled_at',
            'created_at',
            'updated_at',
        ]

    def get_student_name(self, obj):
        return obj.student.user.get_full_name() or obj.student.user.username

    def get_class_name(self, obj):
        if obj.student.class_section and obj.student.class_section.academic_class:
            return obj.student.class_section.academic_class.name
        return obj.fee_structure.academic_class.name

    def get_section_name(self, obj):
        return obj.student.class_section.name if obj.student.class_section else None

    def get_class_section_name(self, obj):
        return str(obj.student.class_section) if obj.student.class_section else obj.fee_structure.academic_class.name


class BulkInvoiceGenerateSerializer(serializers.Serializer):
    fee_structure_id = serializers.IntegerField(required=True)
    billing_period = serializers.CharField(max_length=50, default='Annual')
    section_id = serializers.IntegerField(required=False, allow_null=True)
    student_id = serializers.IntegerField(required=False, allow_null=True)
    due_date = serializers.DateField(required=False, allow_null=True)


class ApplyConcessionSerializer(serializers.Serializer):
    concession_type = serializers.ChoiceField(choices=StudentInvoice.ConcessionType.choices, required=True)
    value = serializers.DecimalField(max_digits=10, decimal_places=2, required=True)
    reason = serializers.CharField(required=True, min_length=3)


class CancelInvoiceSerializer(serializers.Serializer):
    reason = serializers.CharField(required=True, min_length=3)


class ReversePaymentSerializer(serializers.Serializer):
    reason = serializers.CharField(required=True, min_length=3)
