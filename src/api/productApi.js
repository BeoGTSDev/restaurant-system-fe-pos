
import axiosClient from './axiosClient';

const productApi = {
    getAll: () => axiosClient.get('/products'),
    create: (data) => axiosClient.post('/products/create', data, {
        headers: { 'Content-Type': 'multipart/form-data' },
    }),
    update: (id, data) => axiosClient.put(`/products/${id}`, data, {
        headers: { 'Content-Type': 'multipart/form-data' },
    }),
    delete: (id) => axiosClient.delete(`/products/${id}`),
};

export default productApi;