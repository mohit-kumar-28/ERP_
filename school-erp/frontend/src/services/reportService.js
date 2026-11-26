import api from './api';

export const reportService = {
  getStudentSummary: async (params = {}) => {
    const response = await api.get('/reports/analytics/student-summary/', { params });
    return response.data;
  },

  getAttendanceSummary: async (params = {}) => {
    const response = await api.get('/reports/analytics/attendance-summary/', { params });
    return response.data;
  },

  getFeeSummary: async (params = {}) => {
    const response = await api.get('/reports/analytics/fee-summary/', { params });
    return response.data;
  },

  getExaminationSummary: async (params = {}) => {
    const response = await api.get('/reports/analytics/examination-summary/', { params });
    return response.data;
  },

  getHomeworkSummary: async (params = {}) => {
    const response = await api.get('/reports/analytics/homework-summary/', { params });
    return response.data;
  },

  getTransportSummary: async (params = {}) => {
    const response = await api.get('/reports/analytics/transport-summary/', { params });
    return response.data;
  },

  exportCsv: async (reportType, params = {}) => {
    const response = await api.get('/reports/analytics/export-csv/', {
      params: { report_type: reportType, ...params },
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${reportType}_report.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  getAuditLogs: async (params = {}) => {
    const response = await api.get('/reports/audit-logs/', { params });
    return response.data;
  },
};
