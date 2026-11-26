import api from './api';

export const homeworkService = {
  // Homework Assignments
  getAll: async (params = {}) => {
    const response = await api.get('/homework/', { params });
    return response.data;
  },

  getById: async (id) => {
    const response = await api.get(`/homework/${id}/`);
    return response.data;
  },

  create: async (data) => {
    const isFormData = data instanceof FormData;
    const response = await api.post('/homework/', data, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
    });
    return response.data;
  },

  update: async (id, data) => {
    const isFormData = data instanceof FormData;
    const response = await api.patch(`/homework/${id}/`, data, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
    });
    return response.data;
  },

  delete: async (id) => {
    const response = await api.delete(`/homework/${id}/`);
    return response.data;
  },

  publish: async (id) => {
    const response = await api.post(`/homework/${id}/publish/`);
    return response.data;
  },

  // Homework Submissions
  getSubmissions: async (params = {}) => {
    const response = await api.get('/homework/submissions/', { params });
    return response.data;
  },

  getSubmissionById: async (id) => {
    const response = await api.get(`/homework/submissions/${id}/`);
    return response.data;
  },

  submitWork: async (data) => {
    const isFormData = data instanceof FormData;
    const response = await api.post('/homework/submissions/', data, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
    });
    return response.data;
  },

  updateSubmission: async (id, data) => {
    const isFormData = data instanceof FormData;
    const response = await api.patch(`/homework/submissions/${id}/`, data, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
    });
    return response.data;
  },

  reviewSubmission: async (id, data) => {
    const response = await api.post(`/homework/submissions/${id}/review/`, data);
    return response.data;
  },

  requestResubmission: async (id, data) => {
    const response = await api.post(`/homework/submissions/${id}/request-resubmission/`, data);
    return response.data;
  },

  // Role Summaries
  getStudentSummary: async () => {
    const response = await api.get('/homework/student-summary/');
    return response.data;
  },

  getTeacherSummary: async () => {
    const response = await api.get('/homework/teacher-summary/');
    return response.data;
  },

  getParentSummary: async (params = {}) => {
    const response = await api.get('/homework/parent-summary/', { params });
    return response.data;
  },

  getPrincipalSummary: async () => {
    const response = await api.get('/homework/principal-summary/');
    return response.data;
  },
};
