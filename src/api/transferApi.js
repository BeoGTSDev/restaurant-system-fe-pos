import axiosClient from './axiosClient';

const transferApi = {
    items: () => axiosClient.get('/order-transfers/all'),
    operational: (type) => axiosClient.get(`/operational-transfers?type=${type}`)
};

export default transferApi;
