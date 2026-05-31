import axiosClient from './axiosClient';

const categoryApi = {
    getAll: () => axiosClient.get('/categories'),
    create: (data) => axiosClient.post('/categories/create', data),
};

export default categoryApi;
