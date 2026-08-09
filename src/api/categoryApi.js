// API helper: sends categoryApi requests to the backend and returns data to a page.
import axiosClient from './axiosClient';

const categoryApi = {
    getAll: () => axiosClient.get('/categories'),
    create: (data) => axiosClient.post('/categories/create', data),
};

export default categoryApi;
