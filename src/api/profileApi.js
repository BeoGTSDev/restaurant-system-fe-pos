import axiosClient from './axiosClient';

const profileApi = {
    get: () => axiosClient.get('/users/me'),
    changePin: (data) => axiosClient.patch('/users/me/pin', data)
};

export default profileApi;
