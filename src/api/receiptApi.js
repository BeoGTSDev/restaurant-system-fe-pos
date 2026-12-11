import axiosClient from './axiosClient';

const receiptApi = {
    list: (filters) => axiosClient.get('/receipts', { params: filters }),
    get: (id) => axiosClient.get(`/receipts/${id}`)
};

export default receiptApi;
