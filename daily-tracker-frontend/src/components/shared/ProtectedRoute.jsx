// components/shared/ProtectedRoute.jsx
import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { refreshToken, getProfile } from '../../services/auth';

const ProtectedRoute = ({ children, allowedRoles = [] }) => {
  const [authState, setAuthState] = useState({
    isAuthenticated: null,
    user: null,
    error: null
  });
  const location = useLocation();

  useEffect(() => {
    let isMounted = true;
    
    const verifyAuth = async () => {
      try {
        // First try with the existing access token
        let user;
        try {
          user = await getProfile();
        } catch (err) {
          // Only attempt refresh on real auth failures
          if (err?.status !== 401) {
            throw err;
          }
          await refreshToken();
          user = await getProfile();
        }
        
        if (isMounted) {
          try {
            localStorage.setItem('user', JSON.stringify(user));
          } catch {
            // ignore storage failures
          }
          setAuthState({
            isAuthenticated: true,
            user,
            error: null
          });
        }
      } catch (error) {
        console.error('Authentication check failed:', error);
        if (isMounted) {
          setAuthState({
            isAuthenticated: false,
            user: null,
            error: error?.message || 'Authentication failed'
          });
        }
      }
    };

    verifyAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  if (authState.isAuthenticated === null) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!authState.isAuthenticated) {
    return (
      <Navigate 
        to="/login" 
        state={{ 
          from: location,
          error: authState.error || 'Please login to access this page'
        }} 
        replace 
      />
    );
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(authState.user?.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
};

export default ProtectedRoute;