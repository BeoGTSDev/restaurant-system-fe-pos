import axiosClient from './axiosClient';

const systemApi = {
    getBusinessDay: () => axiosClient.get('/system/business-day'),
    startNewBusinessDay: (data = {}) => axiosClient.post('/system/business-day/start', data),
};

export default systemApi;
