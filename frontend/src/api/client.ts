import axios from 'axios';

export const ordersApi = axios.create({
    baseURL: 'http://localhost:3001',
});

export const trackingApi = axios.create({
    baseURL: 'http://localhost:3002',
});