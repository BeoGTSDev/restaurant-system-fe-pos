import axiosClient from './axiosClient';

const voucherApi = {
    list: () => axiosClient.get('/vouchers'),
    update: (id, data) => axiosClient.patch(`/vouchers/${id}`, data),
    validate: (data) => axiosClient.post('/vouchers/validate', data)
};

export default voucherApi;
