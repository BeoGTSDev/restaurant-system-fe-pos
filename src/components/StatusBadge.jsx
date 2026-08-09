// Shared UI component used by several pages.
import React from 'react';

const statusMeta = {
  Pending: { key: 'pending', label: 'Pending', icon: 'schedule' },
  Fired: { key: 'fired', label: 'Fired', icon: 'local_fire_department' },
  Cooking: { key: 'cooking', label: 'Cooking', icon: 'skillet' },
  Ready: { key: 'pickup', label: 'Pickup', icon: 'room_service' },
  Pickup: { key: 'pickup', label: 'Pickup', icon: 'room_service' },
  Served: { key: 'served', label: 'Served', icon: 'check_circle' },
  Cancelled: { key: 'cancelled', label: 'Cancelled', icon: 'cancel' },
  Fail: { key: 'remake', label: 'Remake', icon: 'replay' },
  Remake: { key: 'remake', label: 'Remake', icon: 'replay' },
};

export default function StatusBadge({ status, className = '' }) {
  const meta = statusMeta[status] || statusMeta.Pending;
  return (
    <span className={`status-badge status-badge--${meta.key} ${className}`.trim()}>
      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">{meta.icon}</span>
      {meta.label}
    </span>
  );
}
