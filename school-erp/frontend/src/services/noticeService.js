import api from './api';

export const noticeService = {
  getAll: async (params = {}) => {
    const response = await api.get('/notices/', { params });
    return response.data;
  },

  getById: async (id) => {
    const response = await api.get(`/notices/${id}/`);
    return response.data;
  },

  create: async (data) => {
    const isFormData = data instanceof FormData;
    const response = await api.post('/notices/', data, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
    });
    return response.data;
  },

  update: async (id, data) => {
    const isFormData = data instanceof FormData;
    const response = await api.patch(`/notices/${id}/`, data, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
    });
    return response.data;
  },

  delete: async (id) => {
    const response = await api.delete(`/notices/${id}/`);
    return response.data;
  },

  publish: async (id) => {
    const response = await api.post(`/notices/${id}/publish/`);
    return response.data;
  },

  togglePin: async (id) => {
    const response = await api.post(`/notices/${id}/pin/`);
    return response.data;
  },

  downloadAttachment: async (id) => {
    const response = await api.get(`/notices/${id}/download/`, {
      responseType: 'blob',
    });
    return response;
  },
};
