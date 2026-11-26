from decimal import Decimal
from django.db import models
from django.core.exceptions import ValidationError
from django.utils import timezone
from django.utils.translation import gettext_lazy as _


class Vehicle(models.Model):
    class VehicleType(models.TextChoices):
        BUS = 'BUS', _('Bus')
        MINI_BUS = 'MINI_BUS', _('Mini Bus')
        VAN = 'VAN', _('Van')
        OTHER = 'OTHER', _('Other')

    registration_number = models.CharField(max_length=50, unique=True, db_index=True)
    vehicle_type = models.CharField(max_length=50, choices=VehicleType.choices, default=VehicleType.BUS)
    capacity = models.PositiveIntegerField(help_text=_('Maximum seating capacity.'))
    make_model = models.CharField(max_length=150, blank=True, null=True)
    driver_name = models.CharField(max_length=100, blank=True, null=True)
    driver_phone = models.CharField(max_length=20, blank=True, null=True)
    helper_name = models.CharField(max_length=100, blank=True, null=True)
    helper_phone = models.CharField(max_length=20, blank=True, null=True)
    insurance_expiry = models.DateField(null=True, blank=True)
    fitness_expiry = models.DateField(null=True, blank=True)
    permit_expiry = models.DateField(null=True, blank=True)
    pollution_expiry = models.DateField(null=True, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    notes = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _('Vehicle')
        verbose_name_plural = _('Vehicles')
        ordering = ['registration_number']

    def __str__(self):
        return f"{self.registration_number} ({self.get_vehicle_type_display()} - Cap: {self.capacity})"

    def clean(self):
        if self.capacity is not None and self.capacity <= 0:
            raise ValidationError({'capacity': _('Seating capacity must be greater than zero.')})


class Driver(models.Model):
    name = models.CharField(max_length=150)
    phone_number = models.CharField(max_length=20)
    address = models.TextField(blank=True, null=True)
    license_number = models.CharField(max_length=60, unique=True, db_index=True)
    license_expiry = models.DateField()
    assigned_vehicle = models.OneToOneField(
        Vehicle,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='driver_profile'
    )
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _('Driver')
        verbose_name_plural = _('Drivers')
        ordering = ['name']

    def __str__(self):
        return f"{self.name} ({self.license_number})"


class TransportRoute(models.Model):
    class Status(models.TextChoices):
        ACTIVE = 'ACTIVE', _('Active')
        INACTIVE = 'INACTIVE', _('Inactive')

    route_name = models.CharField(max_length=150, unique=True)
    route_number = models.CharField(max_length=50, blank=True, null=True)
    description = models.TextField(blank=True, null=True)
    vehicle = models.ForeignKey(
        Vehicle,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='routes'
    )
    driver = models.ForeignKey(
        Driver,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='routes'
    )
    driver_name = models.CharField(max_length=100, blank=True, default='')
    driver_phone = models.CharField(max_length=20, blank=True, default='')
    academic_year = models.ForeignKey(
        'academics.AcademicYear',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='transport_routes'
    )
    route_fee = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    start_time = models.TimeField(null=True, blank=True)
    end_time = models.TimeField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE, db_index=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _('Transport Route')
        verbose_name_plural = _('Transport Routes')
        ordering = ['route_name']

    def __str__(self):
        return f"{self.route_name} ({self.get_status_display()})"

    def save(self, *args, **kwargs):
        if self.driver:
            self.driver_name = self.driver.name
            self.driver_phone = self.driver.phone_number
        super().save(*args, **kwargs)


class TransportStop(models.Model):
    route = models.ForeignKey(
        TransportRoute,
        on_delete=models.CASCADE,
        related_name='stops'
    )
    stop_name = models.CharField(max_length=150)
    address = models.CharField(max_length=255, blank=True, null=True)
    stop_order = models.PositiveIntegerField(default=1)
    pickup_time = models.TimeField()
    drop_time = models.TimeField()
    transport_fee = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        verbose_name = _('Transport Stop')
        verbose_name_plural = _('Transport Stops')
        unique_together = ('route', 'stop_name')
        ordering = ['route', 'stop_order', 'pickup_time']

    def __str__(self):
        return f"{self.route.route_name} -> #{self.stop_order} {self.stop_name} (Pickup: {self.pickup_time})"


class StudentTransport(models.Model):
    class Status(models.TextChoices):
        ACTIVE = 'ACTIVE', _('Active')
        INACTIVE = 'INACTIVE', _('Inactive')
        CANCELLED = 'CANCELLED', _('Cancelled')

    student = models.ForeignKey(
        'students.Student',
        on_delete=models.CASCADE,
        related_name='transport_allocations'
    )
    route = models.ForeignKey(
        TransportRoute,
        on_delete=models.CASCADE,
        related_name='student_allocations'
    )
    stop = models.ForeignKey(
        TransportStop,
        on_delete=models.CASCADE,
        related_name='student_allocations'
    )
    drop_stop = models.ForeignKey(
        TransportStop,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='drop_allocations'
    )
    academic_year = models.ForeignKey(
        'academics.AcademicYear',
        on_delete=models.CASCADE,
        related_name='transport_allocations'
    )
    transport_fee = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    start_date = models.DateField(default=timezone.localdate)
    end_date = models.DateField(null=True, blank=True)
    effective_from = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE, db_index=True)
    cancellation_reason = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _('Student Transport Allocation')
        verbose_name_plural = _('Student Transport Allocations')
        constraints = [
            models.UniqueConstraint(
                fields=['student', 'academic_year'],
                condition=models.Q(status='ACTIVE'),
                name='unique_active_student_transport_per_year'
            )
        ]
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.student} -> {self.route.route_name} ({self.stop.stop_name}) [{self.status}]"
