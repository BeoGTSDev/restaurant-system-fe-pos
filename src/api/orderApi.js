// API helper: sends orderApi requests to the backend and returns data to a page.
import axiosClient from './axiosClient';

const orderApi = {
    createOrder: (data) => axiosClient.post('/orders/create', data),
    getAllOrders: () => axiosClient.get('/orders'),
    checkBill: (tableId) => axiosClient.get(`/orders/table/${tableId}/bill`),
    saveBillAdjustments: (tableId, data) => axiosClient.post(`/orders/table/${tableId}/bill-adjustments`, data),
    unlockBill: (tableId) => axiosClient.post(`/orders/table/${tableId}/bill-unlock`),
    payBill: (tableId, data) => axiosClient.put(`/orders/table/${tableId}/pay`, data),
    createCounterTransfer: (tableId) => axiosClient.post('/payments/sepay/pos/create', { tableId }),
    getTransferStatus: (reference, token) => axiosClient.get(`/payments/sepay/${reference}/status`, {
        headers: { 'x-payment-token': token },
        skipOfflineCache: true,
    }),
    updateItemStatus: (itemId, data) => axiosClient.put(`/orders/items/${itemId}/status`, data),
    cancelItem: (itemId, data) => axiosClient.post(`/orders/items/${itemId}/cancel`, data),
    transferItems: (orderId, data) => axiosClient.post(`/orders/${orderId}/transfer-items`, data),
};

export default orderApi;
