import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  List,
  Plus,
  Search,
  MapPin,
  Clock,
  Users,
  CheckCircle2,
  XCircle,
  Edit3,
  Send,
  ChevronLeft,
  ChevronRight,
  Eye,
  UserCheck,
  AlertTriangle,
  X,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import LoadingState from '../../components/dashboard/LoadingState';
import EmptyState from '../../components/dashboard/EmptyState';
import { eventService } from '../../services/eventService';
import { dashboardService } from '../../services/dashboardService';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const CATEGORIES = [
  { value: '', label: 'All Categories' },
  { value: 'ACADEMIC', label: 'Academic' },
  { value: 'CULTURAL', label: 'Cultural' },
  { value: 'SPORTS', label: 'Sports' },
  { value: 'HOLIDAY', label: 'Holiday' },
  { value: 'PARENT_MEETING', label: 'Parent Meeting' },
  { value: 'EXAMINATION', label: 'Examination' },
  { value: 'WORKSHOP', label: 'Workshop' },
  { value: 'OTHER', label: 'Other' },
];

const STATUS_BADGE = {
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-200',
  PUBLISHED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-red-50 text-red-700 border-red-200',
  COMPLETED: 'bg-blue-50 text-blue-700 border-blue-200',
};

function formatDDMMYYYY(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function formatTime(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function toInputDateTime(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function EventsPage() {
  const { user } = useAuth();
  const role = user?.role || 'STUDENT';
  const isPrincipal = role === 'PRINCIPAL';
  const isParent = role === 'PARENT';
  const canFilterSection = role === 'PRINCIPAL' || role === 'TEACHER';

  const [viewMode, setViewMode] = useState('calendar'); // 'calendar' | 'agenda' | 'upcoming' | 'manage'
  const [events, setEvents] = useState([]);
  const [sections, setSections] = useState([]);
  const [childrenList, setChildrenList] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Calendar Month State
  const today = new Date();
  const [calYear, setCalYear] = useState(today.getFullYear());
  const [calMonth, setCalMonth] = useState(today.getMonth()); // 0-indexed

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');

  // Modals
  const [detailEvent, setDetailEvent] = useState(null);
  const [registrations, setRegistrations] = useState([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'ACADEMIC',
    start_datetime: '',
    end_datetime: '',
    venue: '',
    organizer: '',
    audience_type: 'ALL_SCHOOL',
    target_section: '',
    requires_registration: false,
    registration_deadline: '',
    status: 'DRAFT',
  });

  useEffect(() => {
    if (canFilterSection) {
      api.get('/academics/sections/').then((res) => {
        setSections(res.data?.results || res.data || []);
      }).catch(() => {});
    }
    if (isParent) {
      dashboardService.getParentChildren().then((kids) => {
        const list = kids || [];
        setChildrenList(list);
        if (list.length > 0) setSelectedChildId(String(list[0].id));
      }).catch(() => {});
    }
  }, [canFilterSection, isParent]);

  const loadEvents = async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (categoryFilter) params.category = categoryFilter;
      if (statusFilter) params.status = statusFilter;
      if (sectionFilter && canFilterSection) params.section_id = sectionFilter;
      if (search.trim()) params.search = search.trim();
      if (viewMode === 'upcoming') params.upcoming = 'true';
      if (isParent && selectedChildId) params.student_id = selectedChildId;

      const data = await eventService.getAll(params);
      setEvents(data.results || data || []);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load events.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [categoryFilter, statusFilter, sectionFilter, viewMode, selectedChildId]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const openCreateModal = () => {
    setEditingEvent(null);
    setFormData({
      title: '',
      description: '',
      category: 'ACADEMIC',
      start_datetime: '',
      end_datetime: '',
      venue: '',
      organizer: user?.full_name || user?.username || '',
      audience_type: isPrincipal ? 'ALL_SCHOOL' : 'SPECIFIC_CLASS',
      target_section: '',
      requires_registration: false,
      registration_deadline: '',
      status: 'DRAFT',
    });
    setFormOpen(true);
  };

  const openEditModal = (ev) => {
    setEditingEvent(ev);
    setFormData({
      title: ev.title || '',
      description: ev.description || '',
      category: ev.category || 'OTHER',
      start_datetime: toInputDateTime(ev.start_datetime),
      end_datetime: toInputDateTime(ev.end_datetime),
      venue: ev.venue || '',
      organizer: ev.organizer || '',
      audience_type: ev.audience_type || 'ALL_SCHOOL',
      target_section: ev.target_section ? String(ev.target_section) : '',
      requires_registration: Boolean(ev.requires_registration),
      registration_deadline: toInputDateTime(ev.registration_deadline),
      status: ev.status || 'DRAFT',
    });
    setFormOpen(true);
  };

  const handleSaveEvent = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...formData,
        target_section: formData.audience_type === 'SPECIFIC_CLASS' && formData.target_section ? Number(formData.target_section) : null,
        registration_deadline: formData.requires_registration && formData.registration_deadline ? formData.registration_deadline : null,
      };
      if (editingEvent) {
        await eventService.update(editingEvent.id, payload);
        showToast('Event updated successfully.');
      } else {
        await eventService.create(payload);
        showToast('Event created successfully.');
      }
      setFormOpen(false);
      loadEvents();
    } catch (err) {
      const data = err.response?.data;
      const msg = typeof data === 'string'
        ? data
        : data?.detail || Object.values(data || {}).flat().join(' ') || 'Failed to save event.';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async (ev) => {
    try {
      const res = await eventService.publish(ev.id);
      showToast(res.detail || 'Event published.');
      loadEvents();
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not publish event.');
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    try {
      const res = await eventService.cancel(cancelTarget.id, cancelReason);
      showToast(res.detail || 'Event cancelled.');
      setCancelTarget(null);
      setCancelReason('');
      loadEvents();
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not cancel event.');
    }
  };

  const handleRegisterToggle = async (ev) => {
    try {
      if (ev.is_registered) {
        await eventService.unregister(ev.id);
        showToast('Registration cancelled.');
      } else {
        await eventService.register(ev.id);
        showToast('Registered for event.');
      }
      loadEvents();
      if (detailEvent && detailEvent.id === ev.id) {
        const updated = await eventService.getById(ev.id);
        setDetailEvent(updated);
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Registration action failed.');
    }
  };

  const openDetails = async (ev) => {
    setDetailEvent(ev);
    setRegistrations([]);
    if (isPrincipal && ev.requires_registration) {
      try {
        const regs = await eventService.getRegistrations(ev.id);
        setRegistrations(regs || []);
      } catch {
        setRegistrations([]);
      }
    }
  };

  // Monthly calendar grid computation
  const calendarDays = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < startWeekday; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      const dateObj = new Date(calYear, calMonth, day);
      const dayEvents = events.filter((ev) => {
        const s = new Date(ev.start_datetime);
        return s.getFullYear() === calYear && s.getMonth() === calMonth && s.getDate() === day;
      });
      cells.push({ day, dateObj, dayEvents });
    }
    return cells;
  }, [calYear, calMonth, events]);

  const monthLabel = new Date(calYear, calMonth, 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' });

  const prevMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear((y) => y - 1);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear((y) => y + 1);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  return (
    <DashboardLayout>
      <PageHeader
        title="School Events & Calendar"
        subtitle="View academic, cultural, sports, and examination schedules across the institution."
        breadcrumbs={[{ label: role }, { label: 'Events' }]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isParent && childrenList.length > 0 && (
              <select
                value={selectedChildId}
                onChange={(e) => setSelectedChildId(e.target.value)}
                className="px-3 py-2 text-xs font-semibold rounded-xl border border-[#E2E8F0] bg-white text-[#17365D]"
              >
                {childrenList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} ({c.class_section})
                  </option>
                ))}
              </select>
            )}
            {isPrincipal && (
              <Button variant="primary" size="sm" onClick={openCreateModal}>
                <Plus className="w-4 h-4 mr-1.5" /> Create Event
              </Button>
            )}
          </div>
        }
      />

      {toast && (
        <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
          <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> {toast}</span>
          <button onClick={() => setToast('')} className="text-emerald-700 font-bold">Dismiss</button>
        </div>
      )}

      {error && (
        <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center justify-between">
          <span className="flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> {error}</span>
          <button onClick={() => setError('')} className="text-red-700 font-bold">Dismiss</button>
        </div>
      )}

      {/* View Switcher & Filters */}
      <Card className="p-4 border border-[#E2E8F0] mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'calendar', label: 'Monthly Calendar', icon: CalendarIcon },
              { id: 'agenda', label: 'Agenda / List View', icon: List },
              { id: 'upcoming', label: 'Upcoming Events', icon: Clock },
              ...(isPrincipal ? [{ id: 'manage', label: 'Manage Events', icon: Edit3 }] : []),
            ].map((tab) => {
              const Icon = tab.icon;
              const active = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewMode(tab.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active ? 'bg-[#17365D] text-white' : 'bg-[#F5F7FB] text-[#64748B] hover:text-[#17365D]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search title, venue..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadEvents()}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[#E2E8F0] focus:outline-none focus:border-[#245A81]"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B]"
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B]"
          >
            <option value="">All Statuses</option>
            {isPrincipal && <option value="DRAFT">Draft</option>}
            <option value="PUBLISHED">Published</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          {canFilterSection ? (
            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B]"
            >
              <option value="">All Classes & Sections</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>{s.academic_class_name ? `${s.academic_class_name} - ${s.name}` : s.name}</option>
              ))}
            </select>
          ) : (
            <Button variant="outline" size="sm" onClick={loadEvents}>
              Apply Filters
            </Button>
          )}
        </div>
      </Card>

      {loading ? (
        <LoadingState message="Loading school events..." />
      ) : viewMode === 'calendar' ? (
        <Card className="p-5 border border-[#E2E8F0]">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-[#17365D]">{monthLabel}</h3>
            <div className="flex items-center gap-2">
              <button onClick={prevMonth} className="p-2 rounded-lg border border-[#E2E8F0] hover:bg-[#F5F7FB] cursor-pointer">
                <ChevronLeft className="w-4 h-4 text-[#17365D]" />
              </button>
              <button onClick={nextMonth} className="p-2 rounded-lg border border-[#E2E8F0] hover:bg-[#F5F7FB] cursor-pointer">
                <ChevronRight className="w-4 h-4 text-[#17365D]" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-[#64748B] pb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((cell, idx) =>
              cell === null ? (
                <div key={`empty-${idx}`} className="min-h-[90px] rounded-xl bg-[#F8FAFC] border border-transparent" />
              ) : (
                <div key={cell.day} className="min-h-[90px] rounded-xl bg-white border border-[#E2E8F0] p-1.5 flex flex-col">
                  <span className="text-[11px] font-bold text-[#17365D] mb-1">{cell.day}</span>
                  <div className="space-y-1 overflow-y-auto max-h-[68px]">
                    {cell.dayEvents.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => openDetails(ev)}
                        className={`w-full text-left px-1.5 py-0.5 rounded text-[10px] font-semibold truncate border cursor-pointer ${
                          STATUS_BADGE[ev.status] || STATUS_BADGE.PUBLISHED
                        }`}
                        title={`${ev.title} (${ev.status_display})`}
                      >
                        {ev.title}
                      </button>
                    ))}
                  </div>
                </div>
              )
            )}
          </div>
        </Card>
      ) : events.length === 0 ? (
        <EmptyState
          title="No Events Found"
          message="There are no events matching your current filters."
          icon={CalendarIcon}
        />
      ) : (
        <div className="space-y-3">
          {events.map((ev) => (
            <Card key={ev.id} className="p-4 border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#17365D]/10 text-[#17365D]">
                    {ev.category_display}
                  </span>
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${STATUS_BADGE[ev.status]}`}>
                    {ev.status_display}
                  </span>
                  <span className="text-[10px] font-semibold text-[#64748B] bg-[#F5F7FB] px-2 py-0.5 rounded-full">
                    {ev.audience_display}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-[#1E293B]">{ev.title}</h4>
                <div className="flex flex-wrap items-center gap-4 text-xs text-[#64748B]">
                  <span className="flex items-center gap-1">
                    <CalendarIcon className="w-3.5 h-3.5 text-[#3B82F6]" />
                    {formatDDMMYYYY(ev.start_datetime)} {formatTime(ev.start_datetime)} – {formatDDMMYYYY(ev.end_datetime)} {formatTime(ev.end_datetime)}
                  </span>
                  {ev.venue && (
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#3B82F6]" /> {ev.venue}
                    </span>
                  )}
                  {ev.requires_registration && (
                    <span className="flex items-center gap-1 text-[#245A81] font-semibold">
                      <UserCheck className="w-3.5 h-3.5" /> {ev.registration_count} Registered
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button variant="outline" size="sm" onClick={() => openDetails(ev)}>
                  <Eye className="w-3.5 h-3.5 mr-1" /> Details
                </Button>
                {!isPrincipal && ev.requires_registration && ev.status === 'PUBLISHED' && (
                  <Button
                    variant={ev.is_registered ? 'outline' : 'primary'}
                    size="sm"
                    onClick={() => handleRegisterToggle(ev)}
                  >
                    {ev.is_registered ? 'Cancel Registration' : 'Register'}
                  </Button>
                )}
                {isPrincipal && (
                  <>
                    <Button variant="outline" size="sm" onClick={() => openEditModal(ev)}>
                      <Edit3 className="w-3.5 h-3.5 mr-1" /> Edit
                    </Button>
                    {ev.status === 'DRAFT' && (
                      <Button variant="primary" size="sm" onClick={() => handlePublish(ev)}>
                        <Send className="w-3.5 h-3.5 mr-1" /> Publish
                      </Button>
                    )}
                    {ev.status !== 'CANCELLED' && ev.status !== 'COMPLETED' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setCancelTarget(ev);
                          setCancelReason('');
                        }}
                      >
                        <XCircle className="w-3.5 h-3.5 mr-1 text-red-600" /> Cancel
                      </Button>
                    )}
                  </>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Event Details Modal */}
      {detailEvent && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#17365D]/10 text-[#17365D]">
                    {detailEvent.category_display}
                  </span>
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${STATUS_BADGE[detailEvent.status]}`}>
                    {detailEvent.status_display}
                  </span>
                </div>
                <h3 className="text-lg font-extrabold text-[#17365D]">{detailEvent.title}</h3>
              </div>
              <button onClick={() => setDetailEvent(null)} className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            <div className="py-4 space-y-3 text-xs text-[#475569]">
              <p className="leading-relaxed whitespace-pre-line">{detailEvent.description}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E2E8F0]">
                <div><span className="font-bold text-[#1E293B]">Start:</span> {formatDDMMYYYY(detailEvent.start_datetime)} {formatTime(detailEvent.start_datetime)}</div>
                <div><span className="font-bold text-[#1E293B]">End:</span> {formatDDMMYYYY(detailEvent.end_datetime)} {formatTime(detailEvent.end_datetime)}</div>
                <div><span className="font-bold text-[#1E293B]">Venue:</span> {detailEvent.venue || 'School Campus'}</div>
                <div><span className="font-bold text-[#1E293B]">Organizer:</span> {detailEvent.organizer || detailEvent.created_by_name}</div>
                <div><span className="font-bold text-[#1E293B]">Audience:</span> {detailEvent.audience_display}</div>
                {detailEvent.target_section_names?.length > 0 && (
                  <div><span className="font-bold text-[#1E293B]">Target Sections:</span> {detailEvent.target_section_names.join(', ')}</div>
                )}
              </div>

              {detailEvent.status === 'CANCELLED' && detailEvent.cancellation_reason && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700">
                  <strong>Cancellation Reason:</strong> {detailEvent.cancellation_reason}
                </div>
              )}

              {isPrincipal && detailEvent.requires_registration && (
                <div className="pt-2">
                  <h4 className="font-bold text-[#17365D] mb-2">Registrations ({registrations.length})</h4>
                  {registrations.length === 0 ? (
                    <p className="text-slate-500">No registrations recorded yet.</p>
                  ) : (
                    <div className="max-h-40 overflow-y-auto border border-[#E2E8F0] rounded-xl divide-y divide-[#F1F5F9]">
                      {registrations.map((r) => (
                        <div key={r.id} className="px-3 py-2 flex justify-between">
                          <span className="font-semibold text-[#1E293B]">{r.full_name} ({r.role})</span>
                          <span className="text-[#64748B]">{formatDDMMYYYY(r.registered_at)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
              {!isPrincipal && detailEvent.requires_registration && detailEvent.status === 'PUBLISHED' && (
                <Button variant="primary" size="sm" onClick={() => handleRegisterToggle(detailEvent)}>
                  {detailEvent.is_registered ? 'Cancel Registration' : 'Register Now'}
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => setDetailEvent(null)}>Close</Button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Event Modal */}
      {formOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <h3 className="text-base font-extrabold text-[#17365D]">
                {editingEvent ? 'Edit Event' : 'Create School Event'}
              </h3>
              <button onClick={() => setFormOpen(false)} className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="space-y-4 pt-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-[#1E293B] mb-1">Event Title *</label>
                  <input
                    required
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#1E293B] mb-1">Category *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white"
                  >
                    {CATEGORIES.filter((c) => c.value).map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#1E293B] mb-1">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white"
                  >
                    <option value="DRAFT">Draft</option>
                    <option value="PUBLISHED">Published</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#1E293B] mb-1">Start Date & Time *</label>
                  <input
                    required
                    type="datetime-local"
                    value={formData.start_datetime}
                    onChange={(e) => setFormData({ ...formData, start_datetime: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#1E293B] mb-1">End Date & Time *</label>
                  <input
                    required
                    type="datetime-local"
                    value={formData.end_datetime}
                    onChange={(e) => setFormData({ ...formData, end_datetime: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#1E293B] mb-1">Venue</label>
                  <input
                    type="text"
                    value={formData.venue}
                    onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#1E293B] mb-1">Organizer</label>
                  <input
                    type="text"
                    value={formData.organizer}
                    onChange={(e) => setFormData({ ...formData, organizer: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#1E293B] mb-1">Target Audience</label>
                  <select
                    value={formData.audience_type}
                    onChange={(e) => setFormData({ ...formData, audience_type: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white"
                  >
                    <option value="ALL_SCHOOL">All School</option>
                    <option value="TEACHERS">Teachers</option>
                    <option value="STUDENTS">Students</option>
                    <option value="PARENTS">Parents</option>
                    <option value="SPECIFIC_CLASS">Specific Class Section</option>
                  </select>
                </div>

                {formData.audience_type === 'SPECIFIC_CLASS' && (
                  <div>
                    <label className="block font-bold text-[#1E293B] mb-1">Target Section *</label>
                    <select
                      required
                      value={formData.target_section}
                      onChange={(e) => setFormData({ ...formData, target_section: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white"
                    >
                      <option value="">Select section...</option>
                      {sections.map((s) => (
                        <option key={s.id} value={s.id}>{s.academic_class_name ? `${s.academic_class_name} - ${s.name}` : s.name}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label className="block font-bold text-[#1E293B] mb-1">Description *</label>
                  <textarea
                    required
                    rows={3}
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <input
                    id="req-reg"
                    type="checkbox"
                    checked={formData.requires_registration}
                    onChange={(e) => setFormData({ ...formData, requires_registration: e.target.checked })}
                  />
                  <label htmlFor="req-reg" className="font-bold text-[#1E293B]">Requires Registration</label>
                </div>

                {formData.requires_registration && (
                  <div>
                    <label className="block font-bold text-[#1E293B] mb-1">Registration Deadline</label>
                    <input
                      type="datetime-local"
                      value={formData.registration_deadline}
                      onChange={(e) => setFormData({ ...formData, registration_deadline: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <Button type="button" variant="outline" size="sm" onClick={() => setFormOpen(false)}>Cancel</Button>
                <Button type="submit" variant="primary" size="sm" disabled={saving}>
                  {saving ? 'Saving...' : editingEvent ? 'Save Changes' : 'Create Event'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Event Confirmation Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <h3 className="text-base font-extrabold text-red-700 mb-2">Confirm Event Cancellation</h3>
            <p className="text-xs text-[#64748B] mb-3">
              Are you sure you want to cancel <strong>{cancelTarget.title}</strong>? If published, notified users will receive a cancellation alert.
            </p>
            <textarea
              rows={3}
              placeholder="Reason for cancellation..."
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#E2E8F0] mb-4"
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setCancelTarget(null)}>Keep Event</Button>
              <Button variant="primary" size="sm" onClick={handleConfirmCancel}>Confirm Cancellation</Button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
