// API helper: sends offlinePolicy requests to the backend and returns data to a page.
const mutationAllowList = [
    /^\/tables\/\d+\/(open|clean|transfer)$/,
    /^\/orders\/create$/,
    /^\/orders\/table\/\d+\/pay$/,
    /^\/orders\/table\/\d+\/bill-adjustments$/,
    /^\/orders\/items\/\d+\/(status|cancel)$/,
    /^\/orders\/\d+\/transfer-items$/,
    /^\/system\/business-day\/cash-movements$/,
];

const settlementPattern = /^\/orders\/table\/\d+\/pay$/;

export function getOfflineMutationDecision(method, url, data = {}) {
    const normalizedMethod = String(method || '').toUpperCase();
    const normalizedUrl = String(url || '');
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
