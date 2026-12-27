import axios from 'axios';

export const ordersApi = axios.create({
    baseURL: import.meta.env.VITE_ORDERS_API_URL || 'http://localhost:3001',
});

export const trackingApi = axios.create({
    baseURL: import.meta.env.VITE_TRACKING_API_URL || 'http://localhost:3002',
});