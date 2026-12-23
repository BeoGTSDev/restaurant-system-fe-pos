// Menu images are served by the API host, outside its /api path.
const apiOrigin = new URL((import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').trim(), window.location.href).origin;

// Older rows may hold a Windows path, and imported menus may hold a full URL.
export const resolveImageUrl = value => (value ? new URL(String(value).replace(/\\/g, '/'), `${apiOrigin}/`).href : null);
