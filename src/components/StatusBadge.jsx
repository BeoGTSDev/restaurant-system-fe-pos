// Shared UI component used by several pages.
import React from 'react';

const statusMeta = {
  Pending: { key: 'pending', label: 'Pending' },
  Fired: { key: 'fired', label: 'Fired' },
  Cooking: { key: 'cooking', label: 'Cooking' },
  Ready: { key: 'pickup', label: 'Pickup' },
  Pickup: { key: 'pickup', label: 'Pickup' },
  Served: { key: 'served', label: 'Served' },
  Cancelled: { key: 'cancelled', label: 'Cancelled' },
  Fail: { key: 'remake', label: 'Remake' },
  Remake: { key: 'remake', label: 'Remake' },
};

export default function StatusBadge({ status, className = '' }) {
  const meta = statusMeta[status] || statusMeta.Pending;
  return (
    <span className={`status-badge status-badge--${meta.key} ${className}`.trim()}>
      {meta.label}
    </span>
  );
}
