import React, { useState, useEffect } from 'react';
import Button from '../common/Button';
import Input from '../common/Input';
import ConflictWarning from './ConflictWarning';
import { timetableService } from '../../services/timetableService';
import { Clock, ShieldAlert, Sparkles, AlertCircle } from 'lucide-react';

export default function TimetableEntryModal({
  isOpen,
  onClose,
  onSuccess,
  activeEntry = null,
  initialDay = 'MON',
  sectionId,
  academicYearId,
  subjects = [],
  teachers = [],
  assignments = [], // Teacher assignments for valid pairings
}) {
  const [formData, setFormData] = useState({
    day_of_week: initialDay,
    period_number: 1,
    start_time: '08:30',
    end_time: '09:15',
    entry_type: 'LECTURE',
    title: '',
    subject_id: '',
    teacher_id: '',
    room_number: '',
    is_published: true,
  });

  const [conflictErrors, setConflictErrors] = useState(null);
  const [loading, setLoading] = useState(false);
  const [checkingConflict, setCheckingConflict] = useState(false);

  useEffect(() => {
    if (activeEntry) {
      setFormData({
        day_of_week: activeEntry.day_of_week,
        period_number: activeEntry.period_number,
        start_time: activeEntry.start_time,
        end_time: activeEntry.end_time,
        entry_type: activeEntry.entry_type || 'LECTURE',
        title: activeEntry.title || '',
        subject_id: activeEntry.subject || '',
        teacher_id: activeEntry.teacher || '',
        room_number: activeEntry.room_number || '',
        is_published: activeEntry.is_published ?? true,
      });
    } else {
      setFormData((prev) => ({
        ...prev,
        day_of_week: initialDay || 'MON',
        period_number: 1,
        start_time: '08:30',
        end_time: '09:15',
        entry_type: 'LECTURE',
        title: '',
        subject_id: '',
        teacher_id: '',
        room_number: '',
        is_published: true,
      }));
    }
    setConflictErrors(null);
  }, [activeEntry, initialDay, isOpen]);

  // Filter teachers assigned to the selected subject and section
  const availableTeachers = React.useMemo(() => {
    if (!formData.subject_id || !sectionId) return teachers;
    const assignedTeacherIds = assignments
      .filter((a) => a.section === Number(sectionId) && a.subject === Number(formData.subject_id))
      .map((a) => a.teacher);
    return teachers.filter((t) => assignedTeacherIds.includes(t.id));
  }, [formData.subject_id, sectionId, assignments, teachers]);

  // Pre-flight conflict check
  const handleCheckConflict = async () => {
    setCheckingConflict(true);
    setConflictErrors(null);
    try {
      const payload = {
        id: activeEntry ? activeEntry.id : null,
        section_id: Number(sectionId),
        academic_year_id: Number(academicYearId),
        day_of_week: formData.day_of_week,
        period_number: Number(formData.period_number),
        start_time: formData.start_time.length === 5 ? `${formData.start_time}:00` : formData.start_time,
        end_time: formData.end_time.length === 5 ? `${formData.end_time}:00` : formData.end_time,
        entry_type: formData.entry_type,
        subject_id: formData.subject_id ? Number(formData.subject_id) : null,
        teacher_id: formData.teacher_id ? Number(formData.teacher_id) : null,
        room_number: formData.room_number.trim(),
        title: formData.title.trim(),
      };
      await timetableService.validateSlot(payload);
      alert('Verification Passed: No teacher, class or room conflicts detected!');
    } catch (err) {
      if (err.response?.data?.errors) {
        setConflictErrors(err.response.data.errors);
      } else if (err.response?.data) {
        setConflictErrors(err.response.data);
      }
    } finally {
      setCheckingConflict(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setConflictErrors(null);

    try {
      const payload = {
        section: Number(sectionId),
        academic_year: Number(academicYearId),
        day_of_week: formData.day_of_week,
        period_number: Number(formData.period_number),
        start_time: formData.start_time.length === 5 ? `${formData.start_time}:00` : formData.start_time,
        end_time: formData.end_time.length === 5 ? `${formData.end_time}:00` : formData.end_time,
        entry_type: formData.entry_type,
        title: formData.title.trim(),
        subject: formData.subject_id ? Number(formData.subject_id) : null,
        teacher: formData.teacher_id ? Number(formData.teacher_id) : null,
        room_number: formData.room_number.trim(),
        is_published: formData.is_published,
      };

      if (activeEntry) {
        await timetableService.update(activeEntry.id, payload);
      } else {
        await timetableService.create(payload);
      }

      onSuccess();
      onClose();
    } catch (err) {
      if (err.response?.data) {
        setConflictErrors(err.response.data);
      }
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto animate-in fade-in">
      <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-[#E2E8F0] my-8 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
          <h3 className="text-lg font-bold text-[#17365D]">
            {activeEntry ? 'Edit Timetable Period' : 'Add Timetable Period'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-[#94A3B8] hover:text-[#1E293B] p-1"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Conflict Alert Banner */}
          <ConflictWarning
            conflictErrors={conflictErrors}
            onDismiss={() => setConflictErrors(null)}
          />

          {/* Entry Type */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
              Period Classification
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { value: 'LECTURE', label: 'Lecture' },
                { value: 'SHORT_BREAK', label: 'Short Break' },
                { value: 'LUNCH_BREAK', label: 'Lunch Break' },
                { value: 'ACTIVITY', label: 'Activity / Free' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFormData({ ...formData, entry_type: opt.value })}
                  className={`py-2 px-2 text-xs font-semibold rounded-xl border text-center transition-all ${
                    formData.entry_type === opt.value
                      ? 'bg-[#17365D] text-white border-[#17365D] shadow-xs'
                      : 'bg-white border-[#E2E8F0] text-[#64748B] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Weekday & Period Number */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                Weekday
              </label>
              <select
                value={formData.day_of_week}
                onChange={(e) => setFormData({ ...formData, day_of_week: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
              >
                <option value="MON">Monday</option>
                <option value="TUE">Tuesday</option>
                <option value="WED">Wednesday</option>
                <option value="THU">Thursday</option>
                <option value="FRI">Friday</option>
                <option value="SAT">Saturday</option>
              </select>
            </div>

            <Input
              label="Period Number"
              type="number"
              min={1}
              max={12}
              required
              value={formData.period_number}
              onChange={(e) => setFormData({ ...formData, period_number: e.target.value })}
            />
          </div>

          {/* Timings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Start Time"
              type="time"
              required
              value={formData.start_time}
              onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
            />
            <Input
              label="End Time"
              type="time"
              required
              value={formData.end_time}
              onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
            />
          </div>

          {/* Subject & Teacher (for Lecture) OR Title (for Breaks) */}
          {formData.entry_type === 'LECTURE' ? (
            <div className="space-y-4 pt-2 border-t border-[#F1F5F9]">
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                  Subject <span className="text-[#DC2626]">*</span>
                </label>
                <select
                  value={formData.subject_id}
                  onChange={(e) =>
                    setFormData({ ...formData, subject_id: e.target.value, teacher_id: '' })
                  }
                  required
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                >
                  <option value="">Select Subject</option>
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name} ({sub.subject_code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                  Assigned Teacher <span className="text-[#DC2626]">*</span>
                </label>
                <select
                  value={formData.teacher_id}
                  onChange={(e) => setFormData({ ...formData, teacher_id: e.target.value })}
                  required
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                >
                  <option value="">Select Faculty</option>
                  {availableTeachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name} ({t.employee_id})
                    </option>
                  ))}
                </select>
                {formData.subject_id && availableTeachers.length === 0 && (
                  <p className="text-[11px] text-[#F59E0B] mt-1 font-medium">
                    Notice: No teacher is officially assigned to this subject and section yet. Please configure in Teacher Assignments.
                  </p>
                )}
              </div>

              <Input
                label="Classroom / Lab Allocation"
                value={formData.room_number}
                onChange={(e) => setFormData({ ...formData, room_number: e.target.value })}
                placeholder="e.g. Room 101, Science Lab 2"
              />
            </div>
          ) : (
            <div className="pt-2 border-t border-[#F1F5F9]">
              <Input
                label="Break / Activity Title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. Recess & Snack Time, Morning Assembly"
              />
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-between pt-4 border-t border-[#E2E8F0]">
            <Button
              variant="outline"
              size="md"
              type="button"
              onClick={handleCheckConflict}
              disabled={checkingConflict || loading}
            >
              {checkingConflict ? 'Validating...' : 'Check Conflicts'}
            </Button>

            <div className="flex items-center gap-3">
              <Button
                variant="secondary"
                size="md"
                type="button"
                onClick={onClose}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="md"
                type="submit"
                disabled={loading}
              >
                {loading ? 'Saving...' : activeEntry ? 'Update Period' : 'Save Period'}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
