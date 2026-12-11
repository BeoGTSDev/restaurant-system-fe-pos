import axiosClient from './axiosClient';

const authApi = {
    login: (isStaff, data) => axiosClient.post(isStaff ? '/auth/staff-login' : '/auth/login', data),
    authorizeSupervisor: (data) => axiosClient.post('/auth/authorize-supervisor', data)
};

export default authApi;
