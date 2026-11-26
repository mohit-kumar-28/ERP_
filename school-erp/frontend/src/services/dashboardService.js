import api from './api';

export const dashboardService = {
  getCurrentUser: async () => {
    const response = await api.get('/auth/me/');
    return response.data;
  },

  getParentChildren: async () => {
    const response = await api.get('/auth/parent/children/');
    return response.data;
  },

  getPrincipalMetrics: async () => {
    const response = await api.get('/reports/dashboard/principal/');
    return response.data;
  },

  getTeacherMetrics: async () => {
    const response = await api.get('/reports/dashboard/teacher/');
    return response.data;
  },

  getStudentMetrics: async () => {
    const response = await api.get('/reports/dashboard/student/');
    return response.data;
  },

  getParentChildMetrics: async (childId) => {
    const response = await api.get('/reports/dashboard/parent/', {
      params: childId ? { student_id: childId } : {},
    });
    return response.data;
  },

  getNotifications: async () => {
    const response = await api.get('/notifications/items/', { params: { page: 1 } });
    return response.data?.results || response.data || [];
  },
};
