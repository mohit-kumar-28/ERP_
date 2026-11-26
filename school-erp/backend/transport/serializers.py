from datetime import timedelta
from decimal import Decimal
from django.db.models import Q
from django.utils import timezone
from rest_framework import serializers
from .models import Vehicle, Driver, TransportRoute, TransportStop, StudentTransport


class VehicleSerializer(serializers.ModelSerializer):
    vehicle_type_display = serializers.CharField(source='get_vehicle_type_display', read_only=True)
    document_warnings = serializers.SerializerMethodField()

    class Meta:
        model = Vehicle
        fields = [
            'id', 'registration_number', 'vehicle_type', 'vehicle_type_display',
            'capacity', 'make_model', 'driver_name', 'driver_phone',
            'helper_name', 'helper_phone', 'insurance_expiry', 'fitness_expiry',
            'permit_expiry', 'pollution_expiry', 'is_active', 'notes',
            'document_warnings', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_document_warnings(self, obj):
        today = timezone.localdate()
        soon = today + timedelta(days=30)
        warnings = []
        checks = [
            ('Insurance', obj.insurance_expiry),
            ('Fitness Certificate', obj.fitness_expiry),
            ('Permit', obj.permit_expiry),
            ('Pollution Certificate', obj.pollution_expiry),
        ]
        for label, dt in checks:
            if dt:
                if dt < today:
                    warnings.append(f"{label} expired on {dt.strftime('%d-%m-%Y')}")
                elif dt <= soon:
                    warnings.append(f"{label} expiring soon on {dt.strftime('%d-%m-%Y')}")
        return warnings

    def validate_capacity(self, value):
        if value <= 0:
            raise serializers.ValidationError('Vehicle seating capacity must be greater than zero.')
        return value


class DriverSerializer(serializers.ModelSerializer):
    assigned_vehicle_reg = serializers.CharField(source='assigned_vehicle.registration_number', read_only=True)
    is_license_expired = serializers.SerializerMethodField()

    class Meta:
        model = Driver
        fields = [
            'id', 'name', 'phone_number', 'address', 'license_number',
            'license_expiry', 'assigned_vehicle', 'assigned_vehicle_reg',
            'is_license_expired', 'is_active', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_is_license_expired(self, obj):
        return obj.license_expiry < timezone.localdate() if obj.license_expiry else False

    def validate_assigned_vehicle(self, value):
        if value and not value.is_active:
            raise serializers.ValidationError('Cannot assign a driver to an inactive vehicle.')
        return value


class TransportStopSerializer(serializers.ModelSerializer):
    route_name = serializers.CharField(source='route.route_name', read_only=True)
    student_count = serializers.SerializerMethodField()

    class Meta:
        model = TransportStop
        fields = [
            'id', 'route', 'route_name', 'stop_name', 'address', 'stop_order',
            'pickup_time', 'drop_time', 'transport_fee', 'is_active', 'student_count'
        ]

    def get_student_count(self, obj):
        return obj.student_allocations.filter(status='ACTIVE').count()

    def validate(self, attrs):
        route = attrs.get('route') or (self.instance.route if self.instance else None)
        stop_order = attrs.get('stop_order', self.instance.stop_order if self.instance else 1)
        fee = attrs.get('transport_fee', self.instance.transport_fee if self.instance else Decimal('0.00'))

        if fee is not None and fee < 0:
            raise serializers.ValidationError({'transport_fee': 'Transport fee cannot be negative.'})

        if route and stop_order:
            dup_qs = TransportStop.objects.filter(route=route, stop_order=stop_order)
            if self.instance:
                dup_qs = dup_qs.exclude(pk=self.instance.pk)
            if dup_qs.exists():
                raise serializers.ValidationError({'stop_order': f'Stop order #{stop_order} already exists on this route.'})

        return attrs


class TransportRouteSerializer(serializers.ModelSerializer):
    stops = TransportStopSerializer(many=True, read_only=True)
    vehicle_registration = serializers.CharField(source='vehicle.registration_number', read_only=True)
    vehicle_capacity = serializers.IntegerField(source='vehicle.capacity', read_only=True)
    driver_display_name = serializers.SerializerMethodField()
    driver_display_phone = serializers.SerializerMethodField()
    academic_year_name = serializers.CharField(source='academic_year.name', read_only=True)
    occupied_seats = serializers.SerializerMethodField()
    remaining_capacity = serializers.SerializerMethodField()

    class Meta:
        model = TransportRoute
        fields = [
            'id', 'route_name', 'route_number', 'description',
            'vehicle', 'vehicle_registration', 'vehicle_capacity',
            'driver', 'driver_name', 'driver_phone', 'driver_display_name', 'driver_display_phone',
            'academic_year', 'academic_year_name', 'route_fee',
            'start_time', 'end_time', 'status', 'occupied_seats', 'remaining_capacity',
            'stops', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_driver_display_name(self, obj):
        return obj.driver.name if obj.driver else obj.driver_name

    def get_driver_display_phone(self, obj):
        return obj.driver.phone_number if obj.driver else obj.driver_phone

    def get_occupied_seats(self, obj):
        return obj.student_allocations.filter(status='ACTIVE').count()

    def get_remaining_capacity(self, obj):
        if not obj.vehicle:
            return None
        return max(0, obj.vehicle.capacity - obj.student_allocations.filter(status='ACTIVE').count())

    def validate(self, attrs):
        vehicle = attrs.get('vehicle', self.instance.vehicle if self.instance else None)
        driver = attrs.get('driver', self.instance.driver if self.instance else None)
        status_val = attrs.get('status', self.instance.status if self.instance else TransportRoute.Status.ACTIVE)
        start_t = attrs.get('start_time', self.instance.start_time if self.instance else None)
        end_t = attrs.get('end_time', self.instance.end_time if self.instance else None)
        route_fee = attrs.get('route_fee', self.instance.route_fee if self.instance else Decimal('0.00'))

        if route_fee is not None and route_fee < 0:
            raise serializers.ValidationError({'route_fee': 'Route fee cannot be negative.'})
        if start_t and end_t and start_t >= end_t:
            raise serializers.ValidationError({'end_time': 'Route end time must be after start time.'})

        if status_val == TransportRoute.Status.ACTIVE:
            if vehicle and not vehicle.is_active:
                raise serializers.ValidationError({'vehicle': 'Cannot assign an inactive vehicle to an active route.'})
            if driver and not driver.is_active:
                raise serializers.ValidationError({'driver': 'Cannot assign an inactive driver to an active route.'})

            # Overlapping active route check for vehicle & driver
            active_qs = TransportRoute.objects.filter(status=TransportRoute.Status.ACTIVE)
            if self.instance:
                active_qs = active_qs.exclude(pk=self.instance.pk)
            if start_t and end_t:
                active_qs = active_qs.filter(
                    Q(start_time__isnull=True) | Q(end_time__isnull=True) |
                    Q(start_time__lt=end_t, end_time__gt=start_t)
                )

            if vehicle and active_qs.filter(vehicle=vehicle).exists():
                raise serializers.ValidationError({'vehicle': f'Vehicle {vehicle.registration_number} is already assigned to an overlapping active route.'})
            if driver and active_qs.filter(driver=driver).exists():
                raise serializers.ValidationError({'driver': f'Driver {driver.name} is already assigned to an overlapping active route.'})

        return attrs


class StudentTransportSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    admission_number = serializers.CharField(source='student.admission_number', read_only=True)
    class_section_name = serializers.SerializerMethodField()
    route_name = serializers.CharField(source='route.route_name', read_only=True)
    vehicle_registration = serializers.CharField(source='route.vehicle.registration_number', read_only=True)
    vehicle_type = serializers.CharField(source='route.vehicle.get_vehicle_type_display', read_only=True)
    stop_name = serializers.CharField(source='stop.stop_name', read_only=True)
    pickup_time = serializers.TimeField(source='stop.pickup_time', read_only=True)
    drop_stop_name = serializers.SerializerMethodField()
    drop_time = serializers.SerializerMethodField()
    academic_year_name = serializers.CharField(source='academic_year.name', read_only=True)
    driver_name = serializers.SerializerMethodField()
    driver_phone = serializers.SerializerMethodField()

    class Meta:
        model = StudentTransport
        fields = [
            'id', 'student', 'student_name', 'admission_number', 'class_section_name',
            'route', 'route_name', 'vehicle_registration', 'vehicle_type',
            'driver_name', 'driver_phone',
            'stop', 'stop_name', 'pickup_time',
            'drop_stop', 'drop_stop_name', 'drop_time',
            'academic_year', 'academic_year_name',
            'transport_fee', 'start_date', 'end_date', 'effective_from',
            'status', 'cancellation_reason', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_student_name(self, obj):
        return obj.student.user.get_full_name() or obj.student.user.username

    def get_class_section_name(self, obj):
        return str(obj.student.class_section) if obj.student.class_section else 'N/A'

    def get_drop_stop_name(self, obj):
        return obj.drop_stop.stop_name if obj.drop_stop else obj.stop.stop_name

    def get_drop_time(self, obj):
        return obj.drop_stop.drop_time if obj.drop_stop else obj.stop.drop_time

    def get_driver_name(self, obj):
        return obj.route.driver.name if obj.route.driver else obj.route.driver_name

    def get_driver_phone(self, obj):
        return obj.route.driver.phone_number if obj.route.driver else obj.route.driver_phone

    def validate(self, attrs):
        student = attrs.get('student') or (self.instance.student if self.instance else None)
        route = attrs.get('route') or (self.instance.route if self.instance else None)
        stop = attrs.get('stop') or (self.instance.stop if self.instance else None)
        drop_stop = attrs.get('drop_stop', self.instance.drop_stop if self.instance else None)
        ay = attrs.get('academic_year') or (self.instance.academic_year if self.instance else None)
        status_val = attrs.get('status', self.instance.status if self.instance else StudentTransport.Status.ACTIVE)
        fee = attrs.get('transport_fee', self.instance.transport_fee if self.instance else None)

        if fee is not None and fee < 0:
            raise serializers.ValidationError({'transport_fee': 'Transport fee cannot be negative.'})

        if route and stop and stop.route_id != route.id:
            raise serializers.ValidationError({'stop': 'Selected pickup stop does not belong to the selected route.'})
        if route and drop_stop and drop_stop.route_id != route.id:
            raise serializers.ValidationError({'drop_stop': 'Selected drop-off stop does not belong to the selected route.'})

        if not self.instance and stop and not stop.is_active:
            raise serializers.ValidationError({'stop': 'Cannot allocate students to an inactive stop.'})

        if status_val == StudentTransport.Status.ACTIVE and student and ay:
            dup_qs = StudentTransport.objects.filter(student=student, academic_year=ay, status='ACTIVE')
            if self.instance:
                dup_qs = dup_qs.exclude(pk=self.instance.pk)
            if dup_qs.exists():
                raise serializers.ValidationError('This student already has an active transport allocation for this academic year.')

            # Capacity check
            if route and route.vehicle:
                occupied_qs = StudentTransport.objects.filter(route=route, status='ACTIVE')
                if self.instance:
                    occupied_qs = occupied_qs.exclude(pk=self.instance.pk)
                if occupied_qs.count() >= route.vehicle.capacity:
                    raise serializers.ValidationError(
                        {'route': f'Vehicle capacity ({route.vehicle.capacity} seats) has been reached on route {route.route_name}.'}
                    )

        return attrs


class BulkTransportAllocateSerializer(serializers.Serializer):
    section_id = serializers.IntegerField(required=True)
    route_id = serializers.IntegerField(required=True)
    stop_id = serializers.IntegerField(required=True)
    academic_year_id = serializers.IntegerField(required=True)
    transport_fee = serializers.DecimalField(max_digits=10, decimal_places=2, required=False, allow_null=True)
    start_date = serializers.DateField(required=False)
