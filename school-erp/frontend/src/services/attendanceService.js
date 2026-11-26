import api from './api';

export const attendanceService = {
  // Query attendance records with filters
  getAll: async (params = {}) => {
    const response = await api.get('/attendance/', { params });
    return response.data;
  },

  getById: async (id) => {
    const response = await api.get(`/attendance/${id}/`);
    return response.data;
  },

  // Single attendance record
  create: async (data) => {
    const response = await api.post('/attendance/', data);
    return response.data;
  },

  update: async (id, data) => {
    const response = await api.patch(`/attendance/${id}/`, data);
    return response.data;
  },

  delete: async (id) => {
    const response = await api.delete(`/attendance/${id}/`);
    return response.data;
  },

  // Bulk attendance marking for an entire class section
  bulkMark: async (data) => {
    const response = await api.post('/attendance/bulk-mark/', data);
    return response.data;
  },

  // Summaries
  getDailySummary: async (params = {}) => {
    const response = await api.get('/attendance/daily-summary/', { params });
    return response.data;
  },

  getStudentSummary: async (params = {}) => {
    const response = await api.get('/attendance/student-summary/', { params });
    return response.data;
  },

  // Export CSV
  exportCsv: async (params = {}) => {
    const response = await api.get('/attendance/export-csv/', {
      params,
      responseType: 'blob',
    });
    return response.data;
  },
};
