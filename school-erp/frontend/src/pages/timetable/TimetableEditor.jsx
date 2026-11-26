import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Table2,
  Building2,
  Copy,
  Printer,
  Plus,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import WeeklyTimetableGrid from '../../components/timetable/WeeklyTimetableGrid';
import TimetableEntryModal from '../../components/timetable/TimetableEntryModal';
import TimetablePrintView from '../../components/timetable/TimetablePrintView';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import LoadingState from '../../components/dashboard/LoadingState';
import { timetableService } from '../../services/timetableService';
import { academicService, teacherService } from '../../services/academicService';

export default function TimetableEditor() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [sections, setSections] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [assignments, setAssignments] = useState([]);

  const [selectedSection, setSelectedSection] = useState(searchParams.get('section_id') || '');
  const [selectedYear, setSelectedYear] = useState('');
  const [scheduleData, setScheduleData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [isSlotModalOpen, setIsSlotModalOpen] = useState(false);
  const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);
  const [isPrintOpen, setIsPrintOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const [activeEntry, setActiveEntry] = useState(null);
  const [selectedDayForSlot, setSelectedDayForSlot] = useState('MON');
  const [copySourceSection, setCopySourceSection] = useState('');
  const [copyOverwrite, setCopyOverwrite] = useState(true);
  const [copyLoading, setCopyLoading] = useState(false);

  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Initial metadata fetch
  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        const [secRes, yrRes, subRes, teaRes, asgRes] = await Promise.all([
          academicService.getSections({ page_size: 100 }),
          academicService.getYears(),
          academicService.getSubjects({ page_size: 100 }),
          teacherService.getAll({ page_size: 100 }),
          academicService.getAssignments({ page_size: 200 }),
        ]);

        const secList = secRes.results || secRes;
        const yrList = yrRes.results || yrRes;
        setSections(secList);
        setAcademicYears(yrList);
        setSubjects(subRes.results || subRes);
        setTeachers(teaRes.results || teaRes);
        setAssignments(asgRes.results || asgRes);

        const activeYr = yrList.find((y) => y.is_active);
        if (activeYr) setSelectedYear(String(activeYr.id));

        if (!selectedSection && secList.length > 0) {
          setSelectedSection(String(secList[0].id));
        }
      } catch (err) {
        console.error('Failed to load academic metadata', err);
      }
    };
    fetchMetadata();
  }, []);

  // Load timetable for selected section
  const loadSchedule = async () => {
    if (!selectedSection) return;
    try {
      setLoading(true);
      const res = await timetableService.getClassView({ section_id: selectedSection });
      setScheduleData(res);
    } catch (err) {
      showToast('Failed to load section timetable.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSchedule();
  }, [selectedSection]);

  const handleOpenAddSlot = (day = 'MON') => {
    setActiveEntry(null);
    setSelectedDayForSlot(day);
    setIsSlotModalOpen(true);
  };

  const handleOpenEditSlot = (entry) => {
    setActiveEntry(entry);
    setSelectedDayForSlot(entry.day_of_week);
    setIsSlotModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!activeEntry) return;
    try {
      await timetableService.delete(activeEntry.id);
      showToast('Timetable period removed.');
      setIsDeleteModalOpen(false);
      loadSchedule();
    } catch (err) {
      showToast('Failed to delete timetable period.', 'error');
    }
  };

  const handleCopySection = async (e) => {
    e.preventDefault();
    if (!copySourceSection || !selectedSection || !selectedYear) return;
    setCopyLoading(true);
    try {
      await timetableService.copySection({
        source_section_id: Number(copySourceSection),
        target_section_id: Number(selectedSection),
        academic_year_id: Number(selectedYear),
        overwrite: copyOverwrite,
      });
      showToast('Timetable cloned successfully into current section.');
      setIsCopyModalOpen(false);
      loadSchedule();
    } catch (err) {
      showToast('Failed to copy timetable. Verify source entries.', 'error');
    } finally {
      setCopyLoading(false);
    }
  };

  const handleTogglePublish = async () => {
    if (!selectedSection) return;
    try {
      await timetableService.togglePublish({
        section_id: Number(selectedSection),
        is_published: true,
      });
      showToast('Timetable published to students and parents.');
      loadSchedule();
    } catch (err) {
      showToast('Failed to update publication status.', 'error');
    }
  };

  const currentSectionObj = sections.find((s) => s.id === Number(selectedSection));

  return (
    <DashboardLayout>
      <PageHeader
        title="Weekly Timetable Editor"
        subtitle={`Interactive visual scheduling matrix for ${currentSectionObj ? `${currentSectionObj.academic_class_name} - ${currentSectionObj.name}` : 'Sections'}`}
        breadcrumbs={[
          { label: 'Principal', path: '/principal/dashboard' },
          { label: 'Timetable', path: '/principal/timetable' },
          { label: 'Matrix Editor' },
        ]}
        badge="Visual Drag & Slot Matrix"
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="md"
              icon={Copy}
              onClick={() => setIsCopyModalOpen(true)}
              disabled={!selectedSection}
            >
              Copy From Section
            </Button>
            <Button
              variant="secondary"
              size="md"
              icon={Printer}
              onClick={() => setIsPrintOpen(true)}
              disabled={!scheduleData}
            >
              Print Schedule
            </Button>
            <Button
              variant="primary"
              size="md"
              icon={Plus}
              onClick={() => handleOpenAddSlot('MON')}
              disabled={!selectedSection}
            >
              Add Period Slot
            </Button>
          </div>
        }
      />

      {/* Toast Alert */}
      {toastMessage && (
        <div
          className={`mb-6 p-4 rounded-2xl text-white flex items-center justify-between text-xs animate-in fade-in ${
            toastMessage.type === 'error' ? 'bg-[#DC2626]' : 'bg-[#17365D]'
          }`}
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>{toastMessage.message}</span>
          </div>
          <button onClick={() => setToastMessage(null)} className="font-bold underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Selector Toolbar */}
      <Card className="p-4 mb-6 border border-[#E2E8F0] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#64748B]" />
            <select
              value={selectedSection}
              onChange={(e) => {
                setSelectedSection(e.target.value);
                setSearchParams({ section_id: e.target.value });
              }}
              className="px-3.5 py-2 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] font-bold focus:border-[#17365D] outline-none cursor-pointer"
            >
              <option value="">Select Class Section</option>
              {sections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.academic_class_name} - {sec.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="px-3.5 py-2 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none cursor-pointer"
            >
              <option value="">Select Academic Cycle</option>
              {academicYears.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name} {y.is_active ? '(Active Cycle)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            icon={Eye}
            onClick={handleTogglePublish}
            disabled={!selectedSection}
          >
            Publish to Students
          </Button>
        </div>
      </Card>

      {/* Grid Display */}
      {loading || !scheduleData ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12">
          <LoadingState message="Loading weekly timetable matrix..." />
        </div>
      ) : (
        <WeeklyTimetableGrid
          schedule={scheduleData.schedule}
          isEditable={true}
          onAddSlot={handleOpenAddSlot}
          onEditEntry={handleOpenEditSlot}
          onDeleteEntry={(entry) => {
            setActiveEntry(entry);
            setIsDeleteModalOpen(true);
          }}
          role="PRINCIPAL"
        />
      )}

      {/* Timetable Period Add / Edit Modal */}
      <TimetableEntryModal
        isOpen={isSlotModalOpen}
        onClose={() => setIsSlotModalOpen(false)}
        onSuccess={() => {
          showToast('Timetable period saved successfully.');
          loadSchedule();
        }}
        activeEntry={activeEntry}
        initialDay={selectedDayForSlot}
        sectionId={selectedSection}
        academicYearId={selectedYear}
        subjects={subjects}
        teachers={teachers}
        assignments={assignments}
      />

      {/* Copy Timetable from Another Section Modal */}
      {isCopyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-[#E2E8F0] overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#17365D]">Copy Timetable</h3>
              <button
                type="button"
                onClick={() => setIsCopyModalOpen(false)}
                className="text-[#94A3B8] hover:text-[#1E293B] p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCopySection} className="p-6 space-y-4">
              <p className="text-xs text-[#64748B]">
                Copy all scheduled periods from another cohort into{' '}
                <span className="font-bold text-[#1E293B]">{scheduleData?.full_name}</span>.
              </p>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                  Source Class Section <span className="text-[#DC2626]">*</span>
                </label>
                <select
                  value={copySourceSection}
                  onChange={(e) => setCopySourceSection(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                >
                  <option value="">Choose Source Section</option>
                  {sections
                    .filter((s) => s.id !== Number(selectedSection))
                    .map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        {sec.academic_class_name} - {sec.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="overwrite"
                  checked={copyOverwrite}
                  onChange={(e) => setCopyOverwrite(e.target.checked)}
                  className="rounded text-[#17365D] focus:ring-[#17365D]"
                />
                <label htmlFor="overwrite" className="text-xs text-[#1E293B] font-medium">
                  Replace existing periods in current section
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
                <Button
                  variant="secondary"
                  size="md"
                  type="button"
                  onClick={() => setIsCopyModalOpen(false)}
                  disabled={copyLoading}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  type="submit"
                  disabled={copyLoading || !copySourceSection}
                >
                  {copyLoading ? 'Cloning...' : 'Confirm Copy'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        variant="danger"
        title="Remove Period Slot"
        message={`Are you sure you want to remove Period ${activeEntry?.period_number} (${activeEntry?.subject_name}) on ${activeEntry?.day_name}?`}
        confirmText="Yes, Remove Slot"
      />

      {/* Print Preview Sheet */}
      <TimetablePrintView
        isOpen={isPrintOpen}
        onClose={() => setIsPrintOpen(false)}
        title={`Class Timetable: ${scheduleData?.full_name || ''}`}
        subtitle="Official Class Schedule"
        schedule={scheduleData?.schedule || {}}
        academicYear={scheduleData?.academic_year || '2026-2027'}
      />
    </DashboardLayout>
  );
}
