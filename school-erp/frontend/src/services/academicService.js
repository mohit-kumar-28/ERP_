import api from './api';

export const studentService = {
  getAll: async (params = {}) => {
    const response = await api.get('/students/', { params });
    return response.data;
  },
  getById: async (id) => {
    const response = await api.get(`/students/${id}/`);
    return response.data;
  },
  create: async (data) => {
    const response = await api.post('/students/', data);
    return response.data;
  },
  update: async (id, data) => {
    const response = await api.put(`/students/${id}/`, data);
    return response.data;
  },
  partialUpdate: async (id, data) => {
    const response = await api.patch(`/students/${id}/`, data);
    return response.data;
  },
  delete: async (id) => {
    const response = await api.delete(`/students/${id}/`);
    return response.data;
  },
  toggleStatus: async (id) => {
    const response = await api.post(`/students/${id}/toggle_status/`);
    return response.data;
  },
};

export const teacherService = {
  getAll: async (params = {}) => {
    const response = await api.get('/teachers/', { params });
    return response.data;
  },
  getById: async (id) => {
    const response = await api.get(`/teachers/${id}/`);
    return response.data;
  },
  create: async (data) => {
    const response = await api.post('/teachers/', data);
    return response.data;
  },
  update: async (id, data) => {
    const response = await api.put(`/teachers/${id}/`, data);
    return response.data;
  },
  partialUpdate: async (id, data) => {
    const response = await api.patch(`/teachers/${id}/`, data);
    return response.data;
  },
  delete: async (id) => {
    const response = await api.delete(`/teachers/${id}/`);
    return response.data;
  },
  toggleStatus: async (id) => {
    const response = await api.post(`/teachers/${id}/toggle_status/`);
    return response.data;
  },
};

export const academicService = {
  // Academic Years
  getYears: async (params = {}) => {
    const response = await api.get('/academics/academic-years/', { params });
    return response.data;
  },
  createYear: async (data) => {
    const response = await api.post('/academics/academic-years/', data);
    return response.data;
  },

  // Classes
  getClasses: async (params = {}) => {
    const response = await api.get('/academics/classes/', { params });
    return response.data;
  },
  createClass: async (data) => {
    const response = await api.post('/academics/classes/', data);
    return response.data;
  },
  updateClass: async (id, data) => {
    const response = await api.put(`/academics/classes/${id}/`, data);
    return response.data;
  },
  deleteClass: async (id) => {
    const response = await api.delete(`/academics/classes/${id}/`);
    return response.data;
  },

  // Sections
  getSections: async (params = {}) => {
    const response = await api.get('/academics/sections/', { params });
    return response.data;
  },
  createSection: async (data) => {
    const response = await api.post('/academics/sections/', data);
    return response.data;
  },
  updateSection: async (id, data) => {
    const response = await api.put(`/academics/sections/${id}/`, data);
    return response.data;
  },
  deleteSection: async (id) => {
    const response = await api.delete(`/academics/sections/${id}/`);
    return response.data;
  },

  // Subjects
  getSubjects: async (params = {}) => {
    const response = await api.get('/academics/subjects/', { params });
    return response.data;
  },
  createSubject: async (data) => {
    const response = await api.post('/academics/subjects/', data);
    return response.data;
  },
  updateSubject: async (id, data) => {
    const response = await api.put(`/academics/subjects/${id}/`, data);
    return response.data;
  },
  deleteSubject: async (id) => {
    const response = await api.delete(`/academics/subjects/${id}/`);
    return response.data;
  },

  // Teacher Assignments
  getAssignments: async (params = {}) => {
    const response = await api.get('/academics/assignments/', { params });
    return response.data;
  },
  createAssignment: async (data) => {
    const response = await api.post('/academics/assignments/', data);
    return response.data;
  },
  deleteAssignment: async (id) => {
    const response = await api.delete(`/academics/assignments/${id}/`);
    return response.data;
  },
};

export const parentService = {
  getAll: async (params = {}) => {
    const response = await api.get('/parents/', { params });
    return response.data;
  },
  getById: async (id) => {
    const response = await api.get(`/parents/${id}/`);
    return response.data;
  },
  create: async (data) => {
    const response = await api.post('/parents/', data);
    return response.data;
  },
};
