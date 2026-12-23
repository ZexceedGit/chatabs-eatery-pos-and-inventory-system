import { useCallback, useEffect, useMemo, useState } from 'react';
import caughtUpImage from '../../assets/images/caughtup.png';
import '../../pages-css/Tables.css';
import POSBar from '../../components/POSBar/POSBar';
import {
    RefreshCw,
    Clock3,
    Check,
    CheckCircle2,
    X
} from 'lucide-react';

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const SERVED_ORDER_STORAGE_KEY = 'chatabs-to-serve-dismissed-orders';
const SERVED_ANIMATION_DURATION = 720;

const getStoredServedOrderIds = () => {
    try {
        const stored = JSON.parse(
            window.localStorage.getItem(SERVED_ORDER_STORAGE_KEY) || '[]'
        );

        return Array.isArray(stored) ? stored.map(String) : [];
    } catch {
        return [];
    }
};

const formatPrice = (price) => {
    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP'
    }).format(Number(price) || 0);
};

const formatQuantity = (quantity) => {
    const value = Number(quantity) || 0;

    return Number.isInteger(value)
        ? value
        : value.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
};

const formatDateTime = (value) => {
    if (!value) return 'Unavailable';

    const normalizedValue =
        typeof value === 'string' && !value.includes('T')
            ? value.replace(' ', 'T')
            : value;

    const date = new Date(normalizedValue);

    if (Number.isNaN(date.getTime())) {
        return 'Unavailable';
    }

    return new Intl.DateTimeFormat('en-PH', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
    }).format(date);
};

const getOrderStatus = (order) => {
    return String(
        order.status ||
        order.orderStatus ||
        order.order_status ||
        ''
    ).toLowerCase();
};

const isReadyOrder = (order) => {
    return getOrderStatus(order) === 'ready';
};

const getPaymentStatus = (order) => {
    return String(
        order.paymentStatus ||
        order.payment_status ||
        'unpaid'
    ).toLowerCase();
};

const isPaidOrder = (order) => {
    return getPaymentStatus(order) === 'paid';
};

const isEligibleForServing = (order) => {
    return isReadyOrder(order) && isPaidOrder(order);
};

const getPaymentLabel = (order) => {
    const status = getPaymentStatus(order);

    const labels = {
        paid: 'Paid',
        unpaid: 'Unpaid',
        partially_paid: 'Partially paid',
        refunded: 'Refunded'
    };

    return labels[status] || status.replaceAll('_', ' ');
};

const getCustomerName = (order) => {
    const value =
        order.customerName ||
        order.customer_name ||
        order.customer;

    return typeof value === 'string' && value.trim()
        ? value.trim()
        : 'Walk-in Customer';
};

const getOrderTimestamp = (order) => {
    return (
        order.readyAt ||
        order.ready_at ||
        order.createdAt ||
        order.created_at ||
        null
    );
};

const getOrderItems = (order) => {
    return Array.isArray(order.items) ? order.items : [];
};

const areAllItemsServed = (order) => {
    const items = getOrderItems(order);

    return (
        items.length > 0 &&
        items.every((item) => {
            const status = String(
                item.kitchenStatus ||
                item.kitchen_status ||
                ''
            ).toLowerCase();

            return status === 'served';
        })
    );
};

const getTableLabel = (table) => {
    const value =
        table.name ||
        table.tableName ||
        table.table_name ||
        table.number ||
        '';

    const match = String(value).match(/\d+/);

    if (match) {
        return `TABLE ${match[0].padStart(2, '0')}`;
    }

    if (value) {
        return String(value).toUpperCase();
    }

    return `TABLE ${String(table.id || '').padStart(2, '0')}`;
};

const getServiceLabel = (order) => {
    const type = String(
        order.type ||
        order.orderType ||
        order.order_type ||
        ''
    ).toLowerCase();

    return type === 'delivery' ? 'DELIVERY' : 'TAKEOUT';
};

const getOrderTotal = (order) => {
    return (
        order.total ??
        order.totalAmount ??
        order.total_amount ??
        0
    );
};

const getReadyOrders = (tables, offsiteOrders) => {
    const dineInOrders = tables.flatMap((table) => {
        const tableOrders = Array.isArray(table.orders)
            ? table.orders
            : [];

        return tableOrders
            .filter(isEligibleForServing)
            .map((order) => ({
                ...order,
                serviceType: 'dine_in',
                destination: getTableLabel(table)
            }));
    });

    const pickupOrders = offsiteOrders
        .filter(isEligibleForServing)
        .map((order) => ({
            ...order,
            serviceType: getServiceLabel(order).toLowerCase(),
            destination: getServiceLabel(order)
        }));

    return [...dineInOrders, ...pickupOrders].sort((a, b) => {
        const firstDate = new Date(getOrderTimestamp(a) || 0).getTime();
        const secondDate = new Date(getOrderTimestamp(b) || 0).getTime();

        return (
            (Number.isNaN(firstDate) ? 0 : firstDate) -
            (Number.isNaN(secondDate) ? 0 : secondDate)
        );
    });
};

const Tables = () => {
    const [tables, setTables] = useState([]);
    const [offsiteOrders, setOffsiteOrders] = useState([]);
    const [servedOrderIds, setServedOrderIds] = useState(
        () => getStoredServedOrderIds()
    );
    const [servingOrderIds, setServingOrderIds] = useState([]);
    const [servedAnimationIds, setServedAnimationIds] = useState([]);
    const [servedOrderSnapshots, setServedOrderSnapshots] = useState({});
    const [confirmingOrder, setConfirmingOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [actionError, setActionError] = useState('');

    const loadOrders = useCallback(async (silent = false) => {
        if (!silent) {
            setRefreshing(true);
        }

        try {
            const response = await fetch(`${API_BASE_URL}/api/tables`, {
                credentials: 'include'
            });

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || 'Unable to load ready orders.'
                );
            }

            setTables(
                Array.isArray(payload.tables) ? payload.tables : []
            );

            setOffsiteOrders(
                Array.isArray(payload.offsiteOrders)
                    ? payload.offsiteOrders
                    : []
            );

            setError('');
        } catch (err) {
            setError(err.message || 'Unable to connect to the orders service.');
        } finally {
            setLoading(false);

            if (!silent) {
                setRefreshing(false);
            }
        }
    }, []);

    useEffect(() => {
        loadOrders();

        const interval = setInterval(() => {
            loadOrders(true);
        }, 5000);

        return () => clearInterval(interval);
    }, [loadOrders]);

    useEffect(() => {
        if (!confirmingOrder) return;

        const handleKeyDown = (event) => {
            if (event.key === 'Escape' && servingOrderIds.length === 0) {
                setConfirmingOrder(null);
                setActionError('');
            }
        };

        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [confirmingOrder, servingOrderIds.length]);

    useEffect(() => {
        if (!confirmingOrder) return;

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [confirmingOrder]);

    const openServeConfirmation = (order) => {
        setActionError('');
        setConfirmingOrder(order);
    };

    const closeServeConfirmation = () => {
        if (servingOrderIds.length > 0) return;

        setConfirmingOrder(null);
        setActionError('');
    };

    const handleConfirmServed = useCallback(async () => {
        if (!confirmingOrder) return;

        const order = confirmingOrder;
        const orderId = String(order.id || '');

        if (!orderId || servingOrderIds.includes(orderId)) {
            return;
        }

        setActionError('');

        setServedOrderSnapshots((current) => ({
            ...current,
            [orderId]: order
        }));

        setServingOrderIds((current) => [
            ...current,
            orderId
        ]);

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/orders/${encodeURIComponent(orderId)}/kitchen-status`,
                {
                    method: 'PATCH',
                    credentials: 'include',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        action: 'served'
                    })
                }
            );

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || 'Unable to mark this order as served.'
                );
            }

            setConfirmingOrder(null);

            setServingOrderIds((current) =>
                current.filter((id) => id !== orderId)
            );

            setServedAnimationIds((current) => [
                ...current.filter((id) => id !== orderId),
                orderId
            ]);

            await new Promise((resolve) => {
                window.setTimeout(resolve, SERVED_ANIMATION_DURATION);
            });

            const nextServedIds = Array.from(
                new Set([
                    ...getStoredServedOrderIds(),
                    ...servedOrderIds,
                    orderId
                ])
            );

            try {
                window.localStorage.setItem(
                    SERVED_ORDER_STORAGE_KEY,
                    JSON.stringify(nextServedIds)
                );
            } catch {
            }

            setServedOrderIds(nextServedIds);
        } catch (err) {
            setActionError(
                err.message || 'Unable to mark this order as served.'
            );

            setServedAnimationIds((current) =>
                current.filter((id) => id !== orderId)
            );

            setServedOrderSnapshots((current) => {
                const updated = { ...current };
                delete updated[orderId];
                return updated;
            });
        } finally {
            setServingOrderIds((current) =>
                current.filter((id) => id !== orderId)
            );

            setServedAnimationIds((current) =>
                current.filter((id) => id !== orderId)
            );

            setServedOrderSnapshots((current) => {
                const updated = { ...current };
                delete updated[orderId];
                return updated;
            });
        }
    }, [
        confirmingOrder,
        servingOrderIds,
        servedOrderIds
    ]);

    const readyOrders = useMemo(() => {
        const hiddenIds = new Set([
            ...servedOrderIds,
            ...getStoredServedOrderIds()
        ]);

        const currentReadyOrders = getReadyOrders(
            tables,
            offsiteOrders
        );

        const combinedOrders = [...currentReadyOrders];

        Object.entries(servedOrderSnapshots).forEach(
            ([orderId, snapshot]) => {
                const alreadyIncluded = combinedOrders.some(
                    (order) => String(order.id) === String(orderId)
                );

                if (!alreadyIncluded) {
                    combinedOrders.push(snapshot);
                }
            }
        );

        return combinedOrders
            .filter((order) => {
                const orderId = String(order.id || '');
                const isAnimating = Boolean(
                    servedOrderSnapshots[orderId]
                );

                return (
                    isAnimating ||
                    (
                        !hiddenIds.has(orderId) &&
                        !areAllItemsServed(order)
                    )
                );
            })
            .sort((a, b) => {
                const firstDate = new Date(
                    getOrderTimestamp(a) || 0
                ).getTime();

                const secondDate = new Date(
                    getOrderTimestamp(b) || 0
                ).getTime();

                return (
                    (Number.isNaN(firstDate) ? 0 : firstDate) -
                    (Number.isNaN(secondDate) ? 0 : secondDate)
                );
            });
    }, [
        tables,
        offsiteOrders,
        servedOrderIds,
        servedOrderSnapshots
    ]);

    const isConfirming = confirmingOrder
        ? servingOrderIds.includes(String(confirmingOrder.id || ''))
        : false;

    return (
        <div className="pos-tables-layout">
            <style>{`
                @keyframes pos-serve-row-enter {
                    from {
                        opacity: 0;
                        transform: translateY(9px);
                    }

                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }

                @keyframes pos-serve-row-exit {
                    0% {
                        opacity: 1;
                        transform: translateX(0) scale(1);
                        filter: blur(0);
                    }

                    35% {
                        opacity: 1;
                        transform: translateX(0) scale(1);
                        filter: blur(0);
                        border-color: #cfe2d1;
                    }

                    100% {
                        opacity: 0;
                        transform: translateX(24px) scale(0.985);
                        filter: blur(1px);
                    }
                }

                @keyframes pos-serve-check-pop {
                    0% {
                        opacity: 0;
                        transform: scale(0.65);
                    }

                    65% {
                        opacity: 1;
                        transform: scale(1.15);
                    }

                    100% {
                        opacity: 1;
                        transform: scale(1);
                    }
                }

                @keyframes pos-serve-spinner {
                    to {
                        transform: rotate(360deg);
                    }
                }

                @keyframes pos-serve-modal-backdrop {
                    from {
                        opacity: 0;
                    }

                    to {
                        opacity: 1;
                    }
                }

                @keyframes pos-serve-modal-enter {
                    from {
                        opacity: 0;
                        transform: translateY(12px) scale(0.97);
                    }

                    to {
                        opacity: 1;
                        transform: translateY(0) scale(1);
                    }
                }

                .pos-tables-page .pos-serve-order {
                    animation: pos-serve-row-enter 320ms ease both;
                    transform-origin: center right;
                }

                .pos-tables-page .pos-serve-order.is-serving-complete {
                    pointer-events: none;
                    animation: pos-serve-row-exit 720ms cubic-bezier(0.22, 0.61, 0.36, 1) forwards;
                }

                .pos-tables-page .pos-serve-mark-button {
                    transition:
                        background 180ms ease,
                        border-color 180ms ease,
                        color 180ms ease,
                        transform 180ms ease,
                        box-shadow 180ms ease;
                }

                .pos-tables-page .pos-serve-mark-button:not(:disabled):active {
                    transform: scale(0.96);
                }

                .pos-tables-page .pos-serve-mark-button.is-complete {
                    border-color: #cfe2d1;
                    background: #f0f7f1;
                    color: #47754d;
                    cursor: default;
                }

                .pos-tables-page .pos-serve-mark-button.is-complete svg {
                    animation: pos-serve-check-pop 350ms ease both;
                }

                .pos-tables-page .pos-serve-button-spinner {
                    width: 13px;
                    height: 13px;
                    border: 2px solid currentColor;
                    border-right-color: transparent;
                    border-radius: 50%;
                    animation: pos-serve-spinner 650ms linear infinite;
                }

                .pos-serve-confirm-backdrop {
                    position: fixed;
                    inset: 0;
                    z-index: 1500;
                    padding: 20px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    background: rgba(25, 25, 25, 0.42);
                    backdrop-filter: blur(3px);
                    animation: pos-serve-modal-backdrop 180ms ease both;
                    box-sizing: border-box;
                }

                .pos-serve-confirm-dialog {
                    position: relative;
                    width: min(420px, 100%);
                    padding: 26px;
                    border: 1px solid #e9e6df;
                    border-radius: 13px;
                    background: #ffffff;
                    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.16);
                    animation: pos-serve-modal-enter 220ms ease both;
                    box-sizing: border-box;
                }

                .pos-serve-confirm-close {
                    position: absolute;
                    top: 15px;
                    right: 15px;
                    width: 31px;
                    height: 31px;
                    padding: 0;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border: 1px solid #eae9e4;
                    border-radius: 7px;
                    background: #ffffff;
                    color: #77766e;
                    cursor: pointer;
                }

                .pos-serve-confirm-icon {
                    width: 47px;
                    height: 47px;
                    margin-bottom: 17px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border: 1px solid #eee3c8;
                    border-radius: 11px;
                    background: #fbf7ec;
                    color: #9b7a2d;
                }

                .pos-serve-confirm-dialog h2 {
                    margin: 0;
                    padding-right: 20px;
                    color: #30302d;
                    font-size: 19px;
                    font-weight: 700;
                    letter-spacing: -0.4px;
                }

                .pos-serve-confirm-description {
                    margin: 9px 0 18px;
                    color: #85857e;
                    font-size: 12px;
                    line-height: 1.65;
                }

                .pos-serve-confirm-order {
                    padding: 12px 13px;
                    display: flex;
                    flex-direction: column;
                    gap: 5px;
                    border: 1px solid #eeeeea;
                    border-radius: 8px;
                    background: #fafaf8;
                }

                .pos-serve-confirm-order strong {
                    color: #393933;
                    font-size: 12px;
                    font-weight: 700;
                }

                .pos-serve-confirm-order span {
                    color: #88877f;
                    font-size: 10px;
                }

                .pos-serve-confirm-error {
                    margin: 12px 0 0;
                    color: #a84b42;
                    font-size: 11px;
                    line-height: 1.5;
                }

                .pos-serve-confirm-actions {
                    margin-top: 21px;
                    display: flex;
                    justify-content: flex-end;
                    gap: 9px;
                }

                .pos-serve-confirm-actions button {
                    min-height: 38px;
                    padding: 0 14px;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: 7px;
                    border-radius: 7px;
                    font-family: inherit;
                    font-size: 11px;
                    font-weight: 600;
                    cursor: pointer;
                    transition:
                        background 160ms ease,
                        border-color 160ms ease,
                        transform 160ms ease;
                }

                .pos-serve-confirm-actions button:active:not(:disabled) {
                    transform: scale(0.97);
                }

                .pos-serve-confirm-cancel {
                    border: 1px solid #e5e4df;
                    background: #ffffff;
                    color: #65655e;
                }

                .pos-serve-confirm-cancel:hover:not(:disabled) {
                    background: #f8f8f5;
                }

                .pos-serve-confirm-submit {
                    border: 1px solid #e2c76f;
                    background: #fff8e5;
                    color: #755a18;
                }

                .pos-serve-confirm-submit:hover:not(:disabled) {
                    border-color: #d8bd69;
                    background: #fff3d2;
                }

                .pos-serve-confirm-actions button:disabled,
                .pos-serve-confirm-close:disabled {
                    opacity: 0.55;
                    cursor: not-allowed;
                }

                @media (prefers-reduced-motion: reduce) {
                    .pos-tables-page .pos-serve-order,
                    .pos-tables-page .pos-serve-order.is-serving-complete,
                    .pos-tables-page .pos-serve-mark-button.is-complete svg,
                    .pos-serve-confirm-backdrop,
                    .pos-serve-confirm-dialog {
                        animation: none;
                    }

                    .pos-tables-page .pos-serve-mark-button,
                    .pos-serve-confirm-actions button {
                        transition: none;
                    }
                }
            `}</style>

            <POSBar />

            <main className="pos-tables-page">
                <header className="pos-serve-header">
                    <div className="pos-serve-heading">
                        <h1>To Serve</h1>
                    </div>

                    <div className="pos-serve-header-actions">
                        <div className="pos-serve-order-count">
                            <strong>{readyOrders.length}</strong>

                            <span>
                                {readyOrders.length === 1
                                    ? 'order waiting'
                                    : 'orders waiting'}
                            </span>
                        </div>

                        <button
                            type="button"
                            className="pos-serve-refresh"
                            onClick={() => loadOrders()}
                            disabled={refreshing}
                            aria-label="Refresh ready orders"
                        >
                            <RefreshCw
                                size={15}
                                className={refreshing ? 'is-spinning' : ''}
                            />

                            <span>Refresh</span>
                        </button>
                    </div>
                </header>

                {error && (
                    <div className="pos-serve-error" role="alert">
                        <span>{error}</span>

                        <button
                            type="button"
                            onClick={() => loadOrders()}
                            disabled={refreshing}
                        >
                            Try again
                        </button>
                    </div>
                )}

                {actionError && !confirmingOrder && (
                    <div className="pos-serve-error" role="alert">
                        <span>{actionError}</span>

                        <button
                            type="button"
                            onClick={() => setActionError('')}
                        >
                            Dismiss
                        </button>
                    </div>
                )}

                {loading ? (
                    <div className="pos-serve-loading">
                        Loading ready orders...
                    </div>
                ) : readyOrders.length > 0 ? (
                    <section className="pos-serve-queue">
                        <div className="pos-serve-list-header">
                            <span>DESTINATION</span>
                            <span>ORDER ITEMS</span>
                            <span>READY / PAYMENT</span>
                            <span>TOTAL</span>
                            <span>ACTION</span>
                        </div>

                        <div className="pos-serve-list">
                            {readyOrders.map((order, index) => {
                                const items = getOrderItems(order);
                                const timestamp = getOrderTimestamp(order);
                                const paymentStatus = getPaymentStatus(order);
                                const orderId = String(order.id || '');
                                const isServing = servingOrderIds.includes(orderId);
                                const isServedAnimation = servedAnimationIds.includes(orderId);

                                return (
                                    <article
                                        className={`pos-serve-order ${
                                            isServedAnimation
                                                ? 'is-serving-complete'
                                                : ''
                                        }`}
                                        key={
                                            order.id ||
                                            `${order.orderNumber}-${index}`
                                        }
                                        aria-busy={isServing}
                                    >
                                        <div className="pos-serve-destination">
                                            <span className="pos-serve-service-type">
                                                {order.serviceType === 'dine_in'
                                                    ? 'DINE-IN'
                                                    : 'OFF-SITE'}
                                            </span>

                                            <strong className="pos-serve-destination-name">
                                                {order.destination}
                                            </strong>

                                            <span className="pos-serve-order-number">
                                                {getCustomerName(order)}
                                            </span>
                                        </div>

                                        <div className="pos-serve-items">
                                            {items.length > 0 ? (
                                                <div className="pos-serve-items-list">
                                                    {items.map((item, itemIndex) => {
                                                        const itemName =
                                                            item.name ||
                                                            item.itemName ||
                                                            item.menuItemName ||
                                                            item.menu_item_name ||
                                                            item.menuItem?.name ||
                                                            'Menu item';

                                                        const quantity =
                                                            item.quantity ??
                                                            item.qty ??
                                                            1;

                                                        return (
                                                            <div
                                                                className="pos-serve-item"
                                                                key={
                                                                    item.id ||
                                                                    `${order.id}-${itemIndex}`
                                                                }
                                                            >
                                                                <span className="pos-serve-item-quantity">
                                                                    {formatQuantity(quantity)}×
                                                                </span>

                                                                <span className="pos-serve-item-name">
                                                                    {itemName}
                                                                </span>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            ) : (
                                                <span className="pos-serve-no-items">
                                                    No order items available.
                                                </span>
                                            )}

                                            {order.notes && (
                                                <div className="pos-serve-order-note">
                                                    <span>NOTE</span>
                                                    <p>{order.notes}</p>
                                                </div>
                                            )}
                                        </div>

                                        <div className="pos-serve-meta">
                                            <div className="pos-serve-ready-time">
                                                <span className="pos-serve-meta-label">
                                                    READY AT
                                                </span>

                                                <span className="pos-serve-time-value">
                                                    <Clock3 size={13} />
                                                    {formatDateTime(timestamp)}
                                                </span>
                                            </div>

                                            <span
                                                className={`pos-serve-payment ${paymentStatus}`}
                                            >
                                                {getPaymentLabel(order)}
                                            </span>
                                        </div>

                                        <div className="pos-serve-total">
                                            <span className="pos-serve-meta-label">
                                                ORDER TOTAL
                                            </span>

                                            <strong>
                                                {formatPrice(getOrderTotal(order))}
                                            </strong>
                                        </div>

                                        <div className="pos-serve-action">
                                            <button
                                                type="button"
                                                className={`pos-serve-mark-button ${
                                                    isServedAnimation
                                                        ? 'is-complete'
                                                        : ''
                                                }`}
                                                onClick={() => openServeConfirmation(order)}
                                                disabled={
                                                    isServing ||
                                                    isServedAnimation
                                                }
                                                aria-label={`Mark ${order.orderNumber || order.id} as served`}
                                            >
                                                {isServedAnimation ? (
                                                    <CheckCircle2 size={15} />
                                                ) : isServing ? (
                                                    <span className="pos-serve-button-spinner" />
                                                ) : (
                                                    <Check size={14} />
                                                )}

                                                <span>
                                                    {isServedAnimation
                                                        ? 'Served'
                                                        : isServing
                                                            ? 'Saving...'
                                                            : 'Served'}
                                                </span>
                                            </button>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    </section>
                ) : (
                    <section className="pos-serve-empty">
                        <img
                            src={caughtUpImage}
                            alt=""
                            aria-hidden="true"
                            className="pos-serve-empty-image"
                        />

                        <h2>All caught up</h2>

                        <p>
                            No orders waiting to be served. New orders will appear here.
                        </p>
                    </section>
                )}
            </main>

            {confirmingOrder && (
                <div
                    className="pos-serve-confirm-backdrop"
                    onClick={closeServeConfirmation}
                >
                    <section
                        className="pos-serve-confirm-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="pos-serve-confirm-title"
                        aria-describedby="pos-serve-confirm-description"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <button
                            type="button"
                            className="pos-serve-confirm-close"
                            onClick={closeServeConfirmation}
                            disabled={isConfirming}
                            aria-label="Close confirmation"
                        >
                            <X size={16} />
                        </button>

                        <div className="pos-serve-confirm-icon">
                            <CheckCircle2 size={23} />
                        </div>

                        <h2 id="pos-serve-confirm-title">
                            Confirm order served?
                        </h2>

                        <p
                            className="pos-serve-confirm-description"
                            id="pos-serve-confirm-description"
                        >
                            Make sure this order has been handed to the customer before confirming.
                        </p>

                        <div className="pos-serve-confirm-order">
                            <strong>
                                {confirmingOrder.destination}
                            </strong>

                            <span>
                                {getCustomerName(confirmingOrder)}
                            </span>

                            <span>
                                Order #{confirmingOrder.orderNumber || confirmingOrder.id}
                            </span>
                        </div>

                        {actionError && (
                            <p className="pos-serve-confirm-error" role="alert">
                                {actionError}
                            </p>
                        )}

                        <div className="pos-serve-confirm-actions">
                            <button
                                type="button"
                                className="pos-serve-confirm-cancel"
                                onClick={closeServeConfirmation}
                                disabled={isConfirming}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="pos-serve-confirm-submit"
                                onClick={handleConfirmServed}
                                disabled={isConfirming}
                            >
                                {isConfirming ? (
                                    <>
                                        <span className="pos-serve-button-spinner" />
                                        Confirming...
                                    </>
                                ) : (
                                    <>
                                        <Check size={15} />
                                        Confirm Served
                                    </>
                                )}
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
};

export default Tables;