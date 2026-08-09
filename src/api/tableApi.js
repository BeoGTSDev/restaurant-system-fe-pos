// API helper: sends tableApi requests to the backend and returns data to a page.
import axiosClient from './axiosClient';

const tableApi = {
    getAllTables: () => axiosClient.get('/tables'),
    createTable: (data) => axiosClient.post('/tables/create', data),
    updateTable: (id, data) => axiosClient.put(`/tables/${id}`, data),
    deleteTable: (id) => axiosClient.delete(`/tables/${id}`),
    openTable: (id, data) => axiosClient.put(`/tables/${id}/open`, data),
    cleanTable: (id) => axiosClient.put(`/tables/${id}/clean`),
    transferTable: (id, targetTableId) => axiosClient.put(`/tables/${id}/transfer`, { targetTableId }),

    getAllZones: () => axiosClient.get('/zones'),
    createZone: (data) => axiosClient.post('/zones', data),
    updateZone: (id, data) => axiosClient.put(`/zones/${id}`, data),
    deleteZone: (id) => axiosClient.delete(`/zones/${id}`),
};

export default tableApi;
