import api from './api';

export const eventService = {
  getAll: async (params = {}) => {
    const response = await api.get('/events/items/', { params });
    return response.data;
  },

  getById: async (id) => {
    const response = await api.get(`/events/items/${id}/`);
    return response.data;
  },

  create: async (payload) => {
    const isFormData = payload instanceof FormData;
    const response = await api.post('/events/items/', payload, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : {},
    });
    return response.data;
  },

  update: async (id, payload) => {
    const isFormData = payload instanceof FormData;
    const response = await api.patch(`/events/items/${id}/`, payload, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : {},
    });
    return response.data;
  },

  remove: async (id) => {
    const response = await api.delete(`/events/items/${id}/`);
    return response.data;
  },

  publish: async (id) => {
    const response = await api.post(`/events/items/${id}/publish/`);
    return response.data;
  },

  cancel: async (id, reason = '') => {
    const response = await api.post(`/events/items/${id}/cancel/`, { reason });
    return response.data;
  },

  complete: async (id) => {
    const response = await api.post(`/events/items/${id}/complete/`);
    return response.data;
  },

  register: async (id, notes = '') => {
    const response = await api.post(`/events/items/${id}/register/`, { notes });
    return response.data;
  },

  unregister: async (id) => {
    const response = await api.post(`/events/items/${id}/unregister/`);
    return response.data;
  },

  getRegistrations: async (id) => {
    const response = await api.get(`/events/items/${id}/registrations/`);
    return response.data;
  },
};
