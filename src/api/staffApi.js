import axiosClient from './axiosClient';

const staffApi = {
    getAll: () => axiosClient.get('/users'),
    create: (data) => axiosClient.post('/users/create', data),
    update: (id, data) => axiosClient.patch(`/users/${id}`, data),
    remove: (id) => axiosClient.delete(`/users/${id}`),
};

export default staffApi;
