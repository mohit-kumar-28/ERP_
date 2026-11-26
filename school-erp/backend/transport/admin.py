from django.contrib import admin
from .models import Vehicle, Driver, TransportRoute, TransportStop, StudentTransport


class TransportStopInline(admin.TabularInline):
    model = TransportStop
    extra = 1


@admin.register(Vehicle)
class VehicleAdmin(admin.ModelAdmin):
    list_display = ('registration_number', 'vehicle_type', 'capacity', 'is_active', 'insurance_expiry', 'fitness_expiry')
    list_filter = ('vehicle_type', 'is_active')
    search_fields = ('registration_number', 'make_model', 'driver_name')


@admin.register(Driver)
class DriverAdmin(admin.ModelAdmin):
    list_display = ('name', 'phone_number', 'license_number', 'license_expiry', 'assigned_vehicle', 'is_active')
    list_filter = ('is_active',)
    search_fields = ('name', 'phone_number', 'license_number')


@admin.register(TransportRoute)
class TransportRouteAdmin(admin.ModelAdmin):
    list_display = ('route_name', 'route_number', 'vehicle', 'driver', 'route_fee', 'status')
    list_filter = ('status', 'academic_year')
    search_fields = ('route_name', 'route_number', 'driver_name')
    inlines = [TransportStopInline]


@admin.register(TransportStop)
class TransportStopAdmin(admin.ModelAdmin):
    list_display = ('stop_name', 'route', 'stop_order', 'pickup_time', 'drop_time', 'transport_fee', 'is_active')
    list_filter = ('route', 'is_active')
    search_fields = ('stop_name', 'route__route_name')


@admin.register(StudentTransport)
class StudentTransportAdmin(admin.ModelAdmin):
    list_display = ('student', 'route', 'stop', 'academic_year', 'transport_fee', 'status', 'start_date')
    list_filter = ('academic_year', 'route', 'status')
    search_fields = ('student__admission_number', 'student__user__first_name', 'route__route_name')
