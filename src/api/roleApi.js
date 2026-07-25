import axiosClient from './axiosClient';

const roleApi = {
    getAll: () => axiosClient.get('/roles'),
    getPermissions: () => axiosClient.get('/roles/permissions/all'),
    updatePermissions: (roleId, permissions) => axiosClient.put(`/roles/${roleId}/permissions`, { permissions }),
};

export default roleApi;
