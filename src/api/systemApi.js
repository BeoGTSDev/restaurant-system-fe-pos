// API helper: sends systemApi requests to the backend and returns data to a page.
import axiosClient from './axiosClient';

const systemApi = {
    getBusinessDay: () => axiosClient.get('/system/business-day'),
    updateCharges: (data) => axiosClient.put('/system/business-day/charges', data),
    startNewBusinessDay: (data = {}) => axiosClient.post('/system/business-day/start', data),
    addCashMovement: (data) => axiosClient.post('/system/business-day/cash-movements', data),
    closeBusinessDay: (data) => axiosClient.post('/system/business-day/close', data),
    resetTestEnvironment: () => axiosClient.post('/system/test-reset'),
};

export default systemApi;
