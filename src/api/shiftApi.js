import axiosClient from './axiosClient';

const shiftApi = {
    currentRoster: () => axiosClient.get('/shifts/roster/current'),
    assign: (data) => axiosClient.post('/shifts/roster/assign', data)
};

export default shiftApi;
