import api from './api';

export const feeService = {
  // Fee Structures
  getStructures: async (params = {}) => {
    const response = await api.get('/fees/structures/', { params });
    return response.data;
  },
  createStructure: async (data) => {
    const response = await api.post('/fees/structures/', data);
    return response.data;
  },
  updateStructure: async (id, data) => {
    const response = await api.patch(`/fees/structures/${id}/`, data);
    return response.data;
  },
  deleteStructure: async (id) => {
    const response = await api.delete(`/fees/structures/${id}/`);
    return response.data;
  },

  // Invoices
  getInvoices: async (params = {}) => {
    const response = await api.get('/fees/invoices/', { params });
    return response.data;
  },
  getInvoiceById: async (id) => {
    const response = await api.get(`/fees/invoices/${id}/`);
    return response.data;
  },
  generateBulkInvoices: async (data) => {
    const response = await api.post('/fees/invoices/generate-bulk/', data);
    return response.data;
  },
  applyConcession: async (id, data) => {
    const response = await api.post(`/fees/invoices/${id}/apply-concession/`, data);
    return response.data;
  },
  cancelInvoice: async (id, data) => {
    const response = await api.post(`/fees/invoices/${id}/cancel/`, data);
    return response.data;
  },
  applyLateFee: async (id) => {
    const response = await api.post(`/fees/invoices/${id}/apply-late-fee/`);
    return response.data;
  },

  // Payments & Receipts
  getPayments: async (params = {}) => {
    const response = await api.get('/fees/payments/', { params });
    return response.data;
  },
  recordPayment: async (data) => {
    const response = await api.post('/fees/payments/', data);
    return response.data;
  },
  reversePayment: async (id, data) => {
    const response = await api.post(`/fees/payments/${id}/reverse/`, data);
    return response.data;
  },
  getReceipt: async (paymentId) => {
    const response = await api.get(`/fees/payments/${paymentId}/receipt/`);
    return response.data;
  },

  // Reports
  getReportSummary: async (params = {}) => {
    const response = await api.get('/fees/reports/summary/', { params });
    return response.data;
  },
  exportCsv: async (params = {}) => {
    const response = await api.get('/fees/reports/export-csv/', {
      params,
      responseType: 'blob',
    });
    return response.data;
  },
};
