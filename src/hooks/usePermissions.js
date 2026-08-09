// React hook that shares state or behavior with components.
import { useCallback } from 'react';

export function getStoredPermissions() {
  try {
    const p = localStorage.getItem('permissions');
    return p ? JSON.parse(p) : [];
  } catch {
    return [];
  }
}

export default function usePermissions() {
  const has = useCallback((permission) => {
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      if (String(user.role || '').toLowerCase().includes('admin')) return true;
    } catch {
      // Continue with the stored permission list.
    }
    const perms = getStoredPermissions();
    if (!permission) return false;
    if (Array.isArray(permission)) {
      return permission.some(p => perms.includes(p));
    }
    return perms.includes(permission);
  }, []);

  const list = useCallback(() => getStoredPermissions(), []);

  return { hasPermission: has, permissions: list };
}
