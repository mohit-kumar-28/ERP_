import api from './api';

export const timetableService = {
  // Query all timetable entries with filters
  getAll: async (params = {}) => {
    const response = await api.get('/timetable/', { params });
    return response.data;
  },

  getById: async (id) => {
    const response = await api.get(`/timetable/${id}/`);
    return response.data;
  },

  create: async (data) => {
    const response = await api.post('/timetable/', data);
    return response.data;
  },

  update: async (id, data) => {
    const response = await api.patch(`/timetable/${id}/`, data);
    return response.data;
  },

  delete: async (id) => {
    const response = await api.delete(`/timetable/${id}/`);
    return response.data;
  },

  // Pre-flight conflict validation
  validateSlot: async (data) => {
    const response = await api.post('/timetable/validate/', data);
    return response.data;
  },

  // Class & Section weekly view
  getClassView: async (params = {}) => {
    const response = await api.get('/timetable/class-view/', { params });
    return response.data;
  },

  // Teacher teaching schedule
  getTeacherView: async (params = {}) => {
    const response = await api.get('/timetable/teacher-view/', { params });
    return response.data;
  },

  // Student class schedule
  getStudentView: async () => {
    const response = await api.get('/timetable/student-view/');
    return response.data;
  },

  // Parent child schedule
  getParentView: async (params = {}) => {
    const response = await api.get('/timetable/parent-view/', { params });
    return response.data;
  },

  // Copy timetable across sections
  copySection: async (data) => {
    const response = await api.post('/timetable/copy-section/', data);
    return response.data;
  },

  // Toggle publish status for section
  togglePublish: async (data) => {
    const response = await api.post('/timetable/toggle-publish/', data);
    return response.data;
  },

  // Principal dashboard metrics
  getDashboardSummary: async (params = {}) => {
    const response = await api.get('/timetable/dashboard-summary/', { params });
    return response.data;
  },
};
