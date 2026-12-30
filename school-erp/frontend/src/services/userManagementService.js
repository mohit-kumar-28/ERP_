import api from './api';

export const userManagementService = {
  getCatalog: async () => {
    const response = await api.get('/accounts/users/catalog/');
    return response.data;
  },

  getUsers: async (params = {}) => {
    const response = await api.get('/accounts/users/', { params });
    return response.data;
  },

  createUser: async (payload) => {
    const response = await api.post('/accounts/users/', payload);
    return response.data;
  },

  updateUser: async (id, payload) => {
    const response = await api.patch(`/accounts/users/${id}/`, payload);
    return response.data;
  },

  toggleActive: async (id) => {
    const response = await api.post(`/accounts/users/${id}/toggle-active/`);
    return response.data;
  },

  resetPassword: async (id, payload = { generate_temp_password: true }) => {
    const response = await api.post(`/accounts/users/${id}/reset-password/`, payload);
    return response.data;
  },

  assignTeacher: async (id, payload) => {
    const response = await api.post(`/accounts/users/${id}/assign-teacher/`, payload);
    return response.data;
  },

  assignStudentClass: async (id, payload) => {
    const response = await api.post(`/accounts/users/${id}/assign-student-class/`, payload);
    return response.data;
  },

  linkChildren: async (id, payload) => {
    const response = await api.post(`/accounts/users/${id}/link-children/`, payload);
    return response.data;
  },
};
