import React, { useState, useEffect } from 'react';
import { Bus, MapPin, Clock, Phone, Users } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import { formatINR } from '../../components/fees/FeeStatusBadge';
import Card from '../../components/common/Card';
import LoadingState from '../../components/dashboard/LoadingState';
import { transportService } from '../../services/transportService';
import { dashboardService } from '../../services/dashboardService';
import { useAuth } from '../../context/AuthContext';

export default function StudentParentTransport() {
  const { user } = useAuth();
  const isParent = user?.role === 'PARENT';

  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState(null);
  const [allocations, setAllocations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isParent) {
      dashboardService
        .getParentChildren()
        .then((res) => {
          const list = res.children || res;
          setChildren(list);
          if (list.length > 0) setSelectedChildId(list[0].id || list[0].student_id);
        })
        .catch(() => {});
    }
  }, [isParent]);

  useEffect(() => {
    if (isParent && children.length > 0 && !selectedChildId) return;
    setLoading(true);
    const params = isParent && selectedChildId ? { student_id: selectedChildId } : {};
    transportService
      .getAllocations(params)
      .then((res) => setAllocations(res.results || res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isParent, selectedChildId]);

  const activeAlloc = allocations.find((a) => a.status === 'ACTIVE');

  return (
    <DashboardLayout>
      <PageHeader
        title="School Transport Details"
        subtitle="View assigned bus route, vehicle registration, pickup/drop-off stops, and timings."
        breadcrumbs={[
          { label: isParent ? 'Parent' : 'Student', path: isParent ? '/parent/dashboard' : '/student/dashboard' },
          { label: 'Transport' },
        ]}
        badge="Read-Only Transport Info"
      />

      {isParent && children.length > 1 && (
        <Card className="p-4 mb-6 border border-[#E2E8F0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#17365D]" />
            <span className="text-xs font-bold text-[#1E293B]">Select Enrolled Child:</span>
          </div>
          <div className="flex items-center gap-2">
            {children.map((child) => {
              const cId = child.id || child.student_id;
              return (
                <button
                  key={cId}
                  type="button"
                  onClick={() => setSelectedChildId(cId)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                    selectedChildId === cId ? 'bg-[#17365D] text-white' : 'bg-white border border-[#E2E8F0] text-[#64748B]'
                  }`}
                >
                  {child.student_name || child.first_name} ({child.admission_number})
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12"><LoadingState message="Loading transport allocation..." /></div>
      ) : !activeAlloc ? (
        <Card className="p-12 text-center">
          <Bus className="w-12 h-12 text-[#94A3B8] mx-auto mb-3" />
          <h3 className="text-base font-bold text-[#1E293B]">No Active Transport Allocation</h3>
          <p className="text-xs text-[#64748B] mt-1">No school bus route is currently assigned.</p>
        </Card>
      ) : (
        <Card className="p-6 border border-[#E2E8F0] space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-[#F1F5F9]">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-[#17365D]/10 text-[#17365D]"><Bus className="w-6 h-6" /></div>
              <div>
                <h3 className="text-lg font-bold text-[#17365D]">{activeAlloc.route_name}</h3>
                <p className="text-xs text-[#64748B]">Vehicle: {activeAlloc.vehicle_registration || 'TBD'} ({activeAlloc.vehicle_type})</p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-green-50 text-[#16A34A] text-xs font-bold">ACTIVE</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <span className="text-[#64748B] flex items-center gap-1 mb-1"><MapPin className="w-3.5 h-3.5 text-[#3B82F6]" /> Pickup Stop</span>
              <strong className="text-sm text-[#1E293B] block">{activeAlloc.stop_name}</strong>
              <span className="font-mono text-[#17365D]">Time: {activeAlloc.pickup_time}</span>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <span className="text-[#64748B] flex items-center gap-1 mb-1"><Clock className="w-3.5 h-3.5 text-[#16A34A]" /> Drop-Off Stop</span>
              <strong className="text-sm text-[#1E293B] block">{activeAlloc.drop_stop_name}</strong>
              <span className="font-mono text-[#17365D]">Time: {activeAlloc.drop_time}</span>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <span className="text-[#64748B] flex items-center gap-1 mb-1"><Phone className="w-3.5 h-3.5 text-[#F59E0B]" /> Route Contact</span>
              <strong className="text-sm text-[#1E293B] block">{activeAlloc.driver_name || 'School Transport'}</strong>
              <span className="font-mono text-[#64748B]">{activeAlloc.driver_phone || '—'}</span>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <span className="text-[#64748B] block mb-1">Transport Fee</span>
              <strong className="text-sm font-mono text-[#17365D] block">{formatINR(activeAlloc.transport_fee)}</strong>
              <span className="text-[#64748B]">{activeAlloc.academic_year_name}</span>
            </div>
          </div>
        </Card>
      )}
    </DashboardLayout>
  );
}
