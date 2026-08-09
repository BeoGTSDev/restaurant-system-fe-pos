// API helper: sends staffApi requests to the backend and returns data to a page.
import axiosClient from './axiosClient';

const staffApi = {
    getAll: () => axiosClient.get('/users'),
    getNextCode: () => axiosClient.get('/users/next-code'),
    create: (data) => axiosClient.post('/users/create', data),
    setActive: (id, isActive) => axiosClient.patch(`/users/${id}/status`, { isActive }),
    update: (id, data) => axiosClient.patch(`/users/${id}`, data),
    remove: (id) => axiosClient.delete(`/users/${id}`),
    impersonate: (id) => axiosClient.post(`/users/${id}/impersonate`),
};

export default staffApi;
