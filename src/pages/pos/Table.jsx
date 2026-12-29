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
const SERVED_OVERLAY_DURATION = 650;
const SERVED_EXIT_DURATION = 720;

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
    const [activeOrderType, setActiveOrderType] = useState('all');
    const [servedOrderIds, setServedOrderIds] = useState(
        () => getStoredServedOrderIds()
    );
    const [servingOrderIds, setServingOrderIds] = useState([]);
    const [servedAnimationIds, setServedAnimationIds] = useState([]);
    const [servedExitIds, setServedExitIds] = useState([]);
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
                window.setTimeout(resolve, SERVED_OVERLAY_DURATION);
            });

            setServedExitIds((current) => [
                ...current.filter((id) => id !== orderId),
                orderId
            ]);

            await new Promise((resolve) => {
                window.setTimeout(resolve, SERVED_EXIT_DURATION);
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
        } finally {
            setServingOrderIds((current) =>
                current.filter((id) => id !== orderId)
            );

            setServedAnimationIds((current) =>
                current.filter((id) => id !== orderId)
            );

            setServedExitIds((current) =>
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

    const dineInOrders = readyOrders.filter(
        (order) => order.serviceType === 'dine_in'
    );

    const takeOutOrders = readyOrders.filter(
        (order) => order.serviceType !== 'dine_in'
    );

    const displayedOrders =
        activeOrderType === 'dine_in'
            ? dineInOrders
            : activeOrderType === 'take_out'
                ? takeOutOrders
                : readyOrders;

    const activeOrderTypeLabel =
        activeOrderType === 'dine_in'
            ? 'dine-in'
            : 'take-out';

    const isConfirming = confirmingOrder
        ? servingOrderIds.includes(String(confirmingOrder.id || ''))
        : false;

    return (
        <div className="pos-tables-layout">
            <POSBar />

            <main className="pos-tables-page">
                <header className="pos-serve-header">
                    <div className="pos-serve-heading">
                        <h1>To Serve</h1>
                    </div>

                    <div className="pos-serve-header-actions">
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

                <div className="pos-serve-filter-toolbar">
                    <div className="pos-serve-filter-copy">
                        <span className="pos-serve-filter-label">
                            ORDER TYPE
                        </span>

                        <span className="pos-serve-filter-description">
                            Filter ready orders by service type.
                        </span>
                    </div>

                    <div
                        className="pos-serve-tabs"
                        role="tablist"
                        aria-label="Filter ready orders"
                    >
                        <button
                            type="button"
                            id="pos-serve-all-tab"
                            className={`pos-serve-tab ${
                                activeOrderType === 'all' ? 'active' : ''
                            }`}
                            role="tab"
                            aria-selected={activeOrderType === 'all'}
                            aria-controls="pos-serve-order-panel"
                            onClick={() => setActiveOrderType('all')}
                        >
                            <span className="pos-serve-tab-label">All</span>
                            <span className="pos-serve-tab-count">
                                {readyOrders.length}
                            </span>
                        </button>

                        <button
                            type="button"
                            id="pos-serve-dine-in-tab"
                            className={`pos-serve-tab ${
                                activeOrderType === 'dine_in' ? 'active' : ''
                            }`}
                            role="tab"
                            aria-selected={activeOrderType === 'dine_in'}
                            aria-controls="pos-serve-order-panel"
                            onClick={() => setActiveOrderType('dine_in')}
                        >
                            <span className="pos-serve-tab-label">Dine In</span>
                            <span className="pos-serve-tab-count">
                                {dineInOrders.length}
                            </span>
                        </button>

                        <button
                            type="button"
                            id="pos-serve-takeout-tab"
                            className={`pos-serve-tab ${
                                activeOrderType === 'take_out' ? 'active' : ''
                            }`}
                            role="tab"
                            aria-selected={activeOrderType === 'take_out'}
                            aria-controls="pos-serve-order-panel"
                            onClick={() => setActiveOrderType('take_out')}
                        >
                            <span className="pos-serve-tab-label">Take Out</span>
                            <span className="pos-serve-tab-count">
                                {takeOutOrders.length}
                            </span>
                        </button>
                    </div>
                </div>

                <div
                    id="pos-serve-order-panel"
                    className="pos-serve-order-panel"
                    role="tabpanel"
                    aria-labelledby={
                        activeOrderType === 'all'
                            ? 'pos-serve-all-tab'
                            : activeOrderType === 'dine_in'
                                ? 'pos-serve-dine-in-tab'
                                : 'pos-serve-takeout-tab'
                    }
                    tabIndex={0}
                >
                    {loading ? (
                        <div className="pos-serve-loading">
                            Loading ready orders...
                        </div>
                    ) : displayedOrders.length > 0 ? (
                        <section className="pos-serve-queue">
                            <div className="pos-serve-list-header">
                                <span>DESTINATION</span>
                                <span>ORDER ITEMS</span>
                                <span>READY / PAYMENT</span>
                                <span>TOTAL</span>
                                <span>ACTION</span>
                            </div>

                            <div className="pos-serve-list">
                                {displayedOrders.map((order, index) => {
                                    const items = getOrderItems(order);
                                    const timestamp = getOrderTimestamp(order);
                                    const paymentStatus = getPaymentStatus(order);
                                    const orderId = String(order.id || '');
                                    const isServing = servingOrderIds.includes(orderId);
                                    const isServedAnimation = servedAnimationIds.includes(orderId);
                                    const isServedExiting = servedExitIds.includes(orderId);

                                    return (
                                        <article
                                            className={`pos-serve-order ${
                                                isServedAnimation
                                                    ? 'is-serving-complete'
                                                    : ''
                                            } ${
                                                isServedExiting
                                                    ? 'is-serving-exit'
                                                    : ''
                                            }`}
                                            key={
                                                order.id ||
                                                `${order.orderNumber}-${index}`
                                            }
                                            aria-busy={isServing || isServedAnimation}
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

                                            {isServedAnimation && (
                                                <div
                                                    className="pos-serve-completion-overlay"
                                                    role="status"
                                                    aria-live="polite"
                                                >
                                                    <div className="pos-serve-completion-icon">
                                                        <Check
                                                            size={25}
                                                            strokeWidth={2.5}
                                                        />
                                                    </div>

                                                    <strong>Order served</strong>
                                                    <span>Handed to customer</span>
                                                </div>
                                            )}
                                        </article>
                                    );
                                })}
                            </div>
                        </section>
                    ) : readyOrders.length > 0 ? (
                        <section className="pos-serve-empty pos-serve-filter-empty">
                            <h2>No {activeOrderTypeLabel} orders</h2>
                            <p>
                                No {activeOrderTypeLabel} orders are waiting to be served right now.
                            </p>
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
                </div>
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
                            <X size={18} />
                        </button>

                        <div className="pos-serve-confirm-icon">
                            <Check size={23} strokeWidth={2.5} />
                        </div>

                        <h2 id="pos-serve-confirm-title">
                            Mark this order as served?
                        </h2>

                        <p
                            className="pos-serve-confirm-description"
                            id="pos-serve-confirm-description"
                        >
                            Confirm that this order has been handed to the customer before marking it as served.
                        </p>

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