import api from './api';

export const examService = {
  // Exams
  getExams: async (params = {}) => {
    const response = await api.get('/examinations/', { params });
    return response.data;
  },
  createExam: async (data) => {
    const response = await api.post('/examinations/', data);
    return response.data;
  },
  updateExam: async (id, data) => {
    const response = await api.patch(`/examinations/${id}/`, data);
    return response.data;
  },
  deleteExam: async (id) => {
    const response = await api.delete(`/examinations/${id}/`);
    return response.data;
  },
  publishSchedule: async (id) => {
    const response = await api.post(`/examinations/${id}/publish-schedule/`);
    return response.data;
  },
  previewResults: async (id, params = {}) => {
    const response = await api.get(`/examinations/${id}/preview-results/`, { params });
    return response.data;
  },
  publishResults: async (id) => {
    const response = await api.post(`/examinations/${id}/publish-results/`);
    return response.data;
  },
  unpublishResults: async (id, reason) => {
    const response = await api.post(`/examinations/${id}/unpublish-results/`, { reason });
    return response.data;
  },
  getAnalytics: async (id, params = {}) => {
    const response = await api.get(`/examinations/${id}/analytics/`, { params });
    return response.data;
  },
  exportCsv: async (id, params = {}) => {
    const response = await api.get(`/examinations/${id}/export-csv/`, {
      params,
      responseType: 'blob',
    });
    return response.data;
  },

  // Exam Subjects & Marks Approval
  getExamSubjects: async (params = {}) => {
    const response = await api.get('/examinations/subjects/', { params });
    return response.data;
  },
  createExamSubject: async (data) => {
    const response = await api.post('/examinations/subjects/', data);
    return response.data;
  },
  deleteExamSubject: async (id) => {
    const response = await api.delete(`/examinations/subjects/${id}/`);
    return response.data;
  },
  approveSubjectMarks: async (id, remarks = '') => {
    const response = await api.post(`/examinations/subjects/${id}/approve/`, { remarks });
    return response.data;
  },
  returnSubjectMarks: async (id, remarks) => {
    const response = await api.post(`/examinations/subjects/${id}/return_marks/`, { remarks });
    return response.data;
  },
  lockSubjectMarks: async (id) => {
    const response = await api.post(`/examinations/subjects/${id}/lock/`);
    return response.data;
  },
  unlockSubjectMarks: async (id, reason) => {
    const response = await api.post(`/examinations/subjects/${id}/unlock/`, { reason });
    return response.data;
  },

  // Marks Entry
  getMarks: async (params = {}) => {
    const response = await api.get('/examinations/marks/', { params });
    return response.data;
  },
  bulkSubmitMarks: async (data) => {
    const response = await api.post('/examinations/marks/bulk-entry/', data);
    return response.data;
  },

  // Grading Scale
  getGradeScales: async () => {
    const response = await api.get('/examinations/grades/');
    return response.data;
  },
  seedDefaultGrades: async () => {
    const response = await api.post('/examinations/grades/seed-defaults/');
    return response.data;
  },
  createGradeScale: async (data) => {
    const response = await api.post('/examinations/grades/', data);
    return response.data;
  },
  deleteGradeScale: async (id) => {
    const response = await api.delete(`/examinations/grades/${id}/`);
    return response.data;
  },

  // Results & Report Cards
  getStudentResults: async (params = {}) => {
    const response = await api.get('/examinations/results/student-results/', { params });
    return response.data;
  },
  getReportCard: async (params = {}) => {
    const response = await api.get('/examinations/results/report-card/', { params });
    return response.data;
  },
};
