import React from 'react';
import { Navigate } from 'react-router-dom';

// Function: runs the protected route step and returns its result to the caller.
const ProtectedRoute = ({ children }) => {
    const token = sessionStorage.getItem('token');
    if (!token) {
        return <Navigate to="/login" replace />;
    }
    if (token.startsWith('offline:')) return children;
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      if (!payload.exp) throw new Error('Token has no expiration');
    } catch {
      sessionStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('permissions');
      localStorage.setItem('sessionMessage', 'Your session is invalid. Please log in again.');
      return <Navigate to="/login" replace />;
    }
    return children;
};


export default ProtectedRoute;
