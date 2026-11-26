import api from './api';

export const transportService = {
  // Vehicles
  getVehicles: async (params = {}) => (await api.get('/transport/vehicles/', { params })).data,
  createVehicle: async (data) => (await api.post('/transport/vehicles/', data)).data,
  updateVehicle: async (id, data) => (await api.patch(`/transport/vehicles/${id}/`, data)).data,
  deleteVehicle: async (id) => (await api.delete(`/transport/vehicles/${id}/`)).data,

  // Drivers
  getDrivers: async (params = {}) => (await api.get('/transport/drivers/', { params })).data,
  createDriver: async (data) => (await api.post('/transport/drivers/', data)).data,
  updateDriver: async (id, data) => (await api.patch(`/transport/drivers/${id}/`, data)).data,
  deleteDriver: async (id) => (await api.delete(`/transport/drivers/${id}/`)).data,

  // Routes & Stops
  getRoutes: async (params = {}) => (await api.get('/transport/routes/', { params })).data,
  createRoute: async (data) => (await api.post('/transport/routes/', data)).data,
  updateRoute: async (id, data) => (await api.patch(`/transport/routes/${id}/`, data)).data,
  getRouteStudentList: async (id) => (await api.get(`/transport/routes/${id}/student-list/`)).data,

  getStops: async (params = {}) => (await api.get('/transport/stops/', { params })).data,
  createStop: async (data) => (await api.post('/transport/stops/', data)).data,
  deleteStop: async (id) => (await api.delete(`/transport/stops/${id}/`)).data,

  // Allocations & Fee Integration
  getAllocations: async (params = {}) => (await api.get('/transport/allocations/', { params })).data,
  createAllocation: async (data) => (await api.post('/transport/allocations/', data)).data,
  bulkAllocate: async (data) => (await api.post('/transport/allocations/bulk-allocate/', data)).data,
  changeRoute: async (id, data) => (await api.post(`/transport/allocations/${id}/change-route/`, data)).data,
  cancelAllocation: async (id, reason) => (await api.post(`/transport/allocations/${id}/cancel/`, { reason })).data,
  generateInvoice: async (id, data) => (await api.post(`/transport/allocations/${id}/generate-invoice/`, data)).data,

  // Reports
  getSummary: async () => (await api.get('/transport/reports/summary/')).data,
  exportCsv: async () => (await api.get('/transport/reports/export-csv/', { responseType: 'blob' })).data,
};
