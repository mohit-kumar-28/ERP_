import csv
from decimal import Decimal
from django.db import transaction
from django.db.models import Count, Q
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import viewsets, permissions, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.models import User
from accounts.permissions import IsPrincipal
from academics.models import AcademicYear
from students.models import Student
from fees.models import FeeStructure, StudentInvoice
from notifications.models import Notification
from notifications.utils import create_user_notification
from reports.models import AuditLog

from .models import Vehicle, Driver, TransportRoute, TransportStop, StudentTransport
from .serializers import (
    VehicleSerializer,
    DriverSerializer,
    TransportRouteSerializer,
    TransportStopSerializer,
    StudentTransportSerializer,
    BulkTransportAllocateSerializer,
)


def notify_transport_update(student, title, message, target_id=None):
    create_user_notification(
        user=student.user,
        title=title,
        message=message,
        notification_type=Notification.NotificationType.GENERAL,
        related_object_id=target_id,
        target_url='/student/transport',
    )
    for sp in student.student_parents.select_related('parent__user').all():
        create_user_notification(
            user=sp.parent.user,
            title=title,
            message=message,
            notification_type=Notification.NotificationType.GENERAL,
            related_object_id=target_id,
            target_url='/parent/transport',
        )


class TransportPermission(permissions.BasePermission):
    """
    - Principal: Full access school-wide.
    - Teacher: Denied (403 Forbidden) from transport administration.
    - Student & Parent: Safe read-only access to scoped allocations.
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


class VehicleViewSet(viewsets.ModelViewSet):
    queryset = Vehicle.objects.all()
    serializer_class = VehicleSerializer
    permission_classes = [IsPrincipal]
    filter_backends = [filters.SearchFilter]
    search_fields = ['registration_number', 'make_model', 'driver_name']

    def perform_create(self, serializer):
        obj = serializer.save()
        AuditLog.objects.create(actor=self.request.user, action='VEHICLE_CREATED', model_name='Vehicle', object_id=str(obj.id), description=f"Created vehicle {obj.registration_number}")

    def perform_update(self, serializer):
        obj = serializer.save()
        AuditLog.objects.create(actor=self.request.user, action='VEHICLE_UPDATED', model_name='Vehicle', object_id=str(obj.id), description=f"Updated vehicle {obj.registration_number}")


class DriverViewSet(viewsets.ModelViewSet):
    queryset = Driver.objects.select_related('assigned_vehicle').all()
    serializer_class = DriverSerializer
    permission_classes = [IsPrincipal]
    filter_backends = [filters.SearchFilter]
    search_fields = ['name', 'phone_number', 'license_number']

    def perform_create(self, serializer):
        obj = serializer.save()
        AuditLog.objects.create(actor=self.request.user, action='DRIVER_CREATED', model_name='Driver', object_id=str(obj.id), description=f"Created driver {obj.name}")

    def perform_update(self, serializer):
        obj = serializer.save()
        AuditLog.objects.create(actor=self.request.user, action='DRIVER_UPDATED', model_name='Driver', object_id=str(obj.id), description=f"Updated driver {obj.name}")


class TransportRouteViewSet(viewsets.ModelViewSet):
    serializer_class = TransportRouteSerializer
    permission_classes = [TransportPermission]
    filter_backends = [filters.SearchFilter]
    search_fields = ['route_name', 'route_number', 'driver_name', 'vehicle__registration_number']

    def get_queryset(self):
        qs = TransportRoute.objects.select_related('vehicle', 'driver', 'academic_year').prefetch_related('stops', 'student_allocations').all()
        status_p = self.request.query_params.get('status')
        if status_p:
            qs = qs.filter(status=status_p.upper())
        return qs

    def perform_create(self, serializer):
        obj = serializer.save()
        AuditLog.objects.create(actor=self.request.user, action='ROUTE_CREATED', model_name='TransportRoute', object_id=str(obj.id), description=f"Created route {obj.route_name}")

    def perform_update(self, serializer):
        obj = serializer.save()
        AuditLog.objects.create(actor=self.request.user, action='ROUTE_UPDATED', model_name='TransportRoute', object_id=str(obj.id), description=f"Updated route {obj.route_name}")

    @action(detail=True, methods=['get'], url_path='student-list', permission_classes=[IsPrincipal])
    def student_list(self, request, pk=None):
        route = self.get_object()
        allocations = StudentTransport.objects.filter(route=route, status='ACTIVE').select_related(
            'student__user', 'student__class_section', 'stop', 'drop_stop'
        ).prefetch_related('student__student_parents__parent__user').order_by('stop__stop_order', 'student__admission_number')

        rows = []
        for a in allocations:
            primary_parent = a.student.student_parents.first()
            rows.append({
                'allocation_id': a.id,
                'admission_number': a.student.admission_number,
                'student_name': a.student.user.get_full_name(),
                'class_section': str(a.student.class_section) if a.student.class_section else 'N/A',
                'stop_name': a.stop.stop_name,
                'pickup_time': a.stop.pickup_time.strftime('%H:%M'),
                'drop_stop_name': a.drop_stop.stop_name if a.drop_stop else a.stop.stop_name,
                'parent_name': primary_parent.parent.user.get_full_name() if primary_parent else 'N/A',
                'parent_phone': primary_parent.parent.phone_number if primary_parent else 'N/A',
            })

        return Response({
            'route_id': route.id,
            'route_name': route.route_name,
            'vehicle': route.vehicle.registration_number if route.vehicle else 'Unassigned',
            'capacity': route.vehicle.capacity if route.vehicle else 0,
            'occupied': len(rows),
            'students': rows,
        })


class TransportStopViewSet(viewsets.ModelViewSet):
    serializer_class = TransportStopSerializer
    permission_classes = [TransportPermission]

    def get_queryset(self):
        qs = TransportStop.objects.select_related('route').all()
        route_id = self.request.query_params.get('route')
        if route_id:
            qs = qs.filter(route_id=route_id)
        return qs

    def perform_create(self, serializer):
        obj = serializer.save()
        AuditLog.objects.create(actor=self.request.user, action='STOP_CREATED', model_name='TransportStop', object_id=str(obj.id), description=f"Added stop {obj.stop_name} to {obj.route.route_name}")


class StudentTransportViewSet(viewsets.ModelViewSet):
    serializer_class = StudentTransportSerializer
    permission_classes = [TransportPermission]
    filter_backends = [filters.SearchFilter]
    search_fields = ['student__admission_number', 'student__user__first_name', 'route__route_name', 'stop__stop_name']

    def get_queryset(self):
        user = self.request.user
        qs = StudentTransport.objects.select_related(
            'student__user',
            'student__class_section',
            'route__vehicle',
            'route__driver',
            'stop',
            'drop_stop',
            'academic_year',
        ).all()

        route_id = self.request.query_params.get('route')
        if route_id:
            qs = qs.filter(route_id=route_id)
        status_p = self.request.query_params.get('status')
        if status_p:
            qs = qs.filter(status=status_p.upper())
        ay_id = self.request.query_params.get('academic_year')
        if ay_id:
            qs = qs.filter(academic_year_id=ay_id)

        if user.role == User.Role.PRINCIPAL or user.is_superuser:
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

    def perform_create(self, serializer):
        route = serializer.validated_data['route']
        stop = serializer.validated_data['stop']
        fee = serializer.validated_data.get('transport_fee')
        if not fee or fee == Decimal('0.00'):
            fee = stop.transport_fee if stop.transport_fee > 0 else route.route_fee

        obj = serializer.save(transport_fee=fee)
        notify_transport_update(
            obj.student,
            title=f"Transport Allocated: {obj.route.route_name}",
            message=f"Allocated to {obj.route.route_name}, Stop: {obj.stop.stop_name} (Pickup: {obj.stop.pickup_time.strftime('%H:%M')}).",
            target_id=obj.id
        )
        AuditLog.objects.create(
            actor=self.request.user,
            action='TRANSPORT_ALLOCATED',
            model_name='StudentTransport',
            object_id=str(obj.id),
            description=f"Allocated {obj.student.admission_number} to {obj.route.route_name} ({obj.stop.stop_name})"
        )

    @action(detail=False, methods=['post'], url_path='bulk-allocate', permission_classes=[IsPrincipal])
    def bulk_allocate(self, request):
        serializer = BulkTransportAllocateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        vdata = serializer.validated_data

        route = TransportRoute.objects.select_related('vehicle').filter(id=vdata['route_id'], status='ACTIVE').first()
        stop = TransportStop.objects.filter(id=vdata['stop_id'], route=route, is_active=True).first()
        ay = AcademicYear.objects.filter(id=vdata['academic_year_id']).first()

        if not route or not stop or not ay:
            return Response({'detail': 'Valid active route, stop, and academic year are required.'}, status=status.HTTP_400_BAD_REQUEST)

        students = Student.objects.filter(class_section_id=vdata['section_id'], status='ACTIVE').select_related('user').prefetch_related('student_parents__parent__user')
        if not students.exists():
            return Response({'detail': 'No active students found in the selected section.'}, status=status.HTTP_400_BAD_REQUEST)

        fee = vdata.get('transport_fee')
        if fee is None:
            fee = stop.transport_fee if stop.transport_fee > 0 else route.route_fee

        created_count = 0
        skipped_count = 0
        occupied = StudentTransport.objects.filter(route=route, status='ACTIVE').count()

        with transaction.atomic():
            for stu in students:
                if StudentTransport.objects.filter(student=stu, academic_year=ay, status='ACTIVE').exists():
                    skipped_count += 1
                    continue
                if route.vehicle and occupied >= route.vehicle.capacity:
                    return Response(
                        {'detail': f'Vehicle capacity ({route.vehicle.capacity} seats) exceeded during bulk allocation.'},
                        status=status.HTTP_400_BAD_REQUEST
                    )

                alloc = StudentTransport.objects.create(
                    student=stu,
                    route=route,
                    stop=stop,
                    academic_year=ay,
                    transport_fee=fee,
                    start_date=vdata.get('start_date') or timezone.localdate(),
                    status=StudentTransport.Status.ACTIVE,
                )
                occupied += 1
                created_count += 1
                notify_transport_update(
                    stu,
                    title=f"Transport Allocated: {route.route_name}",
                    message=f"Allocated to {route.route_name}, Stop: {stop.stop_name}.",
                    target_id=alloc.id
                )

            AuditLog.objects.create(
                actor=request.user,
                action='TRANSPORT_BULK_ALLOCATED',
                model_name='StudentTransport',
                object_id=str(route.id),
                description=f"Bulk allocated {created_count} students to {route.route_name}; skipped {skipped_count}."
            )

        return Response({'detail': f'Allocated {created_count} students ({skipped_count} skipped).', 'created_count': created_count}, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'], url_path='change-route', permission_classes=[IsPrincipal])
    def change_route(self, request, pk=None):
        """
        Preserves historical allocation as INACTIVE and creates a new ACTIVE allocation.
        """
        old_alloc = self.get_object()
        new_route_id = request.data.get('route_id')
        new_stop_id = request.data.get('stop_id')
        new_fee = request.data.get('transport_fee')

        new_route = TransportRoute.objects.select_related('vehicle').filter(id=new_route_id, status='ACTIVE').first()
        new_stop = TransportStop.objects.filter(id=new_stop_id, route=new_route, is_active=True).first()
        if not new_route or not new_stop:
            return Response({'detail': 'Valid active route and stop are required.'}, status=status.HTTP_400_BAD_REQUEST)

        if new_route.vehicle:
            occupied = StudentTransport.objects.filter(route=new_route, status='ACTIVE').exclude(student=old_alloc.student).count()
            if occupied >= new_route.vehicle.capacity:
                return Response({'detail': f'Target vehicle capacity ({new_route.vehicle.capacity}) reached.'}, status=status.HTTP_400_BAD_REQUEST)

        fee = Decimal(str(new_fee)) if new_fee is not None else (new_stop.transport_fee if new_stop.transport_fee > 0 else new_route.route_fee)

        with transaction.atomic():
            old_alloc.status = StudentTransport.Status.INACTIVE
            old_alloc.end_date = timezone.localdate()
            old_alloc.save()

            new_alloc = StudentTransport.objects.create(
                student=old_alloc.student,
                route=new_route,
                stop=new_stop,
                academic_year=old_alloc.academic_year,
                transport_fee=fee,
                start_date=timezone.localdate(),
                status=StudentTransport.Status.ACTIVE,
            )

            notify_transport_update(
                old_alloc.student,
                title=f"Transport Route Updated: {new_route.route_name}",
                message=f"Your transport route has been changed to {new_route.route_name} (Stop: {new_stop.stop_name}).",
                target_id=new_alloc.id
            )
            AuditLog.objects.create(
                actor=request.user,
                action='TRANSPORT_ROUTE_CHANGED',
                model_name='StudentTransport',
                object_id=str(new_alloc.id),
                description=f"Changed {old_alloc.student.admission_number} from {old_alloc.route.route_name} to {new_route.route_name}"
            )

        return Response(StudentTransportSerializer(new_alloc).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'], permission_classes=[IsPrincipal])
    def cancel(self, request, pk=None):
        alloc = self.get_object()
        reason = (request.data.get('reason') or 'Cancelled by administration').strip()
        with transaction.atomic():
            alloc.status = StudentTransport.Status.CANCELLED
            alloc.end_date = timezone.localdate()
            alloc.cancellation_reason = reason
            alloc.save()

            notify_transport_update(
                alloc.student,
                title='Transport Service Cancelled',
                message=f"Transport allocation on {alloc.route.route_name} has been cancelled. Reason: {reason}",
                target_id=alloc.id
            )
            AuditLog.objects.create(
                actor=request.user,
                action='TRANSPORT_CANCELLED',
                model_name='StudentTransport',
                object_id=str(alloc.id),
                description=f"Cancelled transport for {alloc.student.admission_number}. Reason: {reason}"
            )
        return Response(StudentTransportSerializer(alloc).data)

    @action(detail=True, methods=['post'], url_path='generate-invoice', permission_classes=[IsPrincipal])
    def generate_invoice(self, request, pk=None):
        """
        Integrates with Phase 11 Fee Management System using FeeStructure(category='TRANSPORT').
        Prevents duplicate invoices for the same billing period.
        """
        alloc = self.get_object()
        if alloc.status != StudentTransport.Status.ACTIVE:
            return Response({'detail': 'Can only generate invoices for active transport allocations.'}, status=status.HTTP_400_BAD_REQUEST)
        if alloc.transport_fee <= 0:
            return Response({'detail': 'Transport fee must be greater than ₹0 to generate an invoice.'}, status=status.HTTP_400_BAD_REQUEST)
        if not alloc.student.class_section:
            return Response({'detail': 'Student must be assigned to a class to generate a fee invoice.'}, status=status.HTTP_400_BAD_REQUEST)

        billing_period = (request.data.get('billing_period') or 'Annual').strip()
        due_date = request.data.get('due_date') or (timezone.localdate() + timezone.timedelta(days=15))

        with transaction.atomic():
            fs, _ = FeeStructure.objects.get_or_create(
                academic_year=alloc.academic_year,
                academic_class=alloc.student.class_section.academic_class,
                fee_name=f"Transport Fee - {alloc.route.route_name}",
                defaults={
                    'category': FeeStructure.Category.TRANSPORT,
                    'frequency': FeeStructure.Frequency.QUARTERLY,
                    'amount': alloc.transport_fee,
                    'due_date': due_date,
                }
            )

            if StudentInvoice.objects.filter(student=alloc.student, fee_structure=fs, billing_period=billing_period).exists():
                return Response(
                    {'detail': f"Transport invoice for '{billing_period}' already exists for this student."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            inv = StudentInvoice.objects.create(
                student=alloc.student,
                fee_structure=fs,
                billing_period=billing_period,
                due_date=due_date,
                total_amount=alloc.transport_fee,
            )

            AuditLog.objects.create(
                actor=request.user,
                action='TRANSPORT_INVOICE_GENERATED',
                model_name='StudentInvoice',
                object_id=str(inv.id),
                description=f"Generated transport invoice {inv.invoice_number} (₹{inv.total_amount}) for {alloc.student.admission_number}"
            )

        return Response({'detail': f'Transport invoice {inv.invoice_number} generated.', 'invoice_id': inv.id, 'invoice_number': inv.invoice_number}, status=status.HTTP_201_CREATED)


class TransportReportViewSet(viewsets.ViewSet):
    permission_classes = [IsPrincipal]

    @action(detail=False, methods=['get'])
    def summary(self, request):
        active_vehicles = Vehicle.objects.filter(is_active=True).count()
        active_routes = TransportRoute.objects.filter(status='ACTIVE').count()
        active_allocs = StudentTransport.objects.filter(status='ACTIVE')
        total_students = active_allocs.count()

        route_stats = []
        for r in TransportRoute.objects.select_related('vehicle').all():
            occ = r.student_allocations.filter(status='ACTIVE').count()
            cap = r.vehicle.capacity if r.vehicle else 0
            util = round((occ / cap) * 100, 1) if cap > 0 else 0.0
            route_stats.append({
                'route_id': r.id,
                'route_name': r.route_name,
                'vehicle': r.vehicle.registration_number if r.vehicle else 'Unassigned',
                'capacity': cap,
                'occupied': occ,
                'utilization_percentage': util,
            })

        return Response({
            'active_vehicles': active_vehicles,
            'active_routes': active_routes,
            'total_students_using_transport': total_students,
            'route_stats': route_stats,
        })

    @action(detail=False, methods=['get'], url_path='export-csv')
    def export_csv(self, request):
        allocs = StudentTransport.objects.filter(status='ACTIVE').select_related(
            'student__user', 'student__class_section', 'route__vehicle', 'stop'
        )
        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = 'attachment; filename="transport_allocations.csv"'
        writer = csv.writer(response)
        writer.writerow(['Admission No', 'Student Name', 'Class & Section', 'Route', 'Vehicle', 'Pickup Stop', 'Pickup Time', 'Fee (INR)', 'Status'])
        for a in allocs:
            writer.writerow([
                a.student.admission_number,
                a.student.user.get_full_name(),
                str(a.student.class_section) if a.student.class_section else 'N/A',
                a.route.route_name,
                a.route.vehicle.registration_number if a.route.vehicle else 'N/A',
                a.stop.stop_name,
                a.stop.pickup_time.strftime('%H:%M'),
                a.transport_fee,
                a.status,
            ])
        return response
