// // // import React, { useState } from 'react';
// // // import useCVEData from '../hooks/useCVEData';

// // // const CVEList = () => {
// // //   const [currentPage, setCurrentPage] = useState(1);
// // //   const [search, setSearch] = useState('');
// // //   const { cves, loading, totalPages } = useCVEData(currentPage, search);

// // //   const handleSearchChange = (e) => {
// // //     setSearch(e.target.value);
// // //     setCurrentPage(1); // Reset to first page on new search
// // //   };

// // //   return (
// // //     <div className="p-4">
// // //       <h1 className="text-2xl font-bold mb-4">CVE Vulnerabilities</h1>

// // //       <input
// // //         type="text"
// // //         placeholder="Search CVE ID..."
// // //         value={search}
// // //         onChange={handleSearchChange}
// // //         className="border p-2 mb-4 w-full"
// // //       />

// // //       {loading ? (
// // //         <p>Loading...</p>
// // //       ) : (
// // //         <>
// // //           <ul className="space-y-4">
// // //             {cves.map((cve) => (
// // //               <li key={cve.id} className="border p-4 rounded-lg shadow">
// // //                 <h2 className="text-xl font-semibold">{cve.id}</h2>
// // //                 <p className="text-gray-600">{cve.description}</p>
// // //                 <p><strong>CVSS v3 Score:</strong> {cve.cvss3 || 'N/A'}</p>
// // //                 <p><strong>Published:</strong> {new Date(cve.published_at).toLocaleDateString()}</p>
// // //               </li>
// // //             ))}
// // //           </ul>

// // //           {/* Pagination */}
// // //           <div className="flex justify-center space-x-2 mt-4">
// // //             <button
// // //               className="px-4 py-2 bg-gray-200 rounded"
// // //               disabled={currentPage === 1}
// // //               onClick={() => setCurrentPage((prev) => prev - 1)}
// // //             >
// // //               Prev
// // //             </button>
// // //             <span>Page {currentPage} of {totalPages}</span>
// // //             <button
// // //               className="px-4 py-2 bg-gray-200 rounded"
// // //               disabled={currentPage === totalPages}
// // //               onClick={() => setCurrentPage((prev) => prev + 1)}
// // //             >
// // //               Next
// // //             </button>
// // //           </div>
// // //         </>
// // //       )}
// // //     </div>
// // //   );
// // // };

// // // export default CVEList;


import React, { useState } from 'react';
import useCVEData from '../hooks/useCVEData';

const CVEList = () => {
  const [currentPage, setCurrentPage] = useState(1);
  const [search, setSearch] = useState('');
  const [selectedCVE, setSelectedCVE] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const { cves, loading, totalPages, totalItems } = useCVEData(currentPage, search);

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setCurrentPage(1);
  };

  const renderCVSSScore = (score) => {
    if (!score) return 'N/A';
    
    const value = parseFloat(score.split('/')[2]);
    let color = 'gray';
    
    if (value >= 7.0) color = 'red';
    else if (value >= 4.0) color = 'orange';
    else if (value > 0) color = 'green';
    
    return <span style={{ color }}>{value.toFixed(1)}</span>;
  };

  const renderEPSSScore = (score) => {
    if (score === undefined || score === null) return 'N/A';
    
    const percentage = (score * 100).toFixed(2);
    let color = 'gray';
    
    if (score >= 0.2) color = 'red';
    else if (score >= 0.1) color = 'orange';
    else if (score > 0) color = 'green';
    
    return <span style={{ color }}>{percentage}%</span>;
  };

  const renderExploitStatus = (active) => {
    return active ? (
      <span className="bg-red-100 text-red-800 px-2 py-1 rounded-full text-xs font-semibold">Active</span>
    ) : (
      <span className="bg-green-100 text-green-800 px-2 py-1 rounded-full text-xs font-semibold">Inactive</span>
    );
  };

  const openModal = (cve) => {
    setSelectedCVE(cve);
    setModalOpen(true);
    document.body.style.overflow = 'hidden';
  };

  const closeModal = () => {
    setModalOpen(false);
    setSelectedCVE(null);
    document.body.style.overflow = 'auto';
  };

  // Safely check if cves exists and has items
  const hasCVEs = cves && cves.length > 0;

  return (
    <div className="p-4 max-w-7xl mx-auto relative">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">CVE Vulnerability Database</h1>
        <p className="text-gray-600 mt-1">
          {hasCVEs ? `Showing ${cves.length} of ${totalItems} vulnerabilities` : 'No vulnerabilities found'}
        </p>
      </div>

      <div className="mb-6 relative">
        <input
          type="text"
          placeholder="Search by CVE ID or description..."
          value={search}
          onChange={handleSearchChange}
          className="border border-gray-300 p-3 pl-10 w-full rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        />
        <svg
          className="absolute left-3 top-3.5 h-5 w-5 text-gray-400"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
        >
          <path
            fillRule="evenodd"
            d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
            clipRule="evenodd"
          />
        </svg>
      </div>

      {loading ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
        </div>
      ) : (
        <>
          {!hasCVEs ? (
            <div className="bg-gray-50 p-8 rounded-lg text-center">
              <svg
                className="mx-auto h-12 w-12 text-gray-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <h3 className="mt-2 text-lg font-medium text-gray-900">No vulnerabilities found</h3>
              <p className="mt-1 text-gray-500">Try adjusting your search query</p>
            </div>
          ) : (
            <div className="overflow-x-auto bg-white rounded-lg shadow">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">CVE ID</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Description</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Published</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">CVSS v3</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">EPSS</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {cves.map((cve) => (
                    <tr 
                      key={cve.id} 
                      className="hover:bg-gray-50 cursor-pointer"
                      onClick={() => openModal(cve)}
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-blue-600 hover:text-blue-800 font-mono font-medium">
                          {cve.id}
                        </div>
                      </td>
                      <td className="px-6 py-4 max-w-xs">
                        <div className="text-sm text-gray-900 line-clamp-2">{cve.description}</div>
                        {cve.CveCweIds && cve.CveCweIds.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {[...new Set(cve.CveCweIds.map(cwe => cwe.cwe_id))].slice(0, 3).map((cweId, idx) => (
                              <span key={idx} className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                                {cweId}
                              </span>
                            ))}
                            {cve.CveCweIds.length > 3 && (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                                +{cve.CveCweIds.length - 3} more
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          {new Date(cve.published_at).toLocaleDateString()}
                        </div>
                        <div className="text-xs text-gray-500">
                          {new Date(cve.published_at).toLocaleTimeString()}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {renderExploitStatus(cve.exploit_active)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        {renderCVSSScore(cve.cvss3)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        {renderEPSSScore(cve.eps?.Score)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Only show pagination if there are items */}
          {hasCVEs && (
            <div className="flex items-center justify-between mt-6 px-4 py-3 bg-white border-t border-gray-200 sm:px-6 rounded-b-lg">
              <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-gray-700">
                    Showing page <span className="font-medium">{currentPage}</span> of{' '}
                    <span className="font-medium">{totalPages}</span>
                  </p>
                </div>
                <div>
                  <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                    <button
                      onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                      disabled={currentPage === 1}
                      className={`relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium ${
                        currentPage === 1 ? 'text-gray-300 cursor-not-allowed' : 'text-gray-500 hover:bg-gray-50'
                      }`}
                    >
                      <span className="sr-only">Previous</span>
                      <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </button>
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum;
                      if (totalPages <= 5) {
                        pageNum = i + 1;
                      } else if (currentPage <= 3) {
                        pageNum = i + 1;
                      } else if (currentPage >= totalPages - 2) {
                        pageNum = totalPages - 4 + i;
                      } else {
                        pageNum = currentPage - 2 + i;
                      }
                      
                      return (
                        <button
                          key={pageNum}
                          onClick={() => setCurrentPage(pageNum)}
                          className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                            currentPage === pageNum
                              ? 'z-10 bg-blue-50 border-blue-500 text-blue-600'
                              : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                    <button
                      onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                      disabled={currentPage === totalPages}
                      className={`relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium ${
                        currentPage === totalPages ? 'text-gray-300 cursor-not-allowed' : 'text-gray-500 hover:bg-gray-50'
                      }`}
                    >
                      <span className="sr-only">Next</span>
                      <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </nav>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Centered Modal for CVE Details */}
      {modalOpen && selectedCVE && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div 
              className="fixed inset-0 transition-opacity" 
              aria-hidden="true"
              onClick={closeModal}
            >
              <div className="absolute inset-0 bg-gray-500 opacity-75"></div>
            </div>

            <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-4xl sm:w-full">
              <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                <div className="sm:flex sm:items-start">
                  <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left w-full">
                    <div className="flex justify-between items-center">
                      <h3 className="text-lg leading-6 font-medium text-gray-900">
                        {selectedCVE.id}
                      </h3>
                      <button
                        type="button"
                        className="text-gray-400 hover:text-gray-500 focus:outline-none"
                        onClick={closeModal}
                      >
                        <span className="sr-only">Close</span>
                        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>

                    <div className="mt-4 space-y-4">
                      <div>
                        <h4 className="text-sm font-medium text-gray-500">Description</h4>
                        <p className="mt-1 text-sm text-gray-900 whitespace-pre-wrap">{selectedCVE.description}</p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <h4 className="text-sm font-medium text-gray-500">Published</h4>
                          <p className="mt-1 text-sm text-gray-900">
                            {new Date(selectedCVE.published_at).toLocaleString()}
                          </p>
                        </div>
                        <div>
                          <h4 className="text-sm font-medium text-gray-500">Last Updated</h4>
                          <p className="mt-1 text-sm text-gray-900">
                            {new Date(selectedCVE.updated_at).toLocaleString()}
                          </p>
                        </div>
                        <div>
                          <h4 className="text-sm font-medium text-gray-500">Exploit Status</h4>
                          <p className="mt-1 text-sm text-gray-900">
                            {renderExploitStatus(selectedCVE.exploit_active)}
                          </p>
                        </div>
                        <div>
                          <h4 className="text-sm font-medium text-gray-500">CVSS v3 Score</h4>
                          <p className="mt-1 text-sm text-gray-900">
                            {renderCVSSScore(selectedCVE.cvss3)}
                          </p>
                        </div>
                        <div>
                          <h4 className="text-sm font-medium text-gray-500">EPSS Score</h4>
                          <p className="mt-1 text-sm text-gray-900">
                            {renderEPSSScore(selectedCVE.eps?.Score)}
                          </p>
                        </div>
                      </div>

                      {selectedCVE.CveCweIds && selectedCVE.CveCweIds.length > 0 && (
                        <div>
                          <h4 className="text-sm font-medium text-gray-500">CWE IDs</h4>
                          <div className="mt-1 flex flex-wrap gap-2">
                            {[...new Set(selectedCVE.CveCweIds.map(cwe => cwe.cwe_id))].map((cweId, idx) => (
                              <span key={idx} className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                                {cweId}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                <a
                  href={`https://nvd.nist.gov/vuln/detail/${selectedCVE.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-blue-600 text-base font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 sm:ml-3 sm:w-auto sm:text-sm"
                >
                  View on NVD
                </a>
                <button
                  type="button"
                  className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                  onClick={closeModal}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CVEList;