import React, { useState, useEffect } from 'react';
import { Award, Printer, Users, CheckCircle2, XCircle } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import ReportCardPrintModal from '../../components/examinations/ReportCardPrintModal';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import LoadingState from '../../components/dashboard/LoadingState';
import { examService } from '../../services/examService';
import { dashboardService } from '../../services/dashboardService';
import { useAuth } from '../../context/AuthContext';

export default function StudentParentResults() {
  const { user } = useAuth();
  const isParent = user?.role === 'PARENT';

  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState(null);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeReportCard, setActiveReportCard] = useState(null);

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

    const loadResults = async () => {
      try {
        setLoading(true);
        const params = isParent && selectedChildId ? { student_id: selectedChildId } : {};
        const res = await examService.getStudentResults(params);
        setResults(res.results || []);
      } catch (err) {
        console.error('Failed to load examination results', err);
      } finally {
        setLoading(false);
      }
    };
    loadResults();
  }, [isParent, selectedChildId]);

  const handleOpenReportCard = async (examId) => {
    try {
      const params = { exam_id: examId };
      if (isParent && selectedChildId) params.student_id = selectedChildId;
      const card = await examService.getReportCard(params);
      setActiveReportCard(card);
    } catch (err) {
      alert('Report card is not available yet.');
    }
  };

  return (
    <DashboardLayout>
      <PageHeader
        title="Examination Results & Report Cards"
        subtitle="View official published examination marks, grades, class ranks, and printable A4 report cards."
        breadcrumbs={[
          { label: isParent ? 'Parent' : 'Student', path: isParent ? '/parent/dashboard' : '/student/dashboard' },
          { label: 'Examinations & Results' },
        ]}
        badge="Published Results"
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
              const isSelected = selectedChildId === cId;
              return (
                <button
                  key={cId}
                  type="button"
                  onClick={() => setSelectedChildId(cId)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                    isSelected ? 'bg-[#17365D] text-white shadow-xs' : 'bg-white border border-[#E2E8F0] text-[#64748B]'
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
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12"><LoadingState message="Loading published results..." /></div>
      ) : results.length === 0 ? (
        <Card className="p-12 text-center">
          <Award className="w-12 h-12 text-[#94A3B8] mx-auto mb-3" />
          <h3 className="text-base font-bold text-[#1E293B]">No Published Results Yet</h3>
          <p className="text-xs text-[#64748B] mt-1">Official results and report cards will appear here once published by the Principal.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {results.map((r) => (
            <Card key={r.exam_id} className="p-6 border border-[#E2E8F0] flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between pb-3 border-b border-[#F1F5F9]">
                  <div>
                    <h3 className="text-base font-bold text-[#17365D]">{r.exam_name}</h3>
                    <p className="text-xs text-[#64748B]">{r.exam_type} • {r.academic_year}</p>
                  </div>
                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                    r.overall_status === 'PASS' ? 'bg-green-50 text-[#16A34A]' : 'bg-red-50 text-[#DC2626]'
                  }`}>
                    {r.overall_status === 'PASS' ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                    {r.overall_status}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 my-4 text-center">
                  <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <span className="text-[11px] text-[#64748B] block">Percentage</span>
                    <strong className="text-lg font-extrabold text-[#17365D]">{r.overall_percentage || '—'}%</strong>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <span className="text-[11px] text-[#64748B] block">Grade</span>
                    <strong className="text-lg font-extrabold text-[#17365D]">{r.overall_grade || '—'}</strong>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <span className="text-[11px] text-[#64748B] block">Total</span>
                    <strong className="text-sm font-bold text-[#1E293B]">{r.total_obtained}/{r.total_maximum}</strong>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#F1F5F9] flex justify-end">
                <Button variant="primary" size="sm" icon={Printer} onClick={() => handleOpenReportCard(r.exam_id)}>
                  View & Print Report Card
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ReportCardPrintModal isOpen={!!activeReportCard} onClose={() => setActiveReportCard(null)} reportCard={activeReportCard} />
    </DashboardLayout>
  );
}
