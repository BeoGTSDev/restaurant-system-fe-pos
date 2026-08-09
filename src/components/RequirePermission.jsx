// Shared UI component used by several pages.
import React from 'react';
import { Navigate } from 'react-router-dom';
import usePermissions from '../hooks/usePermissions';

// UI helper: checks require permission and returns a safe yes/no result and gives the result or state back to the component.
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
