import axiosClient from './axiosClient';

const inventoryApi = {
    list: (refresh) => axiosClient.get('/inventory', { params: { refresh } }),
    create: (data) => axiosClient.post('/inventory', data),
    addMovement: (id, data) => axiosClient.post(`/inventory/${id}/movements`, data)
};

export default inventoryApi;
