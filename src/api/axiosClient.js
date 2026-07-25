import axios from 'axios';

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').trim();

const axiosClient = axios.create({
    baseURL: apiBaseUrl,
    headers: {
        'Content-Type': 'application/json',
    },
});


axiosClient.interceptors.request.use(async (config) => {
    const token = sessionStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

axiosClient.interceptors.response.use(
    (response) => {
        if (response && response.data) {
            return response.data;
        }
        return response;
    },
    (error) => {
        const status = error?.response?.status;
        const message = String(error?.response?.data?.message || '');
        const requestUrl = String(error?.config?.url || '');
        const authenticationFailed = status === 401
            || /invalid token|session expired|no token provided/i.test(message);
        const isLoginRequest = /\/auth\/login|\/login/i.test(requestUrl);

        if (authenticationFailed && !isLoginRequest) {
            sessionStorage.removeItem('token');
            localStorage.removeItem('user');
            localStorage.removeItem('permissions');
            localStorage.setItem('sessionMessage', 'Your session expired. Please log in again.');
            if (window.location.hash !== '#/login') {
                window.location.hash = '#/login';
            }
        }
        return Promise.reject(error);
    }
);

export default axiosClient;
