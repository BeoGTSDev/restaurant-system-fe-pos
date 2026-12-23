import axiosClient from './axiosClient';

const receiptApi = {
    list: (filters) => axiosClient.get('/receipts', { params: filters }),
    get: (id) => axiosClient.get(`/receipts/${id}`),
    listPaymentReviews: () => axiosClient.get('/payments/sepay/reviews', { skipOfflineCache: true }),
    resolvePaymentReview: (paymentId, data) => axiosClient.post(`/payments/sepay/reviews/${paymentId}/resolve`, data)
};

export default receiptApi;
