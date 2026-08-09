// API helper: sends dashboardApi requests to the backend and returns data to a page.
import axiosClient from './axiosClient';

const dashboardApi = {
    getDailyRevenue: () => axiosClient.get('/revenue/daily'),
    getMonthlyRevenue: (year) => axiosClient.get('/revenue/monthly', { params: { year } }),
    getBestSelling: (limit = 5) => axiosClient.get('/revenue/best-selling', { params: { limit } }),
    getAllOrders: () => axiosClient.get('/orders'),
    getAllTables: () => axiosClient.get('/tables'),
    getShifts: () => axiosClient.get('/shifts'),
    openShift: (data) => axiosClient.post('/shifts/open', data),
    closeShift: (data) => axiosClient.post('/shifts/close', data),
    getUsers: () => axiosClient.get('/users'),
    getOperationsReport: (businessDayId) => axiosClient.get('/revenue/operations', {
        params: businessDayId ? { businessDayId } : undefined,
    }),
};

export default dashboardApi;
