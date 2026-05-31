import React from 'react';
import { Navigate } from 'react-router-dom';
import usePermissions from '../hooks/usePermissions';

const RequirePermission = ({ permission, children, fallback = null }) => {
  const { hasPermission } = usePermissions();

  if (!hasPermission(permission)) {
    // If not allowed, navigate to home or show fallback
    if (fallback) return fallback;
    return <Navigate to="/" replace />;
  }

  return children;
};

export default RequirePermission;
