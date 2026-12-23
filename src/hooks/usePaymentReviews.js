// React hook that shares state or behavior with components.
import { useCallback, useEffect, useState } from 'react';
import receiptApi from '../api/receiptApi';

const REFRESH_MS = 30000;

// Loads bank transfers that arrived without settling a bill.
export default function usePaymentReviews(enabled) {
    const [reviews, setReviews] = useState([]);

    const refresh = useCallback(async () => {
        if (!enabled) return;
        try {
            const response = await receiptApi.listPaymentReviews();
            setReviews(response.data || []);
        } catch {
            // Keep the last known list; the next refresh tries again.
        }
    }, [enabled]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- first load, then a timer
        refresh();
        const timer = window.setInterval(refresh, REFRESH_MS);
        return () => window.clearInterval(timer);
    }, [refresh]);

    return { reviews, refresh };
}
