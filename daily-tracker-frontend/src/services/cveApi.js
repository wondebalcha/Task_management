import axios from 'axios';

const api = axios.create({
  baseURL: 'http://196.188.172.7:49253',  // Your API URL
  headers: {
    'Content-Type': 'application/json',
  },
});

export const fetchCVEs = async (page = 1, limit = 3, search = '') => {
  try {
    const response = await api.get(`/cve`, {
      params: { page, limit, search },
    });
    return response.data;
  } catch (error) {
    console.error('Failed to fetch CVEs', error);
    throw error;
  }
};

export default api;
