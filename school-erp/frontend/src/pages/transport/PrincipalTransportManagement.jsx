import React, { useState, useEffect } from 'react';
import {
  Bus,
  Plus,
  MapPin,
  Users,
  Download,
  AlertTriangle,
  Receipt,
  Repeat,
  Ban,
  Printer,
  UserCheck,
  AlertCircle,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import DataTable from '../../components/common/DataTable';
import SearchBar from '../../components/common/SearchBar';
import FilterDropdown from '../../components/common/FilterDropdown';
import { formatINR } from '../../components/fees/FeeStatusBadge';
import { formatIndianDate } from '../../components/homework/DeadlineIndicator';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Card from '../../components/common/Card';
import { transportService } from '../../services/transportService';
import { academicService, studentService } from '../../services/academicService';

export default function PrincipalTransportManagement() {
  const [activeTab, setActiveTab] = useState('allocations'); // allocations | routes | vehicles | drivers
  const [loading, setLoading] = useState(true);

  const [summary, setSummary] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [students, setStudents] = useState([]);
  const [sections, setSections] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [routeFilter, setRouteFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ACTIVE');

  // Modals
  const [isVehicleModalOpen, setIsVehicleModalOpen] = useState(false);
  const [isDriverModalOpen, setIsDriverModalOpen] = useState(false);
  const [isRouteModalOpen, setIsRouteModalOpen] = useState(false);
  const [isStopModalOpen, setIsStopModalOpen] = useState(false);
  const [isAllocModalOpen, setIsAllocModalOpen] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [routeRoster, setRouteRoster] = useState(null);

  const [formError, setFormError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Forms
  const [vehicleForm, setVehicleForm] = useState({
    registration_number: '', vehicle_type: 'BUS', capacity: '40', make_model: '',
    insurance_expiry: '', fitness_expiry: '', is_active: true,
  });
  const [driverForm, setDriverForm] = useState({
    name: '', phone_number: '', license_number: '', license_expiry: '', assigned_vehicle: '', is_active: true,
  });
  const [routeForm, setRouteForm] = useState({
    route_name: '', route_number: '', vehicle: '', driver: '', academic_year: '', route_fee: '2500', status: 'ACTIVE',
  });
  const [stopForm, setStopForm] = useState({
    route: '', stop_name: '', address: '', stop_order: '1', pickup_time: '07:45', drop_time: '15:30', transport_fee: '2500',
  });
  const [allocForm, setAllocForm] = useState({
    student: '', route: '', stop: '', academic_year: '', transport_fee: '',
  });
  const [bulkForm, setBulkForm] = useState({
    section_id: '', route_id: '', stop_id: '', academic_year_id: '',
  });

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 4500);
  };

  useEffect(() => {
    Promise.all([
      academicService.getYears(),
      academicService.getSections({ page_size: 100 }),
      studentService.getAll({ status: 'ACTIVE', page_size: 200 }),
    ])
      .then(([yrRes, secRes, stuRes]) => {
        const yrs = yrRes.results || yrRes;
        setAcademicYears(yrs);
        setSections(secRes.results || secRes);
        setStudents(stuRes.results || stuRes);
        const activeYr = yrs.find((y) => y.is_active);
        if (activeYr) {
          setRouteForm((p) => ({ ...p, academic_year: activeYr.id }));
          setAllocForm((p) => ({ ...p, academic_year: activeYr.id }));
          setBulkForm((p) => ({ ...p, academic_year_id: activeYr.id }));
        }
      })
      .catch(() => {});
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [sumRes, vRes, dRes, rRes, aRes] = await Promise.all([
        transportService.getSummary(),
        transportService.getVehicles(),
        transportService.getDrivers(),
        transportService.getRoutes(),
        transportService.getAllocations({
          search: searchQuery || undefined,
          route: routeFilter || undefined,
          status: statusFilter || undefined,
        }),
      ]);
      setSummary(sumRes);
      setVehicles(vRes.results || vRes);
      setDrivers(dRes.results || dRes);
      setRoutes(rRes.results || rRes);
      setAllocations(aRes.results || aRes);
    } catch (err) {
      showToast('Failed to load transport data.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [searchQuery, routeFilter, statusFilter]);

  const handleSaveVehicle = async (e) => {
    e.preventDefault();
    setFormError('');
    setActionLoading(true);
    try {
      await transportService.createVehicle({
        ...vehicleForm,
        insurance_expiry: vehicleForm.insurance_expiry || null,
        fitness_expiry: vehicleForm.fitness_expiry || null,
      });
      showToast('Vehicle registered successfully.');
      setIsVehicleModalOpen(false);
      loadData();
    } catch (err) {
      setFormError(JSON.stringify(err.response?.data || 'Invalid vehicle fields.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveDriver = async (e) => {
    e.preventDefault();
    setFormError('');
    setActionLoading(true);
    try {
      await transportService.createDriver({
        ...driverForm,
        assigned_vehicle: driverForm.assigned_vehicle ? Number(driverForm.assigned_vehicle) : null,
      });
      showToast('Driver profile saved.');
      setIsDriverModalOpen(false);
      loadData();
    } catch (err) {
      setFormError(JSON.stringify(err.response?.data || 'Invalid driver fields.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveRoute = async (e) => {
    e.preventDefault();
    setFormError('');
    setActionLoading(true);
    try {
      await transportService.createRoute({
        ...routeForm,
        vehicle: routeForm.vehicle ? Number(routeForm.vehicle) : null,
        driver: routeForm.driver ? Number(routeForm.driver) : null,
        academic_year: routeForm.academic_year ? Number(routeForm.academic_year) : null,
      });
      showToast('Transport route created.');
      setIsRouteModalOpen(false);
      loadData();
    } catch (err) {
      setFormError(JSON.stringify(err.response?.data || 'Route conflict or invalid fields.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveStop = async (e) => {
    e.preventDefault();
    setFormError('');
    setActionLoading(true);
    try {
      await transportService.createStop({
        ...stopForm,
        route: Number(stopForm.route),
        stop_order: Number(stopForm.stop_order),
      });
      showToast('Stop added to route.');
      setIsStopModalOpen(false);
      loadData();
    } catch (err) {
      setFormError(JSON.stringify(err.response?.data || 'Invalid stop details.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveAlloc = async (e) => {
    e.preventDefault();
    setFormError('');
    setActionLoading(true);
    try {
      await transportService.createAllocation({
        student: Number(allocForm.student),
        route: Number(allocForm.route),
        stop: Number(allocForm.stop),
        academic_year: Number(allocForm.academic_year),
        transport_fee: allocForm.transport_fee || undefined,
      });
      showToast('Student allocated to transport route.');
      setIsAllocModalOpen(false);
      loadData();
    } catch (err) {
      setFormError(JSON.stringify(err.response?.data || 'Allocation failed.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleBulkAlloc = async (e) => {
    e.preventDefault();
    setFormError('');
    setActionLoading(true);
    try {
      const res = await transportService.bulkAllocate({
        section_id: Number(bulkForm.section_id),
        route_id: Number(bulkForm.route_id),
        stop_id: Number(bulkForm.stop_id),
        academic_year_id: Number(bulkForm.academic_year_id),
      });
      showToast(res.detail);
      setIsBulkModalOpen(false);
      loadData();
    } catch (err) {
      setFormError(err.response?.data?.detail || 'Bulk allocation failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const selectedRouteForAlloc = routes.find((r) => r.id === Number(allocForm.route));
  const selectedRouteForBulk = routes.find((r) => r.id === Number(bulkForm.route_id));

  const allocationColumns = [
    {
      key: 'student_name',
      label: 'Student',
      render: (v, r) => (
        <div>
          <div className="font-semibold text-sm text-[#1E293B]">{v}</div>
          <div className="text-xs text-[#64748B]">{r.admission_number} • {r.class_section_name}</div>
        </div>
      ),
    },
    {
      key: 'route_name',
      label: 'Route & Vehicle',
      render: (v, r) => (
        <div>
          <div className="font-semibold text-xs text-[#17365D]">{v}</div>
          <div className="text-[11px] text-[#64748B]">{r.vehicle_registration || 'No Vehicle'}</div>
        </div>
      ),
    },
    {
      key: 'stop_name',
      label: 'Stop & Timing',
      render: (v, r) => (
        <div>
          <div className="text-xs font-medium text-[#1E293B]">{v}</div>
          <div className="text-[11px] text-[#64748B] font-mono">Pickup: {r.pickup_time}</div>
        </div>
      ),
    },
    { key: 'transport_fee', label: 'Fee', render: (v) => <span className="font-mono text-xs font-bold">{formatINR(v)}</span> },
    {
      key: 'status',
      label: 'Status',
      render: (v) => (
        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${v === 'ACTIVE' ? 'bg-green-50 text-[#16A34A]' : 'bg-slate-100 text-[#64748B]'}`}>
          {v}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      cellClassName: 'text-right',
      render: (_, row) =>
        row.status === 'ACTIVE' && (
          <div className="flex items-center justify-end gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              icon={Receipt}
              onClick={async () => {
                try {
                  const res = await transportService.generateInvoice(row.id, { billing_period: 'Annual' });
                  showToast(res.detail);
                } catch (err) {
                  showToast(err.response?.data?.detail || 'Failed to generate invoice.', 'error');
                }
              }}
            >
              Bill Fee
            </Button>
            <button
              type="button"
              onClick={async () => {
                await transportService.cancelAllocation(row.id, 'Cancelled by Principal');
                showToast('Transport allocation cancelled.');
                loadData();
              }}
              className="p-1.5 text-[#64748B] hover:text-[#DC2626] hover:bg-red-50 rounded-lg"
              title="Cancel Transport"
            >
              <Ban className="w-4 h-4" />
            </button>
          </div>
        ),
    },
  ];

  const routeColumns = [
    { key: 'route_name', label: 'Route', render: (v, r) => <div><div className="font-bold text-xs text-[#17365D]">{v}</div><div className="text-[11px] text-[#64748B]">{r.route_number}</div></div> },
    { key: 'vehicle_registration', label: 'Vehicle', render: (v) => <span className="font-mono text-xs">{v || 'Unassigned'}</span> },
    { key: 'driver_display_name', label: 'Driver', render: (v, r) => <div className="text-xs">{v || '—'} <span className="text-[#64748B]">{r.driver_display_phone}</span></div> },
    { key: 'occupied_seats', label: 'Occupancy', render: (v, r) => <span className="font-mono text-xs font-bold">{v} / {r.vehicle_capacity || '∞'}</span> },
    { key: 'route_fee', label: 'Base Fee', render: (v) => <span className="font-mono text-xs">{formatINR(v)}</span> },
    {
      key: 'actions',
      label: 'Manage',
      cellClassName: 'text-right',
      render: (_, row) => (
        <div className="flex justify-end gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            icon={MapPin}
            onClick={() => {
              setStopForm({ route: row.id, stop_name: '', address: '', stop_order: String((row.stops?.length || 0) + 1), pickup_time: '07:45', drop_time: '15:30', transport_fee: row.route_fee });
              setFormError('');
              setIsStopModalOpen(true);
            }}
          >
            Add Stop
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={Users}
            onClick={async () => {
              const res = await transportService.getRouteStudentList(row.id);
              setRouteRoster(res);
            }}
          >
            Roster
          </Button>
        </div>
      ),
    },
  ];

  const vehicleColumns = [
    { key: 'registration_number', label: 'Registration No', render: (v) => <span className="font-mono text-xs font-bold text-[#17365D]">{v}</span> },
    { key: 'vehicle_type_display', label: 'Type', render: (v) => <span className="text-xs">{v}</span> },
    { key: 'capacity', label: 'Capacity', render: (v) => <span className="font-mono text-xs font-bold">{v} Seats</span> },
    {
      key: 'document_warnings',
      label: 'Compliance',
      render: (warnings) =>
        warnings?.length > 0 ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#DC2626] bg-red-50 px-2 py-0.5 rounded">
            <AlertTriangle className="w-3 h-3" /> {warnings[0]}
          </span>
        ) : (
          <span className="text-xs font-semibold text-[#16A34A]">Valid</span>
        ),
    },
    { key: 'is_active', label: 'Status', render: (v) => <span className={`text-xs font-bold ${v ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>{v ? 'Active' : 'Inactive'}</span> },
  ];

  const driverColumns = [
    { key: 'name', label: 'Driver Name', render: (v) => <span className="font-semibold text-xs text-[#1E293B]">{v}</span> },
    { key: 'phone_number', label: 'Phone', render: (v) => <span className="font-mono text-xs">{v}</span> },
    { key: 'license_number', label: 'License No', render: (v) => <span className="font-mono text-xs text-[#17365D]">{v}</span> },
    { key: 'license_expiry', label: 'License Expiry', render: (v, r) => <span className={`text-xs ${r.is_license_expired ? 'text-[#DC2626] font-bold' : 'text-[#64748B]'}`}>{formatIndianDate(v)}</span> },
    { key: 'assigned_vehicle_reg', label: 'Assigned Vehicle', render: (v) => <span className="font-mono text-xs">{v || 'Unassigned'}</span> },
  ];

  return (
    <DashboardLayout>
      <PageHeader
        title="School Transport Management"
        subtitle="Manage school fleet vehicles, licensed drivers, routes, ordered stops, and student transport billing."
        breadcrumbs={[{ label: 'Principal', path: '/principal/dashboard' }, { label: 'Transport' }]}
        badge="Fleet & Logistics"
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="md"
              icon={Download}
              onClick={async () => {
                const blob = await transportService.exportCsv();
                const url = window.URL.createObjectURL(new Blob([blob]));
                const a = document.createElement('a');
                a.href = url;
                a.download = 'transport_allocations.csv';
                a.click();
              }}
            >
              Export CSV
            </Button>
            <Button variant="outline" size="md" icon={Users} onClick={() => { setFormError(''); setIsBulkModalOpen(true); }}>
              Bulk Allocate
            </Button>
            <Button variant="primary" size="md" icon={Plus} onClick={() => { setFormError(''); setIsAllocModalOpen(true); }}>
              Allocate Student
            </Button>
          </div>
        }
      />

      {toastMessage && (
        <div className={`mb-6 p-4 rounded-2xl text-white flex items-center justify-between text-xs ${toastMessage.type === 'error' ? 'bg-[#DC2626]' : 'bg-[#17365D]'}`}>
          <div className="flex items-center gap-2"><AlertCircle className="w-4 h-4" /><span>{toastMessage.message}</span></div>
          <button onClick={() => setToastMessage(null)} className="font-bold underline">Dismiss</button>
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <StatCard title="Active Vehicles" value={summary.active_vehicles} subtitle="Registered fleet" icon={Bus} iconColor="text-[#17365D]" iconBg="bg-[#17365D]/10" />
          <StatCard title="Active Routes" value={summary.active_routes} subtitle="Operational bus routes" icon={MapPin} iconColor="text-[#245A81]" iconBg="bg-[#245A81]/10" />
          <StatCard title="Transport Students" value={summary.total_students_using_transport} subtitle="Active allocations" icon={Users} iconColor="text-[#16A34A]" iconBg="bg-[#16A34A]/10" />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-6 border-b border-[#E2E8F0] pb-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'allocations', label: 'Student Allocations' },
            { id: 'routes', label: 'Routes & Stops' },
            { id: 'vehicles', label: 'Vehicles' },
            { id: 'drivers', label: 'Drivers' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                activeTab === t.id ? 'bg-[#17365D] text-white' : 'bg-white border border-[#E2E8F0] text-[#64748B]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          {activeTab === 'vehicles' && <Button variant="primary" size="sm" icon={Plus} onClick={() => { setFormError(''); setIsVehicleModalOpen(true); }}>Add Vehicle</Button>}
          {activeTab === 'drivers' && <Button variant="primary" size="sm" icon={Plus} onClick={() => { setFormError(''); setIsDriverModalOpen(true); }}>Add Driver</Button>}
          {activeTab === 'routes' && <Button variant="primary" size="sm" icon={Plus} onClick={() => { setFormError(''); setIsRouteModalOpen(true); }}>Add Route</Button>}
        </div>
      </div>

      {activeTab === 'allocations' && (
        <>
          <Card className="p-4 mb-6 border border-[#E2E8F0]">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <SearchBar value={searchQuery} onChange={setSearchQuery} placeholder="Search student, route, stop..." />
              <FilterDropdown value={routeFilter} onChange={setRouteFilter} options={routes.map((r) => ({ value: r.id, label: r.route_name }))} placeholder="All Routes" />
              <FilterDropdown value={statusFilter} onChange={setStatusFilter} options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Historical (Inactive)' }, { value: 'CANCELLED', label: 'Cancelled' }]} placeholder="All Statuses" />
            </div>
          </Card>
          <DataTable columns={allocationColumns} data={allocations} loading={loading} emptyTitle="No Transport Allocations" />
        </>
      )}

      {activeTab === 'routes' && <DataTable columns={routeColumns} data={routes} loading={loading} emptyTitle="No Routes Configured" />}
      {activeTab === 'vehicles' && <DataTable columns={vehicleColumns} data={vehicles} loading={loading} emptyTitle="No Vehicles Registered" />}
      {activeTab === 'drivers' && <DataTable columns={driverColumns} data={drivers} loading={loading} emptyTitle="No Drivers Registered" />}

      {/* Modals */}
      {isVehicleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E2E8F0]">
            <h3 className="text-lg font-bold text-[#17365D]">Register School Vehicle</h3>
            {formError && <div className="p-2 bg-red-50 text-xs text-[#DC2626] rounded">{formError}</div>}
            <form onSubmit={handleSaveVehicle} className="space-y-3">
              <Input label="Registration Number" required value={vehicleForm.registration_number} onChange={(e) => setVehicleForm({ ...vehicleForm, registration_number: e.target.value.toUpperCase() })} placeholder="e.g. KA-01-AB-1234" />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold uppercase block mb-1">Type</label>
                  <select value={vehicleForm.vehicle_type} onChange={(e) => setVehicleForm({ ...vehicleForm, vehicle_type: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                    <option value="BUS">Bus</option><option value="MINI_BUS">Mini Bus</option><option value="VAN">Van</option><option value="OTHER">Other</option>
                  </select>
                </div>
                <Input label="Capacity" type="number" min="1" required value={vehicleForm.capacity} onChange={(e) => setVehicleForm({ ...vehicleForm, capacity: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input label="Insurance Expiry" type="date" value={vehicleForm.insurance_expiry} onChange={(e) => setVehicleForm({ ...vehicleForm, insurance_expiry: e.target.value })} />
                <Input label="Fitness Expiry" type="date" value={vehicleForm.fitness_expiry} onChange={(e) => setVehicleForm({ ...vehicleForm, fitness_expiry: e.target.value })} />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <Button variant="secondary" type="button" onClick={() => setIsVehicleModalOpen(false)}>Cancel</Button>
                <Button variant="primary" type="submit" disabled={actionLoading}>Save Vehicle</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isDriverModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E2E8F0]">
            <h3 className="text-lg font-bold text-[#17365D]">Add Licensed Driver</h3>
            {formError && <div className="p-2 bg-red-50 text-xs text-[#DC2626] rounded">{formError}</div>}
            <form onSubmit={handleSaveDriver} className="space-y-3">
              <Input label="Driver Name" required value={driverForm.name} onChange={(e) => setDriverForm({ ...driverForm, name: e.target.value })} />
              <Input label="Phone Number" required value={driverForm.phone_number} onChange={(e) => setDriverForm({ ...driverForm, phone_number: e.target.value })} />
              <div className="grid grid-cols-2 gap-3">
                <Input label="License Number" required value={driverForm.license_number} onChange={(e) => setDriverForm({ ...driverForm, license_number: e.target.value })} />
                <Input label="License Expiry" type="date" required value={driverForm.license_expiry} onChange={(e) => setDriverForm({ ...driverForm, license_expiry: e.target.value })} />
              </div>
              <div>
                <label className="text-xs font-semibold uppercase block mb-1">Assign Vehicle</label>
                <select value={driverForm.assigned_vehicle} onChange={(e) => setDriverForm({ ...driverForm, assigned_vehicle: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                  <option value="">None</option>
                  {vehicles.map((v) => <option key={v.id} value={v.id}>{v.registration_number}</option>)}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <Button variant="secondary" type="button" onClick={() => setIsDriverModalOpen(false)}>Cancel</Button>
                <Button variant="primary" type="submit" disabled={actionLoading}>Save Driver</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isRouteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E2E8F0]">
            <h3 className="text-lg font-bold text-[#17365D]">Create Transport Route</h3>
            {formError && <div className="p-2 bg-red-50 text-xs text-[#DC2626] rounded">{formError}</div>}
            <form onSubmit={handleSaveRoute} className="space-y-3">
              <Input label="Route Name" required value={routeForm.route_name} onChange={(e) => setRouteForm({ ...routeForm, route_name: e.target.value })} placeholder="e.g. Route 1 - North City" />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold uppercase block mb-1">Vehicle</label>
                  <select value={routeForm.vehicle} onChange={(e) => setRouteForm({ ...routeForm, vehicle: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                    <option value="">Unassigned</option>
                    {vehicles.map((v) => <option key={v.id} value={v.id}>{v.registration_number} ({v.capacity}s)</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase block mb-1">Driver</label>
                  <select value={routeForm.driver} onChange={(e) => setRouteForm({ ...routeForm, driver: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                    <option value="">Unassigned</option>
                    {drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
              </div>
              <Input label="Base Route Fee (₹)" type="number" step="0.01" value={routeForm.route_fee} onChange={(e) => setRouteForm({ ...routeForm, route_fee: e.target.value })} />
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <Button variant="secondary" type="button" onClick={() => setIsRouteModalOpen(false)}>Cancel</Button>
                <Button variant="primary" type="submit" disabled={actionLoading}>Save Route</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isStopModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E2E8F0]">
            <h3 className="text-lg font-bold text-[#17365D]">Add Route Stop</h3>
            {formError && <div className="p-2 bg-red-50 text-xs text-[#DC2626] rounded">{formError}</div>}
            <form onSubmit={handleSaveStop} className="space-y-3">
              <Input label="Stop Name" required value={stopForm.stop_name} onChange={(e) => setStopForm({ ...stopForm, stop_name: e.target.value })} placeholder="e.g. MG Road Junction" />
              <div className="grid grid-cols-2 gap-3">
                <Input label="Stop Order" type="number" min="1" required value={stopForm.stop_order} onChange={(e) => setStopForm({ ...stopForm, stop_order: e.target.value })} />
                <Input label="Stop Fee (₹)" type="number" step="0.01" value={stopForm.transport_fee} onChange={(e) => setStopForm({ ...stopForm, transport_fee: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input label="Pickup Time" type="time" required value={stopForm.pickup_time} onChange={(e) => setStopForm({ ...stopForm, pickup_time: e.target.value })} />
                <Input label="Drop Time" type="time" required value={stopForm.drop_time} onChange={(e) => setStopForm({ ...stopForm, drop_time: e.target.value })} />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <Button variant="secondary" type="button" onClick={() => setIsStopModalOpen(false)}>Cancel</Button>
                <Button variant="primary" type="submit" disabled={actionLoading}>Add Stop</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isAllocModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E2E8F0]">
            <h3 className="text-lg font-bold text-[#17365D]">Allocate Student to Transport</h3>
            {formError && <div className="p-2 bg-red-50 text-xs text-[#DC2626] rounded">{formError}</div>}
            <form onSubmit={handleSaveAlloc} className="space-y-3">
              <div>
                <label className="text-xs font-semibold uppercase block mb-1">Student</label>
                <select required value={allocForm.student} onChange={(e) => setAllocForm({ ...allocForm, student: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                  <option value="">Select Student</option>
                  {students.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.admission_number})</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold uppercase block mb-1">Route</label>
                <select required value={allocForm.route} onChange={(e) => setAllocForm({ ...allocForm, route: e.target.value, stop: '' })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                  <option value="">Select Route</option>
                  {routes.map((r) => <option key={r.id} value={r.id}>{r.route_name} ({r.occupied_seats}/{r.vehicle_capacity || '∞'})</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold uppercase block mb-1">Stop</label>
                <select required value={allocForm.stop} onChange={(e) => setAllocForm({ ...allocForm, stop: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                  <option value="">Select Stop</option>
                  {(selectedRouteForAlloc?.stops || []).map((st) => <option key={st.id} value={st.id}>{st.stop_name} (Pickup: {st.pickup_time})</option>)}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <Button variant="secondary" type="button" onClick={() => setIsAllocModalOpen(false)}>Cancel</Button>
                <Button variant="primary" type="submit" disabled={actionLoading}>Confirm Allocation</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isBulkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E2E8F0]">
            <h3 className="text-lg font-bold text-[#17365D]">Bulk Section Allocation</h3>
            {formError && <div className="p-2 bg-red-50 text-xs text-[#DC2626] rounded">{formError}</div>}
            <form onSubmit={handleBulkAlloc} className="space-y-3">
              <div>
                <label className="text-xs font-semibold uppercase block mb-1">Class Section</label>
                <select required value={bulkForm.section_id} onChange={(e) => setBulkForm({ ...bulkForm, section_id: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                  <option value="">Select Section</option>
                  {sections.map((s) => <option key={s.id} value={s.id}>{s.academic_class_name} - {s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold uppercase block mb-1">Route</label>
                <select required value={bulkForm.route_id} onChange={(e) => setBulkForm({ ...bulkForm, route_id: e.target.value, stop_id: '' })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                  <option value="">Select Route</option>
                  {routes.map((r) => <option key={r.id} value={r.id}>{r.route_name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold uppercase block mb-1">Stop</label>
                <select required value={bulkForm.stop_id} onChange={(e) => setBulkForm({ ...bulkForm, stop_id: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                  <option value="">Select Stop</option>
                  {(selectedRouteForBulk?.stops || []).map((st) => <option key={st.id} value={st.id}>{st.stop_name}</option>)}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <Button variant="secondary" type="button" onClick={() => setIsBulkModalOpen(false)}>Cancel</Button>
                <Button variant="primary" type="submit" disabled={actionLoading}>Run Bulk Allocation</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {routeRoster && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl border border-[#E2E8F0]">
            <div className="flex justify-between items-center border-b pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#17365D]">Route Roster: {routeRoster.route_name}</h3>
                <p className="text-xs text-[#64748B]">Vehicle: {routeRoster.vehicle} • Occupied: {routeRoster.occupied} / {routeRoster.capacity}</p>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" icon={Printer} onClick={() => window.print()}>Print</Button>
                <button onClick={() => setRouteRoster(null)} className="text-[#94A3B8]">✕</button>
              </div>
            </div>
            <div className="max-h-96 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead><tr className="bg-[#F8FAFC] border-b"><th className="p-2">Adm No</th><th className="p-2">Student</th><th className="p-2">Stop</th><th className="p-2">Pickup</th><th className="p-2">Parent Contact</th></tr></thead>
                <tbody className="divide-y">
                  {routeRoster.students.map((st) => (
                    <tr key={st.allocation_id}>
                      <td className="p-2 font-mono font-bold">{st.admission_number}</td>
                      <td className="p-2 font-semibold">{st.student_name}</td>
                      <td className="p-2">{st.stop_name}</td>
                      <td className="p-2 font-mono">{st.pickup_time}</td>
                      <td className="p-2">{st.parent_name} ({st.parent_phone})</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
