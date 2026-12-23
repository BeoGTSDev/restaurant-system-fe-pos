// Offline domain logic. Independent of React pages and Axios transport.
const mutationAllowList = [
    /^\/tables\/\d+\/(open|clean|transfer)$/,
    /^\/orders\/create$/,
    /^\/orders\/table\/\d+\/pay$/,
    /^\/orders\/table\/\d+\/bill-adjustments$/,
    /^\/orders\/items\/\d+\/status$/,
    /^\/orders\/\d+\/transfer-items$/,
    /^\/system\/business-day\/cash-movements$/,
];

// Needs a supervisor PIN, which must never be written to the local queue.
const cancellationPattern = /^\/orders\/items\/\d+\/cancel$/;
const settlementPattern = /^\/orders\/table\/\d+\/pay$/;

export function getOfflineMutationDecision(method, url, data = {}) {
    const normalizedMethod = String(method || '').toUpperCase();
    const normalizedUrl = String(url || '');

    if (cancellationPattern.test(normalizedUrl)) {
        return {
            allowed: false,
            reason: 'Could not reach the server to approve this cancellation. Check the item, then try again.',
            code: 'CANCELLATION_REQUIRES_ONLINE',
        };
    }

    const isSupportedMutation = mutationAllowList.some(pattern => pattern.test(normalizedUrl));

    if (!isSupportedMutation) return { allowed: false, reason: null };

    if (settlementPattern.test(normalizedUrl)) {
        const paymentMethod = String(data?.paymentMethod || 'Cash').trim();
        if (paymentMethod !== 'Cash') {
            return {
                allowed: false,
                reason: `${paymentMethod} payment requires an online provider verification. Reconnect before settling this bill.`,
                code: 'OFFLINE_TENDER_REQUIRES_ONLINE',
            };
        }
    }

    return { allowed: ['POST', 'PUT', 'PATCH', 'DELETE'].includes(normalizedMethod), reason: null };
}
