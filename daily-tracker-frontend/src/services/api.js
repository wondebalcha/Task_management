// import axios from 'axios';

// const api = axios.create({
//   baseURL: 'http://localhost:8000/api/', // Make sure this matches your Django API URL
//   headers: {
//     'Content-Type': 'application/json',
//   },
// });

// // Add a request interceptor to include the token for authenticated requests
// api.interceptors.request.use(
//   (config) => {
//     const token = localStorage.getItem('access_token');
//     if (token) {
//       config.headers['Authorization'] = `Bearer ${token}`;
//     }
//     return config;
//   },
//   (error) => {
//     return Promise.reject(error);
//   }
// );

// export default api;

import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:8000/api/',
});

const refreshAccessToken = async () => {
  const refresh = localStorage.getItem('refresh_token');
  if (!refresh) {
    throw new Error('No refresh token available');
  }

  // Use a plain axios call to avoid interceptor recursion.
  const response = await axios.post('http://localhost:8000/api/token/refresh/', { refresh });
  const access = response?.data?.access;
  if (!access) {
    throw new Error('Failed to refresh token');
  }
  localStorage.setItem('access_token', access);
  if (response?.data?.refresh) {
    localStorage.setItem('refresh_token', response.data.refresh);
  }
  return access;
};

// Request interceptor for adding token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for token refresh and error handling
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    const requestUrl = originalRequest?.url || '';
    const isAuthRefreshRequest = requestUrl.includes('token/refresh/');
    
    // If 401 and we haven't already retried
    if (error.response?.status === 401 && !originalRequest._retry && !isAuthRefreshRequest) {
      originalRequest._retry = true;
      
      try {
        const access = await refreshAccessToken();
        
        // Retry original request with new token
        originalRequest.headers.Authorization = `Bearer ${access}`;
        return api(originalRequest);
      } catch (refreshError) {
        // If refresh fails, clear storage; UI routing should handle the rest
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        return Promise.reject(refreshError);
      }
    }
    
    // Standard error format
    if (error.response) {
      const apiError = {
        message: error.response.data?.detail || 
                error.response.data?.message ||
                'An unexpected error occurred',
        status: error.response.status,
        data: error.response.data
      };
      return Promise.reject(apiError);
    }
    
    return Promise.reject(error);
  }
);

export default api;