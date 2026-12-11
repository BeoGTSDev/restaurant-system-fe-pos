import authApi from '../api/authApi';
import voucherApi from '../api/voucherApi';
import systemApi from '../api/systemApi';
// POS page: shows TableView data and sends user actions through API helpers.
// Main service screen: menu/order input goes to backend APIs; backend decides stock and totals.
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import tableApi from '../api/tableApi';
import orderApi from '../api/orderApi';
import categoryApi from '../api/categoryApi';
import productApi from '../api/productApi';
import usePermissions from '../hooks/usePermissions';
import { sortMenuByAvailability } from '../utils/menuAvailability';
import AppSelect from '../components/AppSelect';
import StatusBadge from '../components/StatusBadge';
import useSyncStatus from '../hooks/useSyncStatus';

/* ── Helpers ── */
// This screen step handles format currency, uses current page data, and updates the UI or backend result.
const formatCurrency = (n) => Number(n || 0).toLocaleString('vi-VN');
// This screen step handles format time, uses current page data, and updates the UI or backend result.
const formatTime = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
};

const statusLabel = {
    Ready: 'Available',
    Escort: 'Escort',
    Order: 'Occupied',
    OrderCheck: 'Order Check',
    BillCheck: 'Bill Check',
    CustomerPaid: 'Paid',
};

const statusDot = {
    Ready: 'bg-slate-500',
    Escort: 'bg-primary',
    Order: 'bg-primary',
    OrderCheck: 'bg-amber-500',
    BillCheck: 'bg-amber-500',
    CustomerPaid: 'bg-emerald-500',
};

const statusText = {
    Ready: 'text-slate-400',
    Escort: 'text-primary',
    Order: 'text-primary',
    OrderCheck: 'text-amber-400',
    BillCheck: 'text-amber-400',
    CustomerPaid: 'text-emerald-400',
};
const specialRequestStyle = {
    VIP: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
    BIRTHDAY: 'border-pink-500/35 bg-pink-500/15 text-pink-300',
    ANNIVERSARY: 'border-red-500/35 bg-red-500/15 text-red-300',
    BUSINESS: 'border-blue-500/35 bg-blue-500/15 text-blue-300',
};
const specialRequestIcon = { VIP: 'star', BIRTHDAY: 'cake', ANNIVERSARY: 'favorite', BUSINESS: 'work' };

// This screen step handles table view, uses current page data, and updates the UI or backend result.
const TableView = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const syncStatus = useSyncStatus();

    /* ── State ── */
    const [table, setTable] = useState(null);
    const [allTables, setAllTables] = useState([]);
    const [orders, setOrders] = useState([]);
    const [categories, setCategories] = useState([]);
    const [products, setProducts] = useState([]);
    const [chargeConfig, setChargeConfig] = useState({});
    const [loading, setLoading] = useState(true);
    const [activeCategory, setActiveCategory] = useState('all');
    const [menuSearch, setMenuSearch] = useState('');
    const [searchExpanded, setSearchExpanded] = useState(false);
    const [cart, setCart] = useState([]);
    const [actionLoading, setActionLoading] = useState(false);
    const [noteProductIds, setNoteProductIds] = useState([]);
    const [selectedCartIds, setSelectedCartIds] = useState([]);
    const [customItemNote, setCustomItemNote] = useState('');
    const [selectedOrderItemId, setSelectedOrderItemId] = useState(null);
    const [selectedOrderItemIds, setSelectedOrderItemIds] = useState([]);
    const [multiSelectMode, setMultiSelectMode] = useState(false);
    const [showItemTransfer, setShowItemTransfer] = useState(false);
    const [transferTargetId, setTransferTargetId] = useState('');
    const [transferReason, setTransferReason] = useState('');
    const [showCancelApproval, setShowCancelApproval] = useState(false);
    const [approval, setApproval] = useState({ staffCode: '', approvedBy: null, approverName: '', reason: '' });
    const [approvalStep, setApprovalStep] = useState(1);
    const holdTimer = useRef(null);
    const suppressNextItemClick = useRef(false);
    const [showOrderCheck, setShowOrderCheck] = useState(false);
    const [showPayment, setShowPayment] = useState(false);
    const [paymentLocked, setPaymentLocked] = useState(false);
    const [paymentMethod, setPaymentMethod] = useState('Cash');
    const [paymentVerified, setPaymentVerified] = useState(false);
    const [voucherCode, setVoucherCode] = useState('');
    const [appliedVoucher, setAppliedVoucher] = useState(null);
    const [billDiscountPercent, setBillDiscountPercent] = useState(0);
    const [billDiscountReason, setBillDiscountReason] = useState('');
    const [cashReceived, setCashReceived] = useState('');
    const [showChangeDue, setShowChangeDue] = useState(false);
    const [paymentError, setPaymentError] = useState('');
    const [transferPayment, setTransferPayment] = useState(null);
    const [transferError, setTransferError] = useState('');
    const [showAllergyPopup, setShowAllergyPopup] = useState(false);
    const [selectedAllergies, setSelectedAllergies] = useState([]);
    const [courseTiming, setCourseTiming] = useState('ALL_NOW');
    const [localOrderNotes, setLocalOrderNotes] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem(`pos-order-notes-${id}`) || '{}');
        } catch {
            return {};
        }
    });

    useEffect(() => {
        if (!syncStatus.online && paymentMethod !== 'Cash') {
            setPaymentMethod('Cash');
            setPaymentVerified(false);
            setTransferPayment(null);
        }
    }, [syncStatus.online, paymentMethod]);

    // Popups
    const location = useLocation();
    const [showTableSwitcher, setShowTableSwitcher] = useState(!!location.state?.openTransfer);
    const [showGuestEdit, setShowGuestEdit] = useState(false);
    const [newGuestCount, setNewGuestCount] = useState(null);
    const [showNationalityEdit, setShowNationalityEdit] = useState(false);
    const [newNationality, setNewNationality] = useState(null);
    const [showNoteEdit, setShowNoteEdit] = useState(false);
    const [newNote, setNewNote] = useState(null);

    // Options
    const nationalities = [
        { code: 'FR', label: 'French', flag: 'FR' },
        { code: 'TH', label: 'Thai', flag: 'TH' },
        { code: 'RU', label: 'Russian', flag: 'RU' },
        { code: 'VN', label: 'Vietnamese', flag: '🇻🇳' },
        { code: 'US', label: 'American', flag: '🇺🇸' },
        { code: 'JP', label: 'Japanese', flag: '🇯🇵' },
        { code: 'KR', label: 'Korean', flag: '🇰🇷' },
        { code: 'CN', label: 'Chinese', flag: '🇨🇳' },
        { code: 'OTHER', label: 'Other', flag: '🌐' },
    ];
    const natFull = { VN: 'Vietnamese', US: 'English', JP: 'Japanese', KR: 'Korean', CN: 'Chinese', FR: 'French', TH: 'Thai', RU: 'Russian', OTHER: 'Other', Vietnamese: 'Vietnamese', American: 'English', Japanese: 'Japanese', Korean: 'Korean', Chinese: 'Chinese' };
    const noteColorMap = {
        amber: { active: 'bg-amber-500/20 text-amber-400 border-amber-500/40 shadow-lg', idle: 'bg-primary/5 border-primary/15 text-slate-300 hover:border-primary/40 hover:bg-primary/10' },
        pink: { active: 'bg-pink-500/20 text-pink-400 border-pink-500/40 shadow-lg', idle: 'bg-primary/5 border-primary/15 text-slate-300 hover:border-primary/40 hover:bg-primary/10' },
        red: { active: 'bg-red-500/20 text-red-400 border-red-500/40 shadow-lg', idle: 'bg-primary/5 border-primary/15 text-slate-300 hover:border-primary/40 hover:bg-primary/10' },
        blue: { active: 'bg-blue-500/20 text-blue-400 border-blue-500/40 shadow-lg', idle: 'bg-primary/5 border-primary/15 text-slate-300 hover:border-primary/40 hover:bg-primary/10' },
        slate: { active: 'bg-slate-500/20 text-slate-400 border-slate-500/40 shadow-lg', idle: 'bg-primary/5 border-primary/15 text-slate-300 hover:border-primary/40 hover:bg-primary/10' },
    };
    const specialNotes = [
        { value: 'VIP', label: 'VIP', icon: 'star', color: 'amber' },
        { value: 'BIRTHDAY', label: 'Birthday', icon: 'cake', color: 'pink' },
        { value: 'ANNIVERSARY', label: 'Anniversary', icon: 'favorite', color: 'red' },
        { value: 'BUSINESS', label: 'Business', icon: 'work', color: 'blue' },
        { value: 'NONE', label: 'None', icon: 'remove_circle_outline', color: 'slate' },
    ];
    const cancellationReasons = [
        'Guest changed their mind',
        'Wrong item ordered',
        'Duplicate order',
        'Kitchen unavailable',
        'Quality issue',
        'Staff entry error',
    ];

    // Toast
    const [toast, setToast] = useState(null);
    // This screen step handles show toast, uses current page data, and updates the UI or backend result.
    const showToast = (message, type = 'error') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3500);
    };

    const { hasPermission } = usePermissions();
    const canManageTables = hasPermission('manage_tables');
    const canCreateOrder = hasPermission('create_order');
    const canUpdateOrder = hasPermission('update_order');
    const canCashout = hasPermission('cashout');
    const canApproveBillDiscount = hasPermission('approve_bill_discount');

    /* ── Fetch ── */
    const fetchData = useCallback(async () => {
        try {
            const [tablesRes, ordersRes, catsRes, prodsRes, dayRes] = await Promise.all([
                tableApi.getAllTables(),
                orderApi.getAllOrders(),
                categoryApi.getAll(),
                productApi.getAll(),
                systemApi.getBusinessDay(),
            ]);

            const allTablesData = tablesRes?.data ? [...tablesRes.data].sort((a, b) => a.id - b.id) : [];
            setAllTables(allTablesData);
            const currentTable = allTablesData.find(t => t.id === Number(id));
            setTable(currentTable || null);

            // Filter orders for this table that are active
            const tableOrders = (ordersRes?.data || []).filter(
                o => o.tableId === Number(id) && ['Pending', 'Order'].includes(o.status)
            );
            setOrders(tableOrders);

            if (catsRes?.data) setCategories(catsRes.data);
            if (prodsRes?.data) setProducts(prodsRes.data);
            setChargeConfig(dayRes?.data || {});
        } catch (err) {
            console.error('Failed to fetch table view data:', err);
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        fetchData();
        const syncTimer = window.setInterval(fetchData, 5000);
        return () => window.clearInterval(syncTimer);
    }, [fetchData]);

    const syncedTableStatus = table?.status;
    const tableVoucherCode = table?.billVoucherCode;
    const tableDiscountPercent = table?.billDiscountPercent;
    const tableDiscountReason = table?.billDiscountReason;

    useEffect(() => {
        if (syncedTableStatus !== 'BillCheck') return;
        setBillDiscountPercent(Number(tableDiscountPercent || 0));
        setBillDiscountReason(tableDiscountReason || '');
        setVoucherCode(tableVoucherCode || '');
        if (!tableVoucherCode) {
            setAppliedVoucher(null);
            return;
        }
        let active = true;
        voucherApi.validate( { tableId: Number(id), code: tableVoucherCode })
            .then(response => active && setAppliedVoucher(response.data))
            .catch(() => active && setAppliedVoucher(null));
        return () => { active = false; };
    }, [id, syncedTableStatus, tableVoucherCode, tableDiscountPercent, tableDiscountReason]);

    useEffect(() => {
        if (!transferPayment?.reference || !transferPayment?.clientToken || transferPayment.status !== 'Pending') return undefined;
        let active = true;
        // This screen step handles check status, uses current page data, and updates the UI or backend result.
        const checkStatus = async () => {
            try {
                const response = await orderApi.getTransferStatus(
                    transferPayment.reference,
                    transferPayment.clientToken
                );
                const status = response?.data;
                if (!active || !status) return;
                setTransferPayment(current => current ? { ...current, ...status } : current);
                if (status.status === 'Paid') {
                    await fetchData();
                    showToast('Bank transfer verified. Bill paid automatically.', 'success');
                    window.setTimeout(() => navigate('/tables'), 900);
                } else if (['Failed', 'Expired'].includes(status.status)) {
                    setTransferError(status.failureReason || 'The payment request is no longer valid.');
                }
            } catch (err) {
                if (active) setTransferError(err.response?.data?.message || 'Could not verify the transfer.');
            }
        };
        checkStatus();
        const timer = window.setInterval(checkStatus, 2500);
        return () => {
            active = false;
            window.clearInterval(timer);
        };
    }, [transferPayment?.reference, transferPayment?.clientToken, transferPayment?.status, fetchData, navigate]);

    /* ── Derived ── */
    const allOrderItems = orders.flatMap(order =>
        (order.items || []).map(item => ({
            ...item,
            note: item.note || localOrderNotes[`${order.id}:${item.productId}`] || '',
            orderId: order.id,
            orderCreatedAt: order.createdAt,
        }))
    );

    const totalBill = orders.reduce((sum, o) => sum + (o.totalPrice || 0), 0);
    const voucherAdjustedTotal = Number(appliedVoucher?.totalAmount ?? totalBill);
    const billDiscountAmount = Math.round(voucherAdjustedTotal * Number(billDiscountPercent || 0) / 100);
    const alcoholGross = allOrderItems
        .filter(item => /beer|wine|cocktail|alcohol|spirit/i.test(item.product?.category?.name || ''))
        .reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
    const discountedSubtotal = Math.max(0, voucherAdjustedTotal - billDiscountAmount);
    const alcoholShare = totalBill > 0 ? alcoholGross / totalBill : 0;
    const alcoholTaxBase = discountedSubtotal * alcoholShare;
    const foodTaxBase = discountedSubtotal - alcoholTaxBase;
    const foodVatIncluded = chargeConfig.foodVatActive ? Math.round(foodTaxBase * Number(chargeConfig.foodVatRate || 0) / 100) : 0;
    const alcoholVatIncluded = chargeConfig.alcoholVatActive ? Math.round(alcoholTaxBase * Number(chargeConfig.alcoholVatRate || 0) / 100) : 0;
    const serviceChargeAmount = chargeConfig.serviceChargeActive ? Math.round(discountedSubtotal * Number(chargeConfig.serviceChargeRate || 0) / 100) : 0;
    const payableTotal = discountedSubtotal + foodVatIncluded + alcoholVatIncluded + serviceChargeAmount;

    const filteredProducts = sortMenuByAvailability(products.filter(p => {
        const matchCat = activeCategory === 'all' || p.categoryId === Number(activeCategory);
        const nameToShow = p.displayName || p.name;
        const matchSearch = !menuSearch || nameToShow.toLowerCase().includes(menuSearch.toLowerCase());
        const visibleOnMenu = p.status !== 'Disabled';
        return matchCat && matchSearch && visibleOnMenu;
    }));

    // This screen step handles get product tone, uses current page data, and updates the UI or backend result.
    const getProductTone = (product) => {
        const category = (product.category?.name || '').toLowerCase();
        if (category.includes('pizza')) return { card: 'border-red-500/25 bg-red-500/[0.07] hover:border-red-400/60', badge: 'bg-red-500/15 text-red-300' };
        if (category.includes('salad')) return { card: 'border-emerald-500/25 bg-emerald-500/[0.07] hover:border-emerald-400/60', badge: 'bg-emerald-500/15 text-emerald-300' };
        if (category.includes('drink') || category.includes('beverage')) return { card: 'border-sky-500/25 bg-sky-500/[0.07] hover:border-sky-400/60', badge: 'bg-sky-500/15 text-sky-300' };
        const tones = [
            { card: 'border-amber-500/25 bg-amber-500/[0.07] hover:border-amber-400/60', badge: 'bg-amber-500/15 text-amber-300' },
            { card: 'border-violet-500/25 bg-violet-500/[0.07] hover:border-violet-400/60', badge: 'bg-violet-500/15 text-violet-300' },
            { card: 'border-cyan-500/25 bg-cyan-500/[0.07] hover:border-cyan-400/60', badge: 'bg-cyan-500/15 text-cyan-300' },
        ];
        return tones[Number(product.categoryId || 0) % tones.length];
    };

    /* ── Cart actions ── */
    // This screen step handles add to cart, uses current page data, and updates the UI or backend result.
    const addToCart = (product) => {
        if (product.status !== 'In Stock' || product.remainingQty === 0) {
            showToast(`${product.name} is sold out today`, 'error');
            return;
        }
        setCart(prev => {
            const idx = prev.findIndex(c => c.productId === product.id);
            if (idx >= 0) {
                if (product.remainingQty != null && prev[idx].quantity >= product.remainingQty) {
                    showToast(`Only ${product.remainingQty} ${product.name} left today`, 'error');
                    return prev;
                }
                const updated = [...prev];
                updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + 1 };
                return updated;
            }
            const nameToStore = product.displayName || product.name;
            return [...prev, {
                productId: product.id,
                name: nameToStore,
                price: product.price,
                quantity: 1,
                remainingQty: product.remainingQty,
                categoryName: product.category?.name || '',
                note: '',
            }];
        });
    };

    // This screen step handles update cart qty, uses current page data, and updates the UI or backend result.
    const updateCartQty = (productId, delta) => {
        setCart(prev => prev.map(c => {
            if (c.productId !== productId) return c;
            const nextQuantity = Math.max(1, c.quantity + delta);
            if (c.remainingQty != null && nextQuantity > c.remainingQty) {
                showToast(`Only ${c.remainingQty} ${c.name} left today`, 'error');
                return c;
            }
            return { ...c, quantity: nextQuantity };
        }));
    };

    // This screen step handles remove from cart, uses current page data, and updates the UI or backend result.
    const removeFromCart = (productId) => {
        setCart(prev => prev.filter(c => c.productId !== productId));
    };

    const noteTemplates = {
        pizza: ['Thin crust', 'Thick crust', 'Extra cheese', 'No cheese', 'Well done'],
        salad: ['Dressing on side', 'No onion', 'No tomato', 'Extra greens'],
        drink: ['No ice', 'Less ice', 'No sugar', 'Less sugar'],
        default: ['No onion', 'Less spicy', 'Extra spicy', 'No sugar', 'Less salt'],
    };
    const allergyOptions = ['Dairy', 'Gluten', 'Peanuts', 'Tree nuts', 'Shellfish', 'Fish', 'Eggs', 'Soy', 'Sesame', 'Mustard', 'Celery', 'Sulphites'];
    const activeNoteItems = cart.filter(item => noteProductIds.includes(item.productId));
    const activeNoteCategories = [...new Set(activeNoteItems.map(item => item.categoryName.toLowerCase()))];
    const activeNoteTemplates = [...new Set(activeNoteCategories.flatMap(category => {
        if (category.includes('pizza')) return noteTemplates.pizza;
        if (category.includes('salad')) return noteTemplates.salad;
        if (category.includes('drink') || category.includes('beverage')) return noteTemplates.drink;
        return noteTemplates.default;
    }))];

    // This screen step handles open item note, uses current page data, and updates the UI or backend result.
    const openItemNote = (item) => {
        const ids = selectedCartIds.includes(item.productId) ? selectedCartIds : [item.productId];
        setNoteProductIds(ids);
        setCustomItemNote(ids.length === 1 ? item.note || '' : '');
    };

    // This screen step handles save item note, uses current page data, and updates the UI or backend result.
    const saveItemNote = (note) => {
        const normalizedNote = note.trim();
        setCart(prev => prev.map(item => (
            noteProductIds.includes(item.productId) ? { ...item, note: normalizedNote } : item
        )));
        setNoteProductIds([]);
        setSelectedCartIds([]);
        setCustomItemNote('');
    };

    // This screen step handles toggle note template, uses current page data, and updates the UI or backend result.
    const toggleNoteTemplate = (note) => {
        const notes = customItemNote.split(',').map(value => value.trim()).filter(Boolean);
        setCustomItemNote(notes.includes(note) ? notes.filter(value => value !== note).join(', ') : [...notes, note].join(', '));
    };

    const cartTotal = cart.reduce((s, c) => s + c.price * c.quantity, 0);

    /* ── Actions ── */
    // This screen step handles handle send order, uses current page data, and updates the UI or backend result.
    const handleSendOrder = async () => {
        if (cart.length === 0) return;
        if (table?.status === 'BillCheck' || paymentLocked) {
            showToast('Bill is locked. No more items can be added.', 'error');
            return;
        }
        setActionLoading(true);
        try {
            const createdOrder = await orderApi.createOrder({
                tableId: Number(id),
                courseTiming,
                items: cart.map(c => ({ productId: c.productId, quantity: c.quantity, note: c.note || undefined })),
            });
            if (createdOrder?.orderId) {
                const nextNotes = { ...localOrderNotes };
                cart.forEach(item => {
                    if (item.note) nextNotes[`${createdOrder.orderId}:${item.productId}`] = item.note;
                });
                setLocalOrderNotes(nextNotes);
                localStorage.setItem(`pos-order-notes-${id}`, JSON.stringify(nextNotes));
            }
            setCart([]);
            await fetchData();
            showToast('Order sent successfully!', 'success');
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to send order');
        } finally { setActionLoading(false); }
    };

    // This screen step handles handle pay, uses current page data, and updates the UI or backend result.
    const handlePay = async () => {
        if (!syncStatus.online && paymentMethod !== 'Cash') {
            setPaymentError('Only cash payment is available while POS is offline.');
            return false;
        }
        if (paymentMethod === 'Bank Transfer') {
            showToast('Bank transfers are completed automatically after verification.', 'error');
            return false;
        }
        setActionLoading(true);
        setPaymentError('');
        setTransferPayment(null);
        setTransferError('');
        try {
            await orderApi.payBill(Number(id), {
                paymentMethod,
                cashReceived: paymentMethod === 'Cash' ? Number(cashReceived || 0) : undefined,
                voucherCode: appliedVoucher?.code || undefined,
                billDiscountPercent,
                billDiscountReason: billDiscountPercent ? billDiscountReason : undefined,
            });
            await fetchData();
            showToast('Payment completed!', 'success');
            setShowChangeDue(false);
            setShowPayment(false);
            setTimeout(() => navigate('/tables'), 800);
            return true;
        } catch (err) {
            const backendMessage = err.response?.data?.message || 'Failed to pay';
            const visibleMessage = backendMessage;
            if (paymentMethod === 'Cash' && showChangeDue) {
                setPaymentError(visibleMessage);
            } else {
                showToast(visibleMessage);
            }
            return false;
        } finally { setActionLoading(false); }
    };

    // This screen step handles open payment workspace, uses current page data, and updates the UI or backend result.
    const openPaymentWorkspace = () => {
        setPaymentLocked(table.status === 'BillCheck');
        if (table.status !== 'BillCheck') {
            setVoucherCode('');
            setAppliedVoucher(null);
            setBillDiscountPercent(0);
            setBillDiscountReason('');
        }
        setCashReceived('');
        setPaymentError('');
        setPaymentVerified(false);
        setShowChangeDue(false);
        setShowPayment(true);
    };

    // This screen step handles create counter transfer, uses current page data, and updates the UI or backend result.
    const createCounterTransfer = async () => {
        setActionLoading(true);
        setTransferError('');
        try {
            const response = await orderApi.createCounterTransfer(Number(id));
            setTransferPayment(response?.data || null);
        } catch (err) {
            setTransferError(err.response?.data?.message || 'Could not create a bank transfer code.');
        } finally {
            setActionLoading(false);
        }
    };

    // This screen step handles apply voucher, uses current page data, and updates the UI or backend result.
    const applyVoucher = async () => {
        if (!voucherCode.trim()) {
            setAppliedVoucher(null);
            showToast('Enter a voucher code first', 'error');
            return;
        }
        setActionLoading(true);
        try {
            const response = await voucherApi.validate( { tableId: Number(id), code: voucherCode.trim() });
            setAppliedVoucher(response.data);
            setVoucherCode(response.data.code);
            showToast(`${response.data.code} applied · ${formatCurrency(response.data.discountAmount)} VND discount`, 'success');
        } catch (err) {
            setAppliedVoucher(null);
            showToast(err.response?.data?.message || 'Voucher is not valid', 'error');
        } finally { setActionLoading(false); }
    };

    // This screen step handles lock bill for payment, uses current page data, and updates the UI or backend result.
    const lockBillForPayment = async () => {
        if (cart.length > 0) {
            showToast('Send or remove pending cart items before Bill Check', 'error');
            return;
        }
        setActionLoading(true);
        try {
            await orderApi.saveBillAdjustments(Number(id), {
                voucherCode: appliedVoucher?.code || null,
                billDiscountPercent,
                billDiscountReason: billDiscountPercent ? billDiscountReason : null,
            });
            await orderApi.checkBill(Number(id));
            await fetchData();
            setPaymentLocked(true);
            showToast('Bill locked. Select a payment method.', 'success');
        } catch (err) {
            showToast(err.response?.data?.message || 'Unable to lock bill');
        } finally {
            setActionLoading(false);
        }
    };

    // This screen step handles handle cash key, uses current page data, and updates the UI or backend result.
    const handleCashKey = (key) => {
        if (key === 'clear') {
            setCashReceived('');
            return;
        }
        if (key === 'backspace') {
            setCashReceived(value => value.slice(0, -1));
            return;
        }
        setCashReceived(value => `${value}${key}`.replace(/^0+(?=\d)/, '').slice(0, 12));
    };

    // This screen step handles confirm cash amount, uses current page data, and updates the UI or backend result.
    const confirmCashAmount = () => {
        const received = Number(cashReceived || 0);
        setPaymentError('');
        if (received < payableTotal) {
            showToast('Cash received is less than the amount due', 'error');
            return;
        }
        setShowChangeDue(true);
    };

    const selectedOrderItem = allOrderItems.find(item => item.id === selectedOrderItemId);

    // This screen step handles add selected order item to cart, uses current page data, and updates the UI or backend result.
    const addSelectedOrderItemToCart = () => {
        if (table?.status === 'BillCheck' || paymentLocked) return;
        if (!selectedOrderItem?.product) return;
        addToCart(selectedOrderItem.product);
        showToast('Added 1 item to cart for confirmation', 'success');
    };

    // This screen step handles remove selected extra from cart, uses current page data, and updates the UI or backend result.
    const removeSelectedExtraFromCart = () => {
        if (table?.status === 'BillCheck' || paymentLocked) return;
        if (!selectedOrderItem?.productId) return;
        const extraItem = cart.find(item => item.productId === selectedOrderItem.productId);
        if (!extraItem) {
            showToast('Use + first before decreasing this item', 'error');
            return;
        }
        if (extraItem.quantity === 1) removeFromCart(extraItem.productId);
        else updateCartQty(extraItem.productId, -1);
    };

    // This screen step handles cancel selected order item, uses current page data, and updates the UI or backend result.
    const cancelSelectedOrderItem = () => {
        if (table?.status === 'BillCheck' || paymentLocked) return;
        if (!selectedOrderItem) return;
        setApproval({ staffCode: '', approvedBy: null, approverName: '', reason: '' });
        setApprovalStep(1);
        setShowCancelApproval(true);
    };

    // This screen step handles begin item hold, uses current page data, and updates the UI or backend result.
    const beginItemHold = (item) => {
        clearTimeout(holdTimer.current);
        holdTimer.current = setTimeout(() => {
            suppressNextItemClick.current = true;
            setMultiSelectMode(true);
            setSelectedOrderItemId(item.id);
            setSelectedOrderItemIds(current => Array.from(new Set([...current, item.id])));
        }, 1000);
    };
    // This screen step handles end item hold, uses current page data, and updates the UI or backend result.
    const endItemHold = () => clearTimeout(holdTimer.current);
    // This screen step handles select order item, uses current page data, and updates the UI or backend result.
    const selectOrderItem = item => {
        if (suppressNextItemClick.current) {
            suppressNextItemClick.current = false;
            return;
        }
        if (multiSelectMode) {
            setSelectedOrderItemIds(current => current.includes(item.id) ? current.filter(value => value !== item.id) : [...current, item.id]);
            setSelectedOrderItemId(item.id);
        } else {
            setSelectedOrderItemId(current => current === item.id ? null : item.id);
            setSelectedOrderItemIds(current => current.includes(item.id) ? [] : [item.id]);
        }
    };
    // This screen step handles confirm item transfer, uses current page data, and updates the UI or backend result.
    const confirmItemTransfer = async () => {
        const picked = allOrderItems.filter(item => selectedOrderItemIds.includes(item.id));
        const orderIds = [...new Set(picked.map(item => item.orderId))];
        if (orderIds.length !== 1) return showToast('Selected items must belong to the same order', 'error');
        setActionLoading(true);
        try {
            await orderApi.transferItems(orderIds[0], { orderItemIds: selectedOrderItemIds, targetTableId: Number(transferTargetId), reason: transferReason || 'Guest requested item transfer' });
            setShowItemTransfer(false); setSelectedOrderItemIds([]); setSelectedOrderItemId(null); setMultiSelectMode(false);
            await fetchData(); showToast('Selected items transferred', 'success');
        } catch (err) { showToast(err.response?.data?.message || 'Item transfer failed', 'error'); }
        finally { setActionLoading(false); }
    };
    // This screen step handles verify supervisor code, uses current page data, and updates the UI or backend result.
    const verifySupervisorCode = async () => {
        setActionLoading(true);
        try {
            const authorized = await authApi.authorizeSupervisor( { staffCode: approval.staffCode });
            setApproval(value => ({ ...value, approvedBy: authorized.data.id, approverName: `${authorized.data.fullName} · ${authorized.data.role}` }));
            setApprovalStep(2);
        } catch (err) { showToast(err.response?.data?.message || 'Supervisor code was not accepted', 'error'); }
        finally { setActionLoading(false); }
    };
    // This screen step handles confirm cancellation, uses current page data, and updates the UI or backend result.
    const confirmCancellation = async () => {
        setActionLoading(true);
        try {
            await orderApi.cancelItem(selectedOrderItem.id, { approvedBy: approval.approvedBy, reason: approval.reason });
            setShowCancelApproval(false); setSelectedOrderItemId(null); setSelectedOrderItemIds([]);
            await fetchData(); showToast('Item cancelled with supervisor approval', 'success');
        } catch (err) { showToast(err.response?.data?.message || 'Supervisor approval failed', 'error'); }
        finally { setActionLoading(false); }
    };

    // This screen step handles save table allergies, uses current page data, and updates the UI or backend result.
    const saveTableAllergies = async () => {
        const allergyNote = selectedAllergies.length ? `ALLERGY: ${selectedAllergies.join(', ')}` : '';
        try {
            await tableApi.updateTable(Number(id), { allergyNote, guestAllergies: selectedAllergies });
            await fetchData();
            setShowAllergyPopup(false);
            showToast('Allergy alert updated', 'success');
        } catch (err) {
            showToast(err.response?.data?.message || 'Unable to update allergy alert');
        }
    };

    /* ── Loading ── */
    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="flex flex-col items-center gap-3">
                    <span className="material-symbols-outlined text-4xl text-primary animate-spin">progress_activity</span>
                    <span className="text-slate-400 text-sm">Loading table view...</span>
                </div>
            </div>
        );
    }

    if (!table) {
        return (
            <div className="flex flex-col items-center justify-center h-full gap-4">
                <span className="material-symbols-outlined text-5xl text-slate-500">error</span>
                <p className="text-slate-400">Table not found</p>
                <button onClick={() => navigate('/tables')} className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 cursor-pointer">
                    Back to Tables
                </button>
            </div>
        );
    }

    const tableStatus = table.status;
    const canOrder = ['Escort', 'Order', 'OrderCheck'].includes(tableStatus) && canCreateOrder;
    const canCheckBill = allOrderItems.length > 0 && (canUpdateOrder || canCreateOrder);
    const canPay = allOrderItems.length > 0 && canCashout;

    return (
        <div className="pos-order-workspace flex h-full overflow-hidden">
            {/* ═══════════════ LEFT — MENU (6/10) ═══════════════ */}
            <div className="pos-menu-workspace w-[60%] flex flex-col border-r border-primary/10 h-full">
                {/* Menu Header */}
                <div className="pos-menu-header px-6 py-3 border-b border-primary/10 flex items-center justify-between flex-shrink-0">
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => navigate('/tables')}
                            className="p-2 rounded-lg hover:bg-primary/10 transition-colors cursor-pointer"
                        >
                            <span className="material-symbols-outlined text-slate-400">arrow_back</span>
                        </button>
                        <h2 className="text-2xl font-black tracking-tight">Menu</h2>
                    </div>
                    <div className={`relative flex h-10 items-center overflow-hidden rounded-xl border transition-all duration-300 ${
                        searchExpanded ? 'w-64 border-primary/30 bg-primary/5' : 'w-10 border-primary/15 bg-primary/5'
                    }`}>
                        <button
                            type="button"
                            onClick={() => setSearchExpanded(true)}
                            className="flex size-10 flex-shrink-0 cursor-pointer items-center justify-center text-slate-400 hover:text-primary"
                            aria-label="Search menu"
                        >
                            <span className="material-symbols-outlined text-xl">search</span>
                        </button>
                        <input
                            value={menuSearch}
                            onChange={e => setMenuSearch(e.target.value)}
                            onBlur={() => { if (!menuSearch) setSearchExpanded(false); }}
                            autoFocus={searchExpanded}
                            className={`h-full min-w-0 flex-1 bg-transparent pr-3 text-sm outline-none placeholder:text-slate-500 transition-opacity duration-200 ${searchExpanded ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
                            placeholder="Search menu..."
                            type="text"
                        />
                    </div>
                </div>

                {/* Category Tabs */}
                <div className="pos-category-strip px-6 py-2.5 flex flex-nowrap gap-2 flex-shrink-0 overflow-x-auto hide-scrollbar border-b border-primary/5">
                    <button
                        onClick={() => setActiveCategory('all')}
                        className={`px-4 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                            activeCategory === 'all' ? 'bg-primary text-white' : 'bg-primary/5 text-slate-400 hover:text-primary'
                        }`}
                    >
                        All
                    </button>
                    {categories.map(cat => (
                        <button
                            key={cat.id}
                            onClick={() => setActiveCategory(String(cat.id))}
                            className={`px-4 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                                activeCategory === String(cat.id) ? 'bg-primary text-white' : 'bg-primary/5 text-slate-400 hover:text-primary'
                            }`}
                        >
                            {cat.name}
                        </button>
                    ))}
                </div>

                {/* Product Grid */}
                <div className="flex-1 overflow-y-auto p-4 hide-scrollbar">
                    {filteredProducts.length > 0 ? (
                        <div className="grid grid-cols-2 min-[1180px]:grid-cols-3 min-[1400px]:grid-cols-4 gap-3">
                            {filteredProducts.map(product => {
                                const inCart = cart.find(c => c.productId === product.id);
                                const nameToShow = product.displayName || product.name;
                                const tone = getProductTone(product);
                                const soldOut = product.status !== 'In Stock' || product.remainingQty === 0;
                                return (
                                    <button
                                        key={product.id}
                                        onClick={() => canOrder ? addToCart(product) : showToast('Permission denied', 'error')}
                                        disabled={!canOrder || soldOut}
                                        className={`pos-product-card group relative min-h-24 border rounded-xl overflow-hidden text-left transition-all cursor-pointer ${tone.card} ${
                                            canOrder && !soldOut ? 'hover:shadow-md active:scale-[0.98]' : 'opacity-50 cursor-not-allowed'
                                        }`}
                                    >
                                        {product.remainingQty !== null && product.remainingQty !== undefined && (
                                            <div className={`absolute right-2 top-2 z-10 flex size-11 flex-col items-center justify-center rounded-xl border shadow-lg ${
                                                soldOut
                                                    ? 'border-red-500/30 bg-red-950/90 text-red-400'
                                                    : 'border-primary/30 bg-slate-panel/95 text-primary'
                                            }`}>
                                                <span className="text-xl font-black leading-none tabular-nums">{product.remainingQty}</span>
                                                <span className="mt-0.5 text-xs font-black uppercase">Left</span>
                                            </div>
                                        )}
                                        {/* Info */}
                                        <div className="flex h-full flex-col justify-between p-3">
                                            <div>
                                                <span className={`inline-flex rounded px-1.5 py-0.5 text-xs font-black uppercase tracking-wide ${tone.badge}`}>{product.category?.name || 'Other'}</span>
                                                <h4 className={`mt-2 pr-12 text-sm font-bold leading-tight ${
                                                    soldOut ? 'text-slate-500 line-through decoration-2 decoration-red-400/80' : ''
                                                }`}>{nameToShow}</h4>
                                            </div>
                                            <div className="mt-3 flex items-end justify-between gap-2">
                                                <p className="text-sm font-bold text-primary">{formatCurrency(product.price)} <span className="text-xs text-slate-500 font-normal">VND</span></p>
                                                {soldOut && (
                                                    <span className="rounded-md bg-red-500/15 px-1.5 py-1 text-xs font-black uppercase text-red-400">
                                                        Sold out
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        {/* Cart badge */}
                                        {inCart && (
                                            <div className="absolute bottom-2 right-2 bg-primary text-white text-xs font-black size-6 rounded-full flex items-center justify-center shadow-lg">
                                                {inCart.quantity}
                                            </div>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-2">
                            <span className="material-symbols-outlined text-4xl">search_off</span>
                            <p className="text-sm">No items found</p>
                        </div>
                    )}
                </div>

                {/* Cart Bar (sticky bottom) */}
                {cart.length > 0 && (
                    <div className="border-t border-primary/10 bg-charcoal px-6 py-4 flex-shrink-0">
                        <div className="flex items-center justify-between mb-3">
                            <h4 className="text-sm font-bold flex items-center gap-2">
                                <span className="material-symbols-outlined text-primary text-base">shopping_cart</span>
                                Cart ({cart.reduce((s, c) => s + c.quantity, 0)} items)
                            </h4>
                            <div className="flex items-center gap-2">
                                {selectedCartIds.length > 0 && (
                                    <button
                                        onClick={() => {
                                            setNoteProductIds(selectedCartIds);
                                            setCustomItemNote('');
                                        }}
                                        className="rounded-lg bg-amber-500/15 px-2.5 py-1.5 text-xs font-bold text-amber-400 cursor-pointer"
                                    >
                                        Note {selectedCartIds.length} items
                                    </button>
                                )}
                                <button onClick={() => { setCart([]); setSelectedCartIds([]); }} className="text-xs text-red-400 hover:text-red-300 cursor-pointer font-medium">
                                    Clear All
                                </button>
                            </div>
                        </div>
                        <div className="max-h-32 overflow-y-auto hide-scrollbar space-y-2 mb-3">
                            {cart.map(item => (
                                <div key={item.productId} className="flex items-center justify-between bg-primary/5 rounded-lg px-3 py-2">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedCartIds(current => (
                                            current.includes(item.productId)
                                                ? current.filter(id => id !== item.productId)
                                                : [...current, item.productId]
                                        ))}
                                        className={`mr-2 flex size-5 flex-shrink-0 cursor-pointer items-center justify-center rounded border ${
                                            selectedCartIds.includes(item.productId)
                                                ? 'border-primary bg-primary text-white'
                                                : 'border-primary/25 text-transparent'
                                        }`}
                                    >
                                        <span className="material-symbols-outlined text-xs">check</span>
                                    </button>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-bold leading-tight line-clamp-2" title={item.name}>{item.name}</p>
                                        <p className="text-xs text-slate-500">{formatCurrency(item.price)} VND</p>
                                        {item.note && <p className="mt-1 truncate text-xs font-medium text-amber-400">Note: {item.note}</p>}
                                    </div>
                                    <div className="flex items-center gap-2 ml-3">
                                        <button
                                            onClick={(e) => { e.stopPropagation(); openItemNote(item); }}
                                            className={`size-7 rounded flex items-center justify-center cursor-pointer transition-colors ${
                                                item.note ? 'bg-amber-500/20 text-amber-400' : 'bg-primary/10 text-slate-400 hover:bg-primary/20'
                                            }`}
                                            title="Internal item note"
                                        >
                                            <span className="material-symbols-outlined text-sm">sticky_note_2</span>
                                        </button>
                                        <button onClick={(e) => { e.stopPropagation(); updateCartQty(item.productId, -1); }} className="size-6 rounded bg-primary/10 flex items-center justify-center hover:bg-primary/20 cursor-pointer">
                                            <span className="material-symbols-outlined text-xs">remove</span>
                                        </button>
                                        <span className="text-xs font-bold w-5 text-center">{item.quantity}</span>
                                        <button onClick={(e) => { e.stopPropagation(); updateCartQty(item.productId, 1); }} className="size-6 rounded bg-primary/10 flex items-center justify-center hover:bg-primary/20 cursor-pointer">
                                            <span className="material-symbols-outlined text-xs">add</span>
                                        </button>
                                        <button onClick={(e) => { e.stopPropagation(); removeFromCart(item.productId); }} className="size-6 rounded bg-red-500/10 flex items-center justify-center hover:bg-red-500/20 text-red-400 cursor-pointer ml-1">
                                            <span className="material-symbols-outlined text-xs">close</span>
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="mb-3 flex items-center gap-2 border-t border-primary/10 pt-3">
                            <span className="text-xs font-black uppercase tracking-wider text-slate-500">Course timing</span>
                            {['ALL_NOW','SHARE','SAME_TIME'].map(value => <button type="button" key={value} onClick={() => setCourseTiming(value)} className={`rounded-lg border px-3 py-2 text-xs font-black ${courseTiming === value ? 'border-amber-400 bg-amber-400/20 text-amber-300' : 'border-primary/15 bg-primary/5 text-slate-500'}`}>{value.replace('_',' ')}</button>)}
                        </div>
                        <div className="flex items-center justify-between">
                            <p className="text-sm font-bold">Total: <span className="text-primary">{formatCurrency(cartTotal)} VND</span></p>
                            <button
                                onClick={() => { if (canCreateOrder) handleSendOrder(); else showToast('Permission denied', 'error'); }}
                                disabled={actionLoading || !canCreateOrder}
                                className={`bg-emerald-500 hover:bg-emerald-600 text-white px-5 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-all cursor-pointer shadow-lg shadow-emerald-500/25 ${!canCreateOrder ? 'opacity-60 cursor-not-allowed' : ''}`}
                            >
                                <span className="material-symbols-outlined text-sm">send</span>
                                Send Order
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* ═══════════════ RIGHT — ORDER DETAIL (4/10) ═══════════════ */}
            <div className="pos-order-detail w-[40%] flex flex-col h-full bg-charcoal">
                {/* Table Info Header */}
                <div className="pos-order-detail-header table-info-bar px-4 py-3 border-b border-primary/10 flex-shrink-0">
                    <button
                        onClick={() => setShowTableSwitcher(true)}
                        className="table-info-chip table-info-chip--table border border-primary/25 bg-primary/10 hover:bg-primary/20 hover:border-primary/50 transition-colors cursor-pointer"
                    >
                        {table.name}
                    </button>
                    <span className="table-info-chip border border-primary/10 bg-primary/5 text-slate-400">
                        <span className="material-symbols-outlined text-xs">location_on</span>
                        <span>{table.zone?.name || 'No Zone'}</span>
                    </span>
                    <span className={`table-info-chip table-info-chip--status border uppercase ${statusText[table.status] || 'text-slate-400'} bg-primary/5 border-primary/10`}>
                        <span className={`size-1.5 rounded-full ${statusDot[table.status] || 'bg-slate-500'}`} />
                        {statusLabel[table.status] || table.status}
                    </span>
                    <button
                        onClick={() => { if (canManageTables) { setNewGuestCount(table.guestCount || null); setShowGuestEdit(true); } else showToast('Permission denied', 'error'); }}
                        className={`table-info-chip table-info-chip--guests border ${canManageTables ? 'bg-primary/5 border-primary/15 hover:border-primary/40 hover:bg-primary/10 cursor-pointer text-slate-300' : 'bg-primary/10 border-primary/8 text-slate-600 cursor-not-allowed'}`}
                    >
                        <span className="material-symbols-outlined text-xs">groups</span>
                        {table.guestCount || '—'}
                    </button>
                    <button
                        onClick={() => { if (canManageTables) { setNewNationality(table.nationality || null); setShowNationalityEdit(true); } else showToast('Permission denied', 'error'); }}
                        className={`table-info-chip border ${table.nationality ? 'bg-sky-500/10 border-sky-500/20 text-sky-400' : 'bg-primary/5 border-primary/10 text-slate-500'}`}
                    >
                        <span className="material-symbols-outlined text-xs">flag</span>
                        {natFull[table.nationality] || table.nationality || 'No Show'}{table.guestLanguage ? ` · ${String(table.guestLanguage).toUpperCase()}` : ''}
                    </button>
                    <button
                        onClick={() => { if (canManageTables) { setNewNote(table.specialNote || 'NONE'); setShowNoteEdit(true); } else showToast('Permission denied', 'error'); }}
                        className={`table-info-chip table-info-chip--special border ${specialRequestStyle[table.specialNote] || 'border-primary/10 bg-primary/5 text-slate-500'}`}
                        title={table.specialNote || 'No special request'}
                    >
                        <span className="material-symbols-outlined text-sm">{specialRequestIcon[table.specialNote] || 'sticky_note_2'}</span>
                        <span>{table.specialNote || 'No special request'}</span>
                    </button>
                </div>

                {/* Order Items List */}
                <div className="flex-1 overflow-y-auto hide-scrollbar">
                    {allOrderItems.length > 0 ? (
                        <div className="space-y-3 pb-4">
                            <div className="sticky top-0 z-20 space-y-2 border-b border-primary/10 bg-charcoal px-6 pb-3 pt-4 shadow-lg shadow-black/10">
                            <button
                                type="button"
                                onClick={() => {
                                    const existing = Array.isArray(table.guestAllergies)
                                        ? table.guestAllergies
                                        : table.allergyNote?.startsWith('ALLERGY:')
                                        ? table.allergyNote.replace('ALLERGY:', '').split(',').map(value => value.trim()).filter(Boolean)
                                        : [];
                                    setSelectedAllergies(existing);
                                    setShowAllergyPopup(true);
                                }}
                                className={`flex h-9 w-full items-center justify-center gap-2 rounded-lg border text-xs font-black uppercase tracking-wide cursor-pointer ${
                                    table.allergyNote?.startsWith('ALLERGY:')
                                        ? 'border-red-500/50 bg-red-500/20 text-red-300 animate-pulse'
                                        : 'border-amber-500/25 bg-amber-500/10 text-amber-400 hover:bg-amber-500/15'
                                }`}
                            >
                                <span className="material-symbols-outlined text-base">warning</span>
                                {table.allergyNote?.startsWith('ALLERGY:') ? table.allergyNote : 'Add customer allergy alert'}
                            </button>
                            <div className="flex items-center justify-between mb-2">
                                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                                    <span className="material-symbols-outlined text-sm">receipt_long</span>
                                    Order Items ({allOrderItems.length})
                                </h4>
                                <div className="flex items-center gap-1">
                                    <button disabled={!selectedOrderItem || actionLoading || table.status === 'BillCheck' || paymentLocked} onClick={cancelSelectedOrderItem} title="Cancel selected item" className="flex size-8 items-center justify-center rounded-lg bg-red-500/10 text-red-400 disabled:opacity-30 cursor-pointer">
                                        <span className="material-symbols-outlined text-sm">close</span>
                                    </button>
                                    <button disabled={!selectedOrderItem || table.status === 'BillCheck' || paymentLocked} onClick={removeSelectedExtraFromCart} title="Decrease pending extra in cart" className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-slate-300 disabled:opacity-30 cursor-pointer">
                                        <span className="material-symbols-outlined text-sm">remove</span>
                                    </button>
                                    <button disabled={!selectedOrderItem || table.status === 'BillCheck' || paymentLocked} onClick={addSelectedOrderItemToCart} title="Add one more to cart" className="flex size-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 disabled:opacity-30 cursor-pointer">
                                        <span className="material-symbols-outlined text-sm">add</span>
                                    </button>
                                    <button disabled={!selectedOrderItemIds.length || table.status === 'BillCheck' || paymentLocked} onClick={() => setShowItemTransfer(true)} title="Transfer selected items" className="flex size-8 items-center justify-center rounded-lg bg-blue-500/15 text-blue-400 disabled:opacity-30 cursor-pointer">
                                        <span className="material-symbols-outlined text-sm">move_item</span>
                                    </button>
                                </div>
                            </div>
                            </div>
                            <div className="space-y-3 px-6">
                            {allOrderItems.map((item, idx) => {
                                return (
                                    <button
                                        type="button"
                                        key={item.id || idx}
                                        onPointerDown={() => beginItemHold(item)}
                                        onPointerUp={endItemHold}
                                        onPointerLeave={endItemHold}
                                        onClick={() => selectOrderItem(item)}
                                        className={`w-full rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                                            selectedOrderItemIds.includes(item.id)
                                                ? 'border-primary/60 bg-primary/15 ring-1 ring-primary/20'
                                                : 'border-primary/10 bg-primary/5 hover:border-primary/25'
                                        }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="flex size-12 flex-shrink-0 items-center justify-center rounded-xl bg-primary text-2xl font-black text-white shadow-lg shadow-primary/20">
                                                {item.quantity}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <h5 className="text-sm font-bold leading-tight line-clamp-2" title={item.product?.name}>{item.product?.name || `Item #${item.id}`}</h5>
                                                    <StatusBadge status={item.status} />
                                                </div>
                                                {item.note && (
                                                    <div className="mt-1.5 inline-flex h-6 max-w-full items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/15 px-2 text-xs font-bold text-amber-300">
                                                        <span className="material-symbols-outlined text-xs">sticky_note_2</span>
                                                        <span className="truncate">{item.note}</span>
                                                    </div>
                                                )}
                                            </div>
                                            <div className="flex-shrink-0 text-right text-xs leading-5 text-slate-500">
                                                <p className="font-semibold text-slate-400">Staff</p>
                                                <p className="tabular-nums">{formatTime(item.createdAt)}</p>
                                            </div>
                                        </div>
                                    </button>
                                );
                            })}
                            </div>
                        </div>
                    ) : (
                        <div className="pos-order-empty flex-1 flex flex-col items-center justify-center h-full text-slate-500 gap-3 py-16">
                            <span className="pos-order-empty__icon material-symbols-outlined text-5xl">receipt_long</span>
                            <p className="text-sm font-bold">No orders yet</p>
                            <p className="text-xs text-slate-600">Pick items from the menu to start</p>
                        </div>
                    )}
                </div>

                {/* Bottom Action Buttons */}
                <div className="pos-order-footer border-t border-primary/10 px-6 py-4 flex-shrink-0 space-y-3">
                    {/* Summary */}
                    <div className="pos-order-total flex items-center justify-between">
                        <span className="text-xs text-slate-500 uppercase font-bold">Grand Total</span>
                        <span className="text-lg font-black text-primary">{formatCurrency(totalBill)} VND</span>
                    </div>

                    {/* Buttons */}
                    <div className="flex gap-3">
                        {canCheckBill && (
                            <button
                                onClick={() => setShowOrderCheck(true)}
                                disabled={actionLoading}
                                className="flex-1 py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 bg-amber-500/15 text-amber-400 border border-amber-500/30 hover:bg-amber-500/25 transition-all cursor-pointer"
                            >
                                <span className="material-symbols-outlined text-base">fact_check</span>
                                Order Check
                            </button>
                        )}
                        {canPay && (
                            <button
                                onClick={openPaymentWorkspace}
                                disabled={actionLoading}
                                className="flex-1 py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 bg-emerald-500 text-white hover:bg-emerald-600 transition-all cursor-pointer shadow-lg shadow-emerald-500/25"
                            >
                                <span className="material-symbols-outlined text-base">payments</span>
                                Pay Bill
                            </button>
                        )}
                        {!canCheckBill && !canPay && allOrderItems.length === 0 && (
                            <div className="flex-1 py-3 rounded-xl text-sm text-slate-600 text-center border border-primary/10">
                                Add items from menu to start ordering
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Order check preview */}
            {showOrderCheck && (
                <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-5" onClick={() => setShowOrderCheck(false)}>
                    <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-primary/20 bg-background-dark shadow-2xl" onClick={event => event.stopPropagation()}>
                        <div className="flex items-center justify-between border-b border-primary/10 px-5 py-4">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-widest text-amber-400">Review before locking bill</p>
                                <h3 className="mt-1 text-xl font-black">Order Check · {table.name}</h3>
                            </div>
                            <button onClick={() => setShowOrderCheck(false)} className="flex size-9 items-center justify-center rounded-lg bg-primary/5 cursor-pointer">
                                <span className="material-symbols-outlined">close</span>
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-5">
                            <div className="mb-2 grid grid-cols-[1fr_80px] border-b border-primary/10 px-3 pb-2 text-xs font-black uppercase tracking-wider text-slate-500">
                                <span>Item name</span>
                                <span className="text-center">Quantity</span>
                            </div>
                            <div className="space-y-2">
                            {allOrderItems.filter(item => item.status !== 'Cancelled').map(item => (
                                <div key={item.id} className="grid grid-cols-[1fr_80px] items-center gap-3 rounded-xl bg-primary/5 px-3 py-2.5">
                                    <div>
                                        <p className="text-sm font-bold">{item.product?.name}</p>
                                        {item.note && <p className="mt-1 text-xs font-semibold text-amber-400">{item.note}</p>}
                                    </div>
                                    <p className="text-center text-lg font-black">{item.quantity}</p>
                                </div>
                            ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Full-screen payment workspace */}
            {showPayment && (
                <div className="fixed inset-0 z-[100] flex bg-charcoal">
                    <div className="flex flex-1 flex-col">
                        <div className="flex items-center justify-between border-b border-white/10 px-8 py-5">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-400">Payment workspace</p>
                                <h2 className="mt-1 text-3xl font-black">{table.name}</h2>
                            </div>
                            <button onClick={() => setShowPayment(false)} className="flex size-11 items-center justify-center rounded-xl border border-white/10 bg-white/5 cursor-pointer">
                                <span className="material-symbols-outlined">close</span>
                            </button>
                        </div>
                        <div className="grid flex-1 grid-cols-[1fr_420px] gap-6 overflow-hidden p-8">
                            <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
                                <h3 className="border-b border-white/10 px-5 py-4 text-sm font-black uppercase tracking-wider text-slate-400">Bill items</h3>
                                <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-5">
                                    {allOrderItems.filter(item => item.status !== 'Cancelled').map(item => (
                                        <div key={item.id} className="flex justify-between rounded-xl bg-white/[0.04] px-4 py-3">
                                            <div>
                                                <p className="font-bold">{item.product?.displayName || item.product?.name}</p>
                                                {item.note && <p className="mt-1 text-xs text-amber-400">{item.note}</p>}
                                            </div>
                                            <p className="font-bold">x{item.quantity}</p>
                                        </div>
                                    ))}
                                </div>
                                <div className="flex-shrink-0 space-y-2 border-t border-primary/25 bg-background-dark px-5 py-4 text-xs">
                                    <div className="flex justify-between text-slate-400"><span>Item total</span><b className="text-white">{formatCurrency(totalBill)} VND</b></div>
                                    {chargeConfig.foodVatActive && <div className="flex justify-between text-slate-500"><span>Food VAT ({Number(chargeConfig.foodVatRate)}%)</span><span>+{formatCurrency(foodVatIncluded)} VND</span></div>}
                                    {chargeConfig.alcoholVatActive && alcoholGross > 0 && <div className="flex justify-between text-slate-500"><span>Alcohol VAT ({Number(chargeConfig.alcoholVatRate)}%)</span><span>+{formatCurrency(alcoholVatIncluded)} VND</span></div>}
                                    {chargeConfig.serviceChargeActive && <div className="flex justify-between text-slate-500"><span>{chargeConfig.serviceChargeName || 'Service charge'} ({Number(chargeConfig.serviceChargeRate)}%)</span><span>+{formatCurrency(serviceChargeAmount)} VND</span></div>}
                                    {appliedVoucher && <div className="flex justify-between text-emerald-400"><span>Voucher · {appliedVoucher.code}</span><b>-{formatCurrency(appliedVoucher.discountAmount)} VND</b></div>}
                                    {billDiscountAmount > 0 && <div className="flex justify-between text-amber-300"><span>Bill discount · {billDiscountPercent}%</span><b>-{formatCurrency(billDiscountAmount)} VND</b></div>}
                                    <div className="flex justify-between border-t border-white/10 pt-3 text-base font-black"><span>Amount due</span><span className="text-emerald-400">{formatCurrency(payableTotal)} VND</span></div>
                                </div>
                            </div>
                            <div className="flex flex-col rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.04] p-6">
                                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Amount due</p>
                                <p className="mt-2 text-4xl font-black text-emerald-400">{formatCurrency(payableTotal)} <span className="text-sm text-slate-500">VND</span></p>
                                {appliedVoucher && <div className="mt-2 flex items-center justify-between rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300"><span>{appliedVoucher.code} · {appliedVoucher.discountPercent}% {appliedVoucher.scope.toLowerCase()}</span><b>-{formatCurrency(appliedVoucher.discountAmount)} VND</b></div>}
                                {!paymentLocked ? (
                                    <>
                                        <div className="mt-8">
                                            <label className="text-xs font-bold uppercase tracking-wider text-slate-400">Voucher</label>
                                            <div className="mt-2 flex gap-2">
                                                <input value={voucherCode} onChange={event => { setVoucherCode(event.target.value.toUpperCase()); setAppliedVoucher(null); }} placeholder="DR10001 or FD50018" className="h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-3 text-sm uppercase outline-none focus:border-emerald-500/50" />
                                                <button disabled={actionLoading} onClick={applyVoucher} className="h-11 rounded-xl border border-white/10 px-4 text-xs font-bold cursor-pointer disabled:opacity-40">Apply</button>
                                            </div>
                                        </div>
                                        {canApproveBillDiscount && <div className="mt-5">
                                            <label className="text-xs font-bold uppercase tracking-wider text-slate-400">Bill discount</label>
                                            <div className="mt-2 grid grid-cols-5 gap-2">
                                                {[0, 5, 10, 15, 20].map(percent => <button key={percent} onClick={() => { setBillDiscountPercent(percent); if (!percent) setBillDiscountReason(''); }} className={`h-10 rounded-lg border text-xs font-black ${billDiscountPercent === percent ? 'border-amber-400 bg-amber-500/15 text-amber-300' : 'border-white/10 bg-white/5 text-slate-400'}`}>{percent ? `${percent}%` : 'None'}</button>)}
                                            </div>
                                            {billDiscountPercent > 0 && <div className="mt-2"><AppSelect value={billDiscountReason} onChange={setBillDiscountReason} options={['Guest complaint', 'Service recovery', 'Quality issue', 'Manager courtesy']} placeholder="Select approved reason" icon="support_agent" /></div>}
                                        </div>}
                                        <div className="mt-5 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-300">
                                            Check items and apply discounts before locking the bill. No changes are allowed afterward.
                                        </div>
                                        <button onClick={lockBillForPayment} disabled={actionLoading || (billDiscountPercent > 0 && !billDiscountReason)} className="mt-auto h-14 rounded-xl bg-amber-500 text-base font-black text-white hover:bg-amber-600 disabled:opacity-50 cursor-pointer">
                                            Bill Check · Lock Bill
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <div className="mt-6">
                                            <div className="mb-3 flex items-center gap-2 rounded-lg bg-red-500/10 px-3 py-2 text-xs font-bold uppercase tracking-wide text-red-300">
                                                <span className="material-symbols-outlined text-sm">lock</span>
                                                Bill locked · Items and vouchers disabled
                                            </div>
                                            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Payment method</p>
                                            <div className="mt-2 grid grid-cols-2 gap-2">
                                                {['Cash', 'Card', 'Bank Transfer', 'Other'].map(method => {
                                                    const disabledOffline = !syncStatus.online && method !== 'Cash';
                                                    return (
                                                    <button
                                                        key={method}
                                                        disabled={disabledOffline}
                                                        onClick={() => {
                                                            setPaymentMethod(method);
                                                            setPaymentVerified(false);
                                                            setTransferError('');
                                                            if (method !== 'Bank Transfer') setTransferPayment(null);
                                                        }}
                                                        className={`h-11 rounded-xl border text-xs font-bold cursor-pointer disabled:cursor-not-allowed disabled:opacity-30 ${paymentMethod === method ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400' : 'border-white/10 bg-white/5 text-slate-400'}`}
                                                    >
                                                        {method}
                                                    </button>
                                                );})}
                                            </div>
                                            {!syncStatus.online && <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-300">Offline mode: cash payments only. The transaction will sync automatically when the connection returns.</div>}
                                        </div>

                                        {paymentMethod === 'Cash' ? (
                                            <div className="mt-5">
                                                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Cash received</p>
                                                <div className="mt-2 rounded-xl bg-white/5 px-4 py-3 text-right text-2xl font-black text-white">
                                                    {formatCurrency(Number(cashReceived || 0))} <span className="text-xs text-slate-500">VND</span>
                                                </div>
                                                <div className="mt-2 grid grid-cols-3 gap-2">
                                                    {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'backspace'].map(key => (
                                                        <button key={key} onClick={() => handleCashKey(key)} className="h-10 rounded-lg border border-white/10 bg-white/5 text-sm font-bold hover:bg-white/10 cursor-pointer">
                                                            {key === 'backspace' ? '⌫' : key === 'clear' ? 'C' : key}
                                                        </button>
                                                    ))}
                                                </div>
                                                <button onClick={confirmCashAmount} className="mt-3 h-12 w-full rounded-xl bg-emerald-500 text-sm font-black text-white cursor-pointer">
                                                    Confirm Cash
                                                </button>
                                            </div>
                                        ) : paymentMethod === 'Bank Transfer' ? (
                                            <div className="mt-5">
                                                {!transferPayment ? (
                                                    <>
                                                        <div className="rounded-xl border border-sky-500/20 bg-sky-500/10 p-3 text-xs leading-5 text-sky-200">
                                                            Generate a unique code for this bill. The table will cash out automatically only after SePay verifies the transfer.
                                                        </div>
                                                        <button
                                                            onClick={createCounterTransfer}
                                                            disabled={actionLoading}
                                                            className="mt-3 h-12 w-full rounded-xl bg-sky-500 text-sm font-black text-white disabled:opacity-40"
                                                        >
                                                            {actionLoading ? 'Generating...' : 'Generate Bank QR'}
                                                        </button>
                                                    </>
                                                ) : (
                                                    <div className="rounded-2xl border border-sky-500/25 bg-sky-500/5 p-4 text-center">
                                                        <img
                                                            src={transferPayment.qrUrl}
                                                            alt={`Bank transfer QR ${transferPayment.reference}`}
                                                            className="mx-auto size-48 rounded-xl bg-white object-contain p-2"
                                                        />
                                                        <p className="mt-3 text-xs font-black uppercase tracking-[0.18em] text-slate-500">Payment code</p>
                                                        <p className="mt-1 font-mono text-2xl font-black tracking-wider text-sky-300">{transferPayment.reference}</p>
                                                        <p className="mt-2 text-xl font-black text-white">{formatCurrency(transferPayment.amount)} VND</p>
                                                        <p className="mt-1 text-xs text-slate-400">{transferPayment.bankCode} · {transferPayment.accountNumber}</p>
                                                        <div className="mt-3 flex items-center justify-center gap-2 text-xs font-bold text-amber-300">
                                                            <span className="material-symbols-outlined animate-spin text-base">progress_activity</span>
                                                            Waiting for bank confirmation
                                                        </div>
                                                    </div>
                                                )}
                                                {transferError && (
                                                    <div className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                                                        {transferError}
                                                    </div>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="mt-5">
                                                <button
                                                    onClick={() => setPaymentVerified(value => !value)}
                                                    className={`flex h-12 w-full items-center justify-center gap-2 rounded-xl border text-xs font-bold cursor-pointer ${paymentVerified ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400' : 'border-white/10 bg-white/5 text-slate-400'}`}
                                                >
                                                    <span className="material-symbols-outlined text-base">{paymentVerified ? 'check_circle' : 'radio_button_unchecked'}</span>
                                                    Payment received and verified
                                                </button>
                                                <button onClick={handlePay} disabled={!paymentVerified || actionLoading} className="mt-3 h-12 w-full rounded-xl bg-emerald-500 text-sm font-black text-white disabled:opacity-40 cursor-pointer">
                                                    Confirm Payment
                                                </button>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Cash change confirmation */}
            {showChangeDue && (
                <div
                    className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-4"
                    onClick={() => !actionLoading && setShowChangeDue(false)}
                >
                    <div
                        className="w-full max-w-md rounded-3xl border border-emerald-500/30 bg-background-dark p-7 text-center shadow-2xl"
                        onClick={event => event.stopPropagation()}
                    >
                        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                            <span className="material-symbols-outlined text-3xl">payments</span>
                        </div>
                        <p className="mt-5 text-xs font-black uppercase tracking-[0.2em] text-slate-500">Change due</p>
                        <p className="mt-2 text-4xl font-black text-emerald-400">
                            {formatCurrency(Number(cashReceived) - payableTotal)} <span className="text-sm text-slate-500">VND</span>
                        </p>
                        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-white/5 p-3 text-xs">
                            <div>
                                <p className="text-slate-500">Received</p>
                                <p className="mt-1 font-bold">{formatCurrency(Number(cashReceived))} VND</p>
                            </div>
                            <div>
                                <p className="text-slate-500">Amount due</p>
                                <p className="mt-1 font-bold">{formatCurrency(payableTotal)} VND</p>
                            </div>
                        </div>
                        {paymentError && (
                            <div className="mt-4 flex items-start gap-3 rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-left text-sm text-red-300">
                                <span className="material-symbols-outlined text-xl">error</span>
                                <p>{paymentError}</p>
                            </div>
                        )}
                        <button
                            type="button"
                            onClick={() => setShowChangeDue(false)}
                            disabled={actionLoading}
                            className="mt-6 h-13 w-full rounded-xl border border-white/10 text-sm font-bold text-slate-300 hover:bg-white/5 disabled:opacity-50 cursor-pointer"
                        >
                            Back to Payment
                        </button>
                        <button
                            onClick={handlePay}
                            disabled={actionLoading}
                            className="mt-3 h-13 w-full rounded-xl bg-emerald-500 text-sm font-black text-white hover:bg-emerald-600 disabled:opacity-50 cursor-pointer"
                        >
                            Done · Cash Out
                        </button>
                    </div>
                </div>
            )}

            {/* Allergy selector */}
            {showAllergyPopup && (
                <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/70 p-4" onClick={() => setShowAllergyPopup(false)}>
                    <div className="w-full max-w-md rounded-2xl border border-red-500/25 bg-background-dark p-5 shadow-2xl" onClick={event => event.stopPropagation()}>
                        <p className="text-xs font-black uppercase tracking-[0.2em] text-red-400">Safety alert</p>
                        <h3 className="mt-1 text-xl font-black">Customer allergies</h3>
                        <p className="mt-1 text-xs text-slate-500">Select all that apply. This alert stays visible above Order Items.</p>
                        <div className="mt-5 grid grid-cols-2 gap-2">
                            {allergyOptions.map(allergy => (
                                <button key={allergy} onClick={() => setSelectedAllergies(current => current.includes(allergy) ? current.filter(value => value !== allergy) : [...current, allergy])} className={`h-11 rounded-xl border text-xs font-bold cursor-pointer ${selectedAllergies.includes(allergy) ? 'border-red-500/50 bg-red-500/20 text-red-300' : 'border-primary/15 bg-primary/5 text-slate-400'}`}>{allergy}</button>
                            ))}
                        </div>
                        <div className="mt-5 flex gap-2">
                            <button onClick={() => setShowAllergyPopup(false)} className="h-11 flex-1 rounded-xl border border-primary/15 text-xs font-bold cursor-pointer">Cancel</button>
                            <button onClick={saveTableAllergies} className="h-11 flex-1 rounded-xl bg-red-500 text-xs font-black text-white cursor-pointer">Save alert</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Transfer Table Popup */}
            {showTableSwitcher && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowTableSwitcher(false)}>
                    <div className="bg-background-dark border border-primary/20 rounded-xl p-6 w-[520px] max-w-[90vw] max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between mb-5">
                            <div className="flex items-center gap-3">
                                <div className="size-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                                    <span className="material-symbols-outlined text-primary">swap_horiz</span>
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold">Transfer Table</h3>
                                    <p className="text-xs text-slate-500">Select an empty table to transfer to</p>
                                </div>
                            </div>
                            <button onClick={() => setShowTableSwitcher(false)} className="size-8 rounded-lg bg-primary/5 flex items-center justify-center hover:bg-primary/10 cursor-pointer transition-colors">
                                <span className="material-symbols-outlined text-sm text-slate-400">close</span>
                            </button>
                        </div>
                        <div className="overflow-y-auto hide-scrollbar flex-1">
                            <div className="space-y-5">
                                {Object.entries(allTables.filter(t => t.id !== Number(id)).reduce((groups, t) => {
                                    const zoneName = t.zone?.name || 'No Zone';
                                    (groups[zoneName] ||= []).push(t);
                                    return groups;
                                }, {})).map(([zoneName, zoneTables]) => <section key={zoneName}>
                                    <div className="mb-2 flex items-center gap-2"><span className="material-symbols-outlined text-base text-primary">location_on</span><h4 className="text-sm font-black text-white">{zoneName}</h4><span className="text-xs text-slate-500">{zoneTables.filter(t => t.status === 'Ready').length} available</span></div>
                                    <div className="grid grid-cols-4 gap-2">{zoneTables.map(t => {
                                        const isReady = t.status === 'Ready';
                                        return <button key={t.id} disabled={!isReady} onClick={async () => {
                                            try {
                                                await tableApi.transferTable(Number(id), t.id);
                                                setShowTableSwitcher(false);
                                                showToast(`Transferred to ${t.name}`, 'success');
                                                navigate(`/tables/${t.id}`);
                                            } catch (err) { showToast(err?.response?.data?.message || 'Transfer failed', 'error'); }
                                        }} className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 transition-all ${isReady ? 'cursor-pointer border-emerald-500/35 bg-emerald-500/10 text-emerald-300 shadow-lg shadow-emerald-500/5 hover:bg-emerald-500/20' : 'cursor-not-allowed border-white/5 bg-white/[.02] text-slate-600 opacity-35'}`}>
                                            <span className={`size-3 rounded-full ${statusDot[t.status] || 'bg-slate-500'}`} /><span className="text-sm font-black">{t.name}</span><span className="text-xs uppercase">{statusLabel[t.status] || t.status}</span>
                                        </button>;
                                    })}</div>
                                </section>)}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Transfer selected order items */}
            {showItemTransfer && (
                <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4" onClick={() => setShowItemTransfer(false)}>
                    <div className="w-full max-w-lg rounded-2xl border border-blue-500/25 bg-background-dark p-6" onClick={e => e.stopPropagation()}>
                        <p className="text-xs font-black uppercase tracking-[.2em] text-blue-400">Item transfer</p>
                        <h3 className="mt-1 text-xl font-black">Move {selectedOrderItemIds.length} selected item(s)</h3>
                        <p className="mt-1 text-xs text-slate-500">Hold an item for 1 second to start multi-select, then click other items.</p>
                        <div className="mt-5 grid grid-cols-4 gap-2">
                            {allTables.filter(t => t.id !== Number(id) && ['Escort', 'Order', 'OrderCheck'].includes(t.status)).map(t => <button key={t.id} onClick={() => setTransferTargetId(String(t.id))} className={`h-16 rounded-xl border text-sm font-bold ${String(t.id) === transferTargetId ? 'border-blue-500 bg-blue-500/20 text-blue-300' : 'border-white/10 bg-white/5 text-slate-400'}`}>{t.name}<span className="mt-1 block text-xs uppercase opacity-60">{statusLabel[t.status] || t.status}</span></button>)}
                        </div>
                        <input value={transferReason} onChange={e => setTransferReason(e.target.value)} placeholder="Transfer reason" className="mt-4 h-11 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-white outline-none" />
                        <div className="mt-5 flex gap-2"><button onClick={() => setShowItemTransfer(false)} className="h-11 flex-1 rounded-xl border border-white/10">Back</button><button disabled={!transferTargetId || actionLoading} onClick={confirmItemTransfer} className="h-11 flex-1 rounded-xl bg-blue-500 font-black disabled:opacity-30">Transfer items</button></div>
                    </div>
                </div>
            )}

            {/* Supervisor approval for a real item cancellation */}
            {showCancelApproval && (
                <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-4" onClick={() => setShowCancelApproval(false)}>
                    <div className="w-full max-w-md rounded-2xl border border-red-500/30 bg-background-dark p-6" onClick={e => e.stopPropagation()}>
                        <p className="text-xs font-black uppercase tracking-[.2em] text-red-400">Protected action</p>
                        <h3 className="mt-1 text-xl font-black">Cancel {selectedOrderItem?.product?.name}</h3>
                        <div className="mt-4 flex items-center gap-2 text-xs font-bold uppercase tracking-wider"><span className={approvalStep === 1 ? 'text-red-400' : 'text-emerald-400'}>1. Staff code</span><span className="text-slate-600">→</span><span className={approvalStep === 2 ? 'text-red-400' : 'text-slate-600'}>2. Reason</span></div>
                        {approvalStep === 1 ? <>
                            <p className="mt-4 text-xs text-slate-500">Enter an active Leader, Assistant Manager, RM or Admin staff code. No password is required.</p>
                            <input autoFocus value={approval.staffCode} onChange={e => setApproval({...approval, staffCode:e.target.value})} onKeyDown={e => { if (e.key === 'Enter' && approval.staffCode) verifySupervisorCode(); }} placeholder="Supervisor staff code" className="mt-4 h-12 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-center text-lg font-black tracking-widest text-white outline-none" />
                            <div className="mt-3 grid grid-cols-3 gap-2">{[1,2,3,4,5,6,7,8,9,'clear',0,'backspace'].map(key => <button key={key} onClick={() => setApproval(value => ({...value, staffCode: key === 'clear' ? '' : key === 'backspace' ? value.staffCode.slice(0,-1) : `${value.staffCode}${key}`.slice(0,12)}))} className="h-11 rounded-xl bg-white/5 font-bold hover:bg-white/10">{key === 'backspace' ? '⌫' : key === 'clear' ? 'Clear' : key}</button>)}</div>
                            <div className="mt-4 flex gap-2"><button onClick={() => setShowCancelApproval(false)} className="h-11 flex-1 rounded-xl border border-white/10">Back</button><button disabled={!approval.staffCode.trim() || actionLoading} onClick={verifySupervisorCode} className="h-11 flex-1 rounded-xl bg-red-500 font-black disabled:opacity-30">Continue</button></div>
                        </> : <>
                            <div className="mt-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs font-bold text-emerald-400">{approval.approverName}</div>
                            <p className="mt-4 text-xs text-slate-500">Select the cancellation reason.</p>
                            <div className="mt-3 grid grid-cols-2 gap-2">{cancellationReasons.map(reason => <button key={reason} onClick={() => setApproval({...approval, reason})} className={`min-h-12 rounded-xl border px-3 text-left text-xs font-bold ${approval.reason === reason ? 'border-red-500/50 bg-red-500/20 text-red-300' : 'border-white/10 bg-white/5 text-slate-400'}`}>{reason}</button>)}</div>
                            <div className="mt-4 flex gap-2"><button onClick={() => setApprovalStep(1)} className="h-11 flex-1 rounded-xl border border-white/10">Previous</button><button disabled={!approval.reason || actionLoading} onClick={confirmCancellation} className="h-11 flex-1 rounded-xl bg-red-500 font-black disabled:opacity-30">Confirm cancellation</button></div>
                        </>}
                    </div>
                </div>
            )}

            {/* Guest Count Edit Popup */}
            {showGuestEdit && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowGuestEdit(false)}>
                    <div className="bg-background-dark border border-primary/20 rounded-xl p-6 w-[380px] max-w-[90vw]" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-3 mb-5">
                            <div className="size-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                                <span className="material-symbols-outlined text-primary">groups</span>
                            </div>
                            <div>
                                <h3 className="text-lg font-bold">Guest Count</h3>
                                <p className="text-xs text-slate-500">Update guests for <span className="text-primary font-semibold">{table.name}</span></p>
                            </div>
                        </div>
                        <div className="grid grid-cols-6 gap-2 mb-4">
                            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                                <button
                                    key={n}
                                    type="button"
                                    onClick={() => setNewGuestCount(n)}
                                    className={`py-2.5 rounded-lg text-sm font-bold transition-all cursor-pointer border ${
                                        newGuestCount === n
                                            ? 'bg-primary text-white border-primary shadow-lg shadow-primary/25'
                                            : 'bg-primary/5 border-primary/15 text-slate-300 hover:border-primary/40 hover:bg-primary/10'
                                    }`}
                                >
                                    {n}
                                </button>
                            ))}
                            <button
                                type="button"
                                onClick={() => setNewGuestCount('Party')}
                                className={`col-span-2 py-2.5 rounded-lg text-sm font-bold transition-all cursor-pointer border flex items-center justify-center gap-1.5 ${
                                    newGuestCount === 'Party'
                                        ? 'bg-primary text-white border-primary shadow-lg shadow-primary/25'
                                        : 'bg-primary/5 border-primary/15 text-slate-300 hover:border-primary/40 hover:bg-primary/10'
                                }`}
                            >
                                <span className="material-symbols-outlined text-sm">celebration</span>
                                Party
                            </button>
                        </div>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setShowGuestEdit(false)}
                                className="flex-1 py-2.5 border border-primary/20 rounded-lg text-sm font-medium hover:bg-primary/5 cursor-pointer transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    if (!newGuestCount) return;
                                    setShowGuestEdit(false);
                                    try {
                                        await tableApi.updateTable(Number(id), {
                                            guestCount: newGuestCount === 'Party' ? 'Party' : Number(newGuestCount),
                                        });
                                        await fetchData();
                                        showToast('Guest count updated!', 'success');
                                    } catch (err) {
                                        showToast(err.response?.data?.message || 'Failed to update guest count');
                                    }
                                }}
                                disabled={!newGuestCount}
                                className={`flex-1 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                                    newGuestCount
                                        ? 'bg-primary text-white hover:bg-primary/90 shadow-lg shadow-primary/25'
                                        : 'bg-slate-700 text-slate-500 cursor-not-allowed'
                                }`}
                            >
                                <span className="material-symbols-outlined text-sm">check</span>
                                Update
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Nationality Edit Popup */}
            {showNationalityEdit && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowNationalityEdit(false)}>
                    <div className="bg-background-dark border border-primary/20 rounded-xl p-6 w-[380px] max-w-[90vw]" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-3 mb-5">
                            <div className="size-10 rounded-full bg-sky-500/10 flex items-center justify-center flex-shrink-0">
                                <span className="material-symbols-outlined text-sky-400">flag</span>
                            </div>
                            <div>
                                <h3 className="text-lg font-bold">Nationality</h3>
                                <p className="text-xs text-slate-500">Update nationality for <span className="text-primary font-semibold">{table.name}</span></p>
                            </div>
                        </div>
                        <div className="grid grid-cols-3 gap-2 mb-4">
                            {nationalities.filter(n => n.code !== 'OTHER').map(n => (
                                <button
                                    key={n.code}
                                    type="button"
                                    onClick={() => setNewNationality(n.label)}
                                    className={`py-3 rounded-lg text-sm font-bold transition-all cursor-pointer border flex flex-col items-center gap-1.5 ${
                                        newNationality === n.label
                                            ? 'bg-sky-500/15 text-sky-400 border-sky-500/40 shadow-lg shadow-sky-500/10'
                                            : 'bg-primary/5 border-primary/15 text-slate-300 hover:border-primary/40 hover:bg-primary/10'
                                    }`}
                                >
                                    <span className="text-xl">{n.flag}</span>
                                    <span>{n.label}</span>
                                </button>
                            ))}
                        </div>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setShowNationalityEdit(false)}
                                className="flex-1 py-2.5 border border-primary/20 rounded-lg text-sm font-medium hover:bg-primary/5 cursor-pointer transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    setShowNationalityEdit(false);
                                    try {
                                        await tableApi.updateTable(Number(id), { nationality: newNationality || '' });
                                        await fetchData();
                                        showToast('Nationality updated!', 'success');
                                    } catch (err) {
                                        showToast(err.response?.data?.message || 'Failed to update nationality');
                                    }
                                }}
                                className="flex-1 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer bg-sky-500 text-white hover:bg-sky-600 shadow-lg shadow-sky-500/25"
                            >
                                <span className="material-symbols-outlined text-sm">check</span>
                                Update
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Special Note Edit Popup */}
            {showNoteEdit && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowNoteEdit(false)}>
                    <div className="bg-background-dark border border-primary/20 rounded-xl p-6 w-[380px] max-w-[90vw]" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-3 mb-5">
                            <div className="size-10 rounded-full bg-amber-500/10 flex items-center justify-center flex-shrink-0">
                                <span className="material-symbols-outlined text-amber-400">star</span>
                            </div>
                            <div>
                                <h3 className="text-lg font-bold">Special Note</h3>
                                <p className="text-xs text-slate-500">Update note for <span className="text-primary font-semibold">{table.name}</span></p>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 gap-2 mb-4">
                            {specialNotes.map(s => {
                                const colors = noteColorMap[s.color];
                                const isActive = newNote === s.value || (!newNote && s.value === 'NONE');
                                return (
                                    <button
                                        key={s.value}
                                        type="button"
                                        onClick={() => setNewNote(s.value)}
                                        className={`py-3 px-4 rounded-lg text-sm font-bold transition-all cursor-pointer border flex items-center gap-3 ${
                                            isActive ? colors.active : colors.idle
                                        }`}
                                    >
                                        <span className="material-symbols-outlined text-lg">{s.icon}</span>
                                        {s.label}
                                    </button>
                                );
                            })}
                        </div>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setShowNoteEdit(false)}
                                className="flex-1 py-2.5 border border-primary/20 rounded-lg text-sm font-medium hover:bg-primary/5 cursor-pointer transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    setShowNoteEdit(false);
                                    try {
                                        await tableApi.updateTable(Number(id), {
                                            specialNote: newNote === 'NONE' ? '' : (newNote || ''),
                                        });
                                        await fetchData();
                                        showToast('Special note updated!', 'success');
                                    } catch (err) {
                                        showToast(err.response?.data?.message || 'Failed to update special note');
                                    }
                                }}
                                className="flex-1 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer bg-amber-500 text-white hover:bg-amber-600 shadow-lg shadow-amber-500/25"
                            >
                                <span className="material-symbols-outlined text-sm">check</span>
                                Update
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Internal cart-item note popup */}
            {noteProductIds.length > 0 && activeNoteItems.length > 0 && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setNoteProductIds([])}>
                    <div className="w-full max-w-md rounded-2xl border border-primary/20 bg-background-dark p-5 shadow-2xl" onClick={event => event.stopPropagation()}>
                        <div className="mb-4 flex items-start justify-between gap-3">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-400">Internal note</p>
                                <h3 className="mt-1 text-lg font-bold">
                                    {activeNoteItems.length === 1 ? activeNoteItems[0].name : `${activeNoteItems.length} selected items`}
                                </h3>
                                <p className="mt-1 text-xs text-slate-500">{activeNoteCategories.join(' · ') || 'General'}</p>
                            </div>
                            <button onClick={() => setNoteProductIds([])} className="flex size-8 cursor-pointer items-center justify-center rounded-lg bg-primary/5 text-slate-400 hover:bg-primary/10 hover:text-white">
                                <span className="material-symbols-outlined text-lg">close</span>
                            </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                            {activeNoteTemplates.map(note => (
                                <button
                                    key={note}
                                    type="button"
                                    onClick={() => toggleNoteTemplate(note)}
                                    className={`rounded-lg border px-3 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                                        customItemNote.split(',').map(value => value.trim()).includes(note)
                                            ? 'border-amber-500/50 bg-amber-500/15 text-amber-400'
                                            : 'border-primary/15 bg-primary/5 text-slate-300 hover:border-primary/35'
                                    }`}
                                >
                                    {note}
                                </button>
                            ))}
                        </div>

                        <p className="mb-2 mt-4 text-xs font-black uppercase tracking-wider text-red-400">Allergy</p>
                        <div className="flex flex-wrap gap-2">
                            {allergyOptions.map(allergy => {
                                const note = `Allergy: ${allergy}`;
                                const selected = customItemNote.split(',').map(value => value.trim()).includes(note);
                                return (
                                    <button key={allergy} type="button" onClick={() => toggleNoteTemplate(note)} className={`rounded-lg border px-2.5 py-2 text-xs font-bold cursor-pointer ${selected ? 'border-red-500/50 bg-red-500/20 text-red-300' : 'border-primary/15 bg-primary/5 text-slate-400'}`}>
                                        {allergy}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="my-4 flex items-center gap-3">
                            <span className="h-px flex-1 bg-primary/10" />
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Custom note</span>
                            <span className="h-px flex-1 bg-primary/10" />
                        </div>

                        <textarea
                            value={customItemNote}
                            onChange={event => setCustomItemNote(event.target.value)}
                            maxLength={120}
                            rows={3}
                            placeholder="Type an internal note for kitchen/staff..."
                            className="w-full resize-none rounded-xl border border-primary/20 bg-primary/5 px-3 py-2.5 text-sm outline-none placeholder:text-slate-600 focus:border-primary"
                        />
                        <div className="mt-4 flex gap-2">
                            <button type="button" onClick={() => saveItemNote('')} className="h-10 flex-1 rounded-lg border border-primary/15 text-xs font-bold text-slate-400 hover:bg-primary/5 cursor-pointer">
                                Clear note
                            </button>
                            <button type="button" onClick={() => saveItemNote(customItemNote)} className="h-10 flex-1 rounded-lg bg-amber-500 text-xs font-bold text-white hover:bg-amber-600 cursor-pointer">
                                Save note
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Toast Notification */}
            {toast && (
                <div role="status" aria-live="polite" className="pointer-events-none fixed bottom-6 left-1/2 z-[100] -translate-x-1/2 animate-slide-in">
                    <div className={`pointer-events-auto flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg border backdrop-blur-md ${
                        toast.type === 'success'
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                            : 'bg-red-500/15 border-red-500/30 text-red-400'
                    }`}>
                        <span className="material-symbols-outlined text-base">
                            {toast.type === 'success' ? 'check_circle' : 'error'}
                        </span>
                        <span className="text-sm font-medium">{toast.message}</span>
                        <button onClick={() => setToast(null)} aria-label="Dismiss notification" className="ml-1 grid size-8 place-items-center opacity-70 hover:opacity-100 cursor-pointer">
                            <span className="material-symbols-outlined text-xs">close</span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default TableView;
