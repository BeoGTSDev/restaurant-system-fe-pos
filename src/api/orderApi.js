import axiosClient from './axiosClient';

const orderApi = {
    createOrder: (data) => axiosClient.post('/orders/create', data),
    getAllOrders: () => axiosClient.get('/orders'),
    checkBill: (tableId) => axiosClient.get(`/orders/table/${tableId}/bill`),
    payBill: (tableId, data) => axiosClient.put(`/orders/table/${tableId}/pay`, data),
    updateItemStatus: (itemId, data) => axiosClient.put(`/orders/items/${itemId}/status`, data),
};

export default orderApi;
