import { useState, useEffect } from 'react';
import { fetchCVEs } from '../services/cveApi';

const useCVEData = (currentPage, searchQuery) => {
  const [cves, setCVEs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    const getData = async () => {
      setLoading(true);
      try {
        const data = await fetchCVEs(currentPage, 10, searchQuery);
        setCVEs(data.cves);
        setTotalPages(data.total_pages);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    getData();
  }, [currentPage, searchQuery]);

  return { cves, loading, totalPages };
};

export default useCVEData;