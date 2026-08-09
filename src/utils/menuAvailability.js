// Reusable helper code used by startup or business files.
export const availabilityRank = product => {
  if (product?.status === 'Disabled') return 3;
  if (product?.status === 'Out of Stock' || Number(product?.remainingQty) === 0) return 2;
  if (product?.remainingQty != null) return 1;
  return 0;
};

export const sortMenuByAvailability = items => [...items].sort((a, b) =>
  availabilityRank(a) - availabilityRank(b)
  || String(a.displayName || a.name || '').localeCompare(String(b.displayName || b.name || ''))
);
