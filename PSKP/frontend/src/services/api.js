import axios from 'axios';

const API_BASE_URL = '/api';

// Создаем экземпляр axios с базовой конфигурацией
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Добавляем токен к каждому запросу
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Обработка ошибок
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// API для пользователей
export const usersAPI = {
  getAll: (params) => api.get('/users', { params }),
  getById: (userId) => api.get(`/users?userId=${userId}`),
  create: (userData) => api.post('/users', userData),
  update: (userId, userData) => api.put(`/users/${userId}`, userData),
  delete: (userId) => api.delete(`/users/${userId}`),
  changePassword: (userId, newPassword) => api.post(`/users/${userId}/change-password`, { newPassword }),
};

// API для счетов
export const accountsAPI = {
  getAll: (params) => api.get('/accounts', { params }),
  create: (accountData) => api.post('/accounts', accountData),
  close: (accountId, description) => api.post(`/accounts/${accountId}/close`, { description }),
};

// API для транзакций
export const transactionsAPI = {
  getAll: (params) => api.get('/transactions', { params }),
  create: (transactionData) => api.post('/transactions', transactionData),
  transfer: (transferData) => api.post('/transactions/transfer', transferData),
};

// API для продуктов
export const productsAPI = {
  getAll: (onlyActive = true) => api.get('/products', { params: { onlyActive } }),
  create: (productData) => api.post('/products', productData),
  update: (productId, productData) => api.put(`/products/${productId}`, productData),
  delete: (productId) => api.delete(`/products/${productId}`),
};

// API для аналитики
export const analyticsAPI = {
  getFinancialAnalysis: (params) => api.get('/analytics/financial', { params }),
  applyInterest: (asOfDate) => api.post('/analytics/apply-interest', { asOfDate }),
};

// API для ролей
export const rolesAPI = {
  getAll: () => api.get('/roles'),
};

export default api;

