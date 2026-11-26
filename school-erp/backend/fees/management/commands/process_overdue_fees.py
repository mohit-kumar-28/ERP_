from datetime import timedelta
from decimal import Decimal
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from fees.models import FeeStructure, StudentInvoice
from fees.views import notify_student_and_parents


class Command(BaseCommand):
    help = 'Marks overdue fee invoices, applies configured late fees once, and sends deduplicated reminders.'

    def handle(self, *args, **options):
        today = timezone.localdate()
        upcoming_cutoff = today + timedelta(days=3)

        # 1. Process Overdue Invoices
        overdue_candidates = StudentInvoice.objects.select_related(
            'fee_structure', 'student__user'
        ).prefetch_related('student__student_parents__parent__user').filter(
            status__in=[StudentInvoice.Status.UNPAID, StudentInvoice.Status.PARTIAL, StudentInvoice.Status.OVERDUE],
            due_date__lt=today
        )

        overdue_updated = 0
        late_fees_applied = 0
        for inv in overdue_candidates:
            with transaction.atomic():
                fs = inv.fee_structure
                if not inv.late_fee_applied and fs.late_fee_type != FeeStructure.LateFeeType.NONE and fs.late_fee_value > 0:
                    if fs.late_fee_type == FeeStructure.LateFeeType.PERCENTAGE:
                        inv.late_fee = (inv.total_amount * fs.late_fee_value / Decimal('100.00')).quantize(Decimal('0.01'))
                    else:
                        inv.late_fee = fs.late_fee_value
                    inv.late_fee_applied = True
                    late_fees_applied += 1

                inv.save()
                overdue_updated += 1

                notify_student_and_parents(
                    student=inv.student,
                    title=f"Overdue Fee Alert: {inv.invoice_number}",
                    message=f"Fee '{fs.fee_name}' (Balance: ₹{inv.balance_amount}) was due on {inv.due_date.strftime('%d-%m-%Y')}.",
                    target_id=inv.id
                )

        # 2. Upcoming Due Reminders (within 3 days)
        upcoming = StudentInvoice.objects.select_related(
            'fee_structure', 'student__user'
        ).prefetch_related('student__student_parents__parent__user').filter(
            status__in=[StudentInvoice.Status.UNPAID, StudentInvoice.Status.PARTIAL],
            due_date__gte=today,
            due_date__lte=upcoming_cutoff
        )

        reminders_sent = 0
        for inv in upcoming:
            notify_student_and_parents(
                student=inv.student,
                title=f"Upcoming Fee Due: {inv.invoice_number}",
                message=f"Reminder: ₹{inv.balance_amount} for '{inv.fee_structure.fee_name}' is due on {inv.due_date.strftime('%d-%m-%Y')}.",
                target_id=inv.id
            )
            reminders_sent += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Processed {overdue_updated} overdue invoices ({late_fees_applied} late fees applied) and sent {reminders_sent} upcoming reminders."
            )
        )
