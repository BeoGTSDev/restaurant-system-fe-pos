import { useCallback } from 'react';

export function getStoredPermissions() {
  try {
    const p = localStorage.getItem('permissions');
    return p ? JSON.parse(p) : [];
  } catch (e) {
    return [];
  }
}

export default function usePermissions() {
  const has = useCallback((permission) => {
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
