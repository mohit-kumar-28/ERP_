import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import LandingPage from '../pages/LandingPage';
import PortalSelection from '../pages/PortalSelection';

// Auth Login Pages
import PrincipalLogin from '../pages/auth/PrincipalLogin';
import TeacherLogin from '../pages/auth/TeacherLogin';
import StudentLogin from '../pages/auth/StudentLogin';
import ParentLogin from '../pages/auth/ParentLogin';

// Protected Dashboard Views
import PrincipalDashboard from '../pages/dashboards/PrincipalDashboard';
import TeacherDashboard from '../pages/dashboards/TeacherDashboard';
import StudentDashboard from '../pages/dashboards/StudentDashboard';
import ParentDashboard from '../pages/dashboards/ParentDashboard';
import ModulePlaceholder from '../pages/dashboards/ModulePlaceholder';

// Phase 6 Academic Management Pages
import StudentManagement from '../pages/management/StudentManagement';
import TeacherManagement from '../pages/management/TeacherManagement';
import ClassManagement from '../pages/management/ClassManagement';
import SubjectManagement from '../pages/management/SubjectManagement';
import AssignmentManagement from '../pages/management/AssignmentManagement';

// Phase 7 Attendance Management Pages
import AttendanceDashboard from '../pages/attendance/AttendanceDashboard';
import MarkAttendance from '../pages/attendance/MarkAttendance';
import AttendanceHistory from '../pages/attendance/AttendanceHistory';
import AttendanceReports from '../pages/attendance/AttendanceReports';
import StudentAttendance from '../pages/attendance/StudentAttendance';
import ParentAttendance from '../pages/attendance/ParentAttendance';

// Phase 8 Timetable Management Pages
import TimetableDashboard from '../pages/timetable/TimetableDashboard';
import TimetableEditor from '../pages/timetable/TimetableEditor';
import TeacherTimetable from '../pages/timetable/TeacherTimetable';
import StudentTimetable from '../pages/timetable/StudentTimetable';
import ParentTimetable from '../pages/timetable/ParentTimetable';

// Phase 9 Homework Management Pages
import HomeworkManagement from '../pages/homework/HomeworkManagement';
import TeacherSubmissions from '../pages/homework/TeacherSubmissions';
import StudentHomework from '../pages/homework/StudentHomework';
import ParentHomework from '../pages/homework/ParentHomework';

// Phase 10 Notice Board & Notification Center Pages
import NoticeBoard from '../pages/notices/NoticeBoard';
import NotificationCenter from '../pages/notifications/NotificationCenter';

// Phase 11 Fee Management Pages
import PrincipalFeeManagement from '../pages/fees/PrincipalFeeManagement';
import StudentParentFees from '../pages/fees/StudentParentFees';

// Phase 12 Examination & Results Pages
import PrincipalExamManagement from '../pages/examinations/PrincipalExamManagement';
import TeacherMarksEntry from '../pages/examinations/TeacherMarksEntry';
import StudentParentResults from '../pages/examinations/StudentParentResults';

// Phase 13 Transport Management Pages
import PrincipalTransportManagement from '../pages/transport/PrincipalTransportManagement';
import StudentParentTransport from '../pages/transport/StudentParentTransport';

// Phase 14 Events, Reports & Audit Log Pages
import EventsPage from '../pages/events/EventsPage';
import PrincipalReportsDashboard from '../pages/reports/PrincipalReportsDashboard';

// School Setup & User Account Management Pages
import ChangePasswordPage from '../pages/auth/ChangePasswordPage';
import UserManagement from '../pages/management/UserManagement';

// Route Guard
import ProtectedRoute from './ProtectedRoute';

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public Pages */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<PortalSelection />} />
      <Route path="/portals" element={<PortalSelection />} />
      <Route path="/portal-selection" element={<PortalSelection />} />

      {/* Role-Specific Portal Login Entry Points */}
      <Route path="/login/principal" element={<PrincipalLogin />} />
      <Route path="/login/teacher" element={<TeacherLogin />} />
      <Route path="/login/student" element={<StudentLogin />} />
      <Route path="/login/parent" element={<ParentLogin />} />

      {/* Forced & Voluntary Password Change Route */}
      <Route
        path="/change-password"
        element={
          <ProtectedRoute allowMustChangePassword={true}>
            <ChangePasswordPage />
          </ProtectedRoute>
        }
      />

      {/* Principal Portal Routes */}
      <Route
        path="/principal/users"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <UserManagement />
          </ProtectedRoute>
        }
      />
      <Route
        path="/principal/dashboard"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <PrincipalDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/principal/students"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <StudentManagement />
          </ProtectedRoute>
        }
      />
      <Route
        path="/principal/teachers"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <TeacherManagement />
          </ProtectedRoute>
        }
      />
      <Route
        path="/principal/classes"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <ClassManagement />
          </ProtectedRoute>
        }
      />
      <Route
        path="/principal/subjects"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <SubjectManagement />
          </ProtectedRoute>
        }
      />
      <Route
        path="/principal/assignments"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <AssignmentManagement />
          </ProtectedRoute>
        }
      />
      {/* Principal Phase 7 Attendance Routes */}
      <Route
        path="/principal/attendance"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <AttendanceDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/principal/attendance/mark"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <MarkAttendance />
          </ProtectedRoute>
        }
      />
      <Route
        path="/principal/attendance/history"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <AttendanceHistory />
          </ProtectedRoute>
        }
      />
      <Route
        path="/principal/attendance/reports"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <AttendanceReports />
          </ProtectedRoute>
        }
      />
      {/* Principal Phase 8 Timetable Routes */}
      <Route
        path="/principal/timetable"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <TimetableDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/principal/timetable/editor"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <TimetableEditor />
          </ProtectedRoute>
        }
      />
      {/* Principal Phase 9 Homework Routes */}
      <Route
        path="/principal/homework"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <HomeworkManagement />
          </ProtectedRoute>
        }
      />
      <Route
        path="/principal/homework/submissions"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <TeacherSubmissions />
          </ProtectedRoute>
        }
      />
      {/* Principal Phase 10 Notice & Notification Routes */}
      <Route
        path="/principal/notices"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <NoticeBoard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/principal/notifications"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <NotificationCenter />
          </ProtectedRoute>
        }
      />
      {/* Principal Phase 11 Fee Management Route */}
      <Route
        path="/principal/fees"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <PrincipalFeeManagement />
          </ProtectedRoute>
        }
      />
      {/* Principal Phase 12 Examination Route */}
      <Route
        path="/principal/examinations"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <PrincipalExamManagement />
          </ProtectedRoute>
        }
      />
      {/* Principal Phase 13 Transport Route */}
      <Route
        path="/principal/transport"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <PrincipalTransportManagement />
          </ProtectedRoute>
        }
      />
      {/* Principal Phase 14 Events, Reports & Audit Logs Routes */}
      <Route
        path="/principal/events"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <EventsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/principal/reports"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <PrincipalReportsDashboard initialTab="overview" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/principal/audit-logs"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <PrincipalReportsDashboard initialTab="audit" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/principal/:module"
        element={
          <ProtectedRoute allowedRoles={['PRINCIPAL']}>
            <ModulePlaceholder />
          </ProtectedRoute>
        }
      />

      {/* Teacher Portal Routes */}
      <Route
        path="/teacher/dashboard"
        element={
          <ProtectedRoute allowedRoles={['TEACHER']}>
            <TeacherDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacher/classes"
        element={
          <ProtectedRoute allowedRoles={['TEACHER']}>
            <ClassManagement />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacher/subjects"
        element={
          <ProtectedRoute allowedRoles={['TEACHER']}>
            <SubjectManagement />
          </ProtectedRoute>
        }
      />
      {/* Teacher Phase 7 Attendance Routes */}
      <Route
        path="/teacher/attendance"
        element={
          <ProtectedRoute allowedRoles={['TEACHER']}>
            <MarkAttendance />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacher/attendance/history"
        element={
          <ProtectedRoute allowedRoles={['TEACHER']}>
            <AttendanceHistory />
          </ProtectedRoute>
        }
      />
      {/* Teacher Phase 8 Timetable Route */}
      <Route
        path="/teacher/timetable"
        element={
          <ProtectedRoute allowedRoles={['TEACHER']}>
            <TeacherTimetable />
          </ProtectedRoute>
        }
      />
      {/* Teacher Phase 9 Homework Routes */}
      <Route
        path="/teacher/homework"
        element={
          <ProtectedRoute allowedRoles={['TEACHER']}>
            <HomeworkManagement />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacher/homework/submissions"
        element={
          <ProtectedRoute allowedRoles={['TEACHER']}>
            <TeacherSubmissions />
          </ProtectedRoute>
        }
      />
      {/* Teacher Phase 10 Notice & Notification Routes */}
      <Route
        path="/teacher/notices"
        element={
          <ProtectedRoute allowedRoles={['TEACHER']}>
            <NoticeBoard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacher/notifications"
        element={
          <ProtectedRoute allowedRoles={['TEACHER']}>
            <NotificationCenter />
          </ProtectedRoute>
        }
      />
      {/* Teacher Phase 14 Events & Reports Routes */}
      <Route
        path="/teacher/events"
        element={
          <ProtectedRoute allowedRoles={['TEACHER']}>
            <EventsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacher/reports"
        element={
          <ProtectedRoute allowedRoles={['TEACHER']}>
            <PrincipalReportsDashboard initialTab="overview" />
          </ProtectedRoute>
        }
      />
      {/* Teacher Phase 12 Examination Route */}
      <Route
        path="/teacher/examinations"
        element={
          <ProtectedRoute allowedRoles={['TEACHER']}>
            <TeacherMarksEntry />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacher/:module"
        element={
          <ProtectedRoute allowedRoles={['TEACHER']}>
            <ModulePlaceholder />
          </ProtectedRoute>
        }
      />

      {/* Student Portal Routes */}
      <Route
        path="/student/dashboard"
        element={
          <ProtectedRoute allowedRoles={['STUDENT']}>
            <StudentDashboard />
          </ProtectedRoute>
        }
      />
      {/* Student Phase 7 Attendance Route */}
      <Route
        path="/student/attendance"
        element={
          <ProtectedRoute allowedRoles={['STUDENT']}>
            <StudentAttendance />
          </ProtectedRoute>
        }
      />
      {/* Student Phase 8 Timetable Route */}
      <Route
        path="/student/timetable"
        element={
          <ProtectedRoute allowedRoles={['STUDENT']}>
            <StudentTimetable />
          </ProtectedRoute>
        }
      />
      {/* Student Phase 9 Homework Route */}
      <Route
        path="/student/homework"
        element={
          <ProtectedRoute allowedRoles={['STUDENT']}>
            <StudentHomework />
          </ProtectedRoute>
        }
      />
      {/* Student Phase 10 Notice & Notification Routes */}
      <Route
        path="/student/notices"
        element={
          <ProtectedRoute allowedRoles={['STUDENT']}>
            <NoticeBoard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/notifications"
        element={
          <ProtectedRoute allowedRoles={['STUDENT']}>
            <NotificationCenter />
          </ProtectedRoute>
        }
      />
      {/* Student Phase 11 Fee Route */}
      <Route
        path="/student/fees"
        element={
          <ProtectedRoute allowedRoles={['STUDENT']}>
            <StudentParentFees />
          </ProtectedRoute>
        }
      />
      {/* Student Phase 12 Examination Route */}
      <Route
        path="/student/examinations"
        element={
          <ProtectedRoute allowedRoles={['STUDENT']}>
            <StudentParentResults />
          </ProtectedRoute>
        }
      />
      {/* Student Phase 13 Transport Route */}
      <Route
        path="/student/transport"
        element={
          <ProtectedRoute allowedRoles={['STUDENT']}>
            <StudentParentTransport />
          </ProtectedRoute>
        }
      />
      {/* Student Phase 14 Events Route */}
      <Route
        path="/student/events"
        element={
          <ProtectedRoute allowedRoles={['STUDENT']}>
            <EventsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/:module"
        element={
          <ProtectedRoute allowedRoles={['STUDENT']}>
            <ModulePlaceholder />
          </ProtectedRoute>
        }
      />

      {/* Parent Portal Routes */}
      <Route
        path="/parent/dashboard"
        element={
          <ProtectedRoute allowedRoles={['PARENT']}>
            <ParentDashboard />
          </ProtectedRoute>
        }
      />
      {/* Parent Phase 7 Attendance Route */}
      <Route
        path="/parent/attendance"
        element={
          <ProtectedRoute allowedRoles={['PARENT']}>
            <ParentAttendance />
          </ProtectedRoute>
        }
      />
      {/* Parent Phase 8 Timetable Route */}
      <Route
        path="/parent/timetable"
        element={
          <ProtectedRoute allowedRoles={['PARENT']}>
            <ParentTimetable />
          </ProtectedRoute>
        }
      />
      {/* Parent Phase 9 Homework Route */}
      <Route
        path="/parent/homework"
        element={
          <ProtectedRoute allowedRoles={['PARENT']}>
            <ParentHomework />
          </ProtectedRoute>
        }
      />
      {/* Parent Phase 10 Notice & Notification Routes */}
      <Route
        path="/parent/notices"
        element={
          <ProtectedRoute allowedRoles={['PARENT']}>
            <NoticeBoard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/parent/notifications"
        element={
          <ProtectedRoute allowedRoles={['PARENT']}>
            <NotificationCenter />
          </ProtectedRoute>
        }
      />
      {/* Parent Phase 11 Fee Route */}
      <Route
        path="/parent/fees"
        element={
          <ProtectedRoute allowedRoles={['PARENT']}>
            <StudentParentFees />
          </ProtectedRoute>
        }
      />
      {/* Parent Phase 12 Examination Route */}
      <Route
        path="/parent/examinations"
        element={
          <ProtectedRoute allowedRoles={['PARENT']}>
            <StudentParentResults />
          </ProtectedRoute>
        }
      />
      {/* Parent Phase 13 Transport Route */}
      <Route
        path="/parent/transport"
        element={
          <ProtectedRoute allowedRoles={['PARENT']}>
            <StudentParentTransport />
          </ProtectedRoute>
        }
      />
      {/* Parent Phase 14 Events Route */}
      <Route
        path="/parent/events"
        element={
          <ProtectedRoute allowedRoles={['PARENT']}>
            <EventsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/parent/:module"
        element={
          <ProtectedRoute allowedRoles={['PARENT']}>
            <ModulePlaceholder />
          </ProtectedRoute>
        }
      />

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
