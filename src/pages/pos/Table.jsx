
import { useCallback, useEffect, useState } from 'react';
import '../../pages-css/Tables.css';
import POSBar from '../../components/POSBar/POSBar';

import {
    RefreshCw,
    X,
    Users,
    Clock3,
    Wallet,
    CreditCard,
    Trash2,
    AlertCircle,
    Utensils,
    ShoppingBag,
    Bike,
    MapPin
} from 'lucide-react';

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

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

const formatTime = (value) => {
    if (!value) return '—';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return '—';

    return new Intl.DateTimeFormat('en-PH', {
        hour: 'numeric',
        minute: '2-digit'
    }).format(date);
};

const getTableNumber = (name) => {
    const match = String(name || '').match(/\d+/);

    return match ? match[0].padStart(2, '0') : name || '—';
};

const getGuestCount = (table) => {
    const value =
        table.guestCount ??
        table.guest_count ??
        table.peopleCount ??
        table.people_count ??
        table.customerCount ??
        table.customer_count ??
        table.numberOfGuests ??
        table.number_of_guests ??
        table.guests;

    if (Array.isArray(value)) return value.length;

    if (value === undefined || value === null || value === '') {
        return '—';
    }

    return Number.isFinite(Number(value))
        ? Number(value)
        : String(value);
};

const getTableOrders = (table) => {
    return Array.isArray(table.orders) ? table.orders : [];
};

const getTableTotal = (orders) => {
    return orders.reduce(
        (total, order) => total + (Number(order.total) || 0),
        0
    );
};

const getTableTime = (orders) => {
    const dates = orders
        .map((order) => new Date(order.createdAt))
        .filter((date) => !Number.isNaN(date.getTime()));

    if (!dates.length) return '—';

    return formatTime(
        Math.min(...dates.map((date) => date.getTime()))
    );
};

const getPaymentInfo = (orders) => {
    if (!orders.length) {
        return { label: '—', className: 'empty' };
    }

    const statuses = orders.map((order) => order.paymentStatus);

    if (statuses.includes('refunded')) {
        return { label: 'Refunded', className: 'refunded' };
    }

    if (statuses.includes('unpaid')) {
        return { label: 'Due', className: 'due' };
    }

    if (statuses.includes('partially_paid')) {
        return { label: 'Partial', className: 'partial' };
    }

    if (statuses.every((status) => status === 'paid')) {
        return { label: 'Paid', className: 'paid' };
    }

    return { label: 'Pending', className: 'due' };
};

const getTableIndicator = (table, orders) => {
    if (!orders.length) {
        return table.status === 'reserved'
            ? 'reserved'
            : 'available';
    }

    const allPaid = orders.every(
        (order) => order.paymentStatus === 'paid'
    );

    if (!allPaid) return 'attention';

    const allCompleted = orders.every(
        (order) => order.status === 'completed'
    );

    return allCompleted ? 'complete' : 'progress';
};

const getStatusLabel = (status) => {
    const labels = {
        new: 'New',
        preparing: 'Preparing',
        ready: 'Ready',
        completed: 'Completed',
        cancelled: 'Cancelled',
        paid: 'Paid',
        unpaid: 'Due',
        partially_paid: 'Partial',
        refunded: 'Refunded'
    };

    return labels[status] || status || 'Unknown';
};

const Tables = () => {
    const [tables, setTables] = useState([]);
    const [offsiteOrders, setOffsiteOrders] = useState([]);
    const [selectedTable, setSelectedTable] = useState(null);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [clearing, setClearing] = useState(false);
    const [confirmClear, setConfirmClear] = useState(false);
    const [clearError, setClearError] = useState('');

    const loadTables = useCallback(async () => {
        setLoading(true);
        setError('');

        try {
            const response = await fetch(`${API_BASE_URL}/api/tables`, {
                credentials: 'include'
            });

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || 'Unable to load tables.'
                );
            }

            setTables(
                Array.isArray(payload.tables)
                    ? payload.tables
                    : []
            );

            setOffsiteOrders(
                Array.isArray(payload.offsiteOrders)
                    ? payload.offsiteOrders
                    : []
            );
        } catch (err) {
            setError(
                err.message || 'Unable to connect to the tables service.'
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadTables();
    }, [loadTables]);

    useEffect(() => {
        const handleEscape = (event) => {
            if (event.key === 'Escape' && !clearing) {
                setSelectedTable(null);
                setConfirmClear(false);
                setClearError('');
            }
        };

        window.addEventListener('keydown', handleEscape);

        return () => {
            window.removeEventListener('keydown', handleEscape);
        };
    }, [clearing]);

    const openTable = (table) => {
        setSelectedTable(table);
        setConfirmClear(false);
        setClearError('');
    };

    const closeTable = () => {
        if (clearing) return;

        setSelectedTable(null);
        setConfirmClear(false);
        setClearError('');
    };

    const clearTable = async () => {
        if (!selectedTable) return;

        const orders = getTableOrders(selectedTable);

        const allPaid =
            orders.length > 0 &&
            orders.every((order) => order.paymentStatus === 'paid');

        if (!allPaid) {
            setClearError(
                'All orders must be paid before clearing this table.'
            );
            return;
        }

        setClearing(true);
        setClearError('');

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/tables/${encodeURIComponent(selectedTable.id)}/clear`,
                {
                    method: 'POST',
                    credentials: 'include'
                }
            );

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || 'Unable to clear this table.'
                );
            }

            setSelectedTable(null);
            setConfirmClear(false);

            await loadTables();
        } catch (err) {
            setClearError(
                err.message || 'Unable to clear this table.'
            );
        } finally {
            setClearing(false);
        }
    };

    return (
        <div className="pos-tables-layout">
            <POSBar />

            <main className="pos-tables-page">
                <header className="pos-tables-header">
                    <div>
                        <h1>Tables</h1>
                        <p>Monitor your restaurant tables and active orders.</p>
                    </div>

                    <button
                        type="button"
                        className="pos-tables-refresh"
                        onClick={loadTables}
                        disabled={loading}
                    >
                        <RefreshCw
                            size={15}
                            className={loading ? 'spinning' : ''}
                        />
                        Refresh
                    </button>
                </header>

                {error && (
                    <div className="pos-tables-error">
                        <span>{error}</span>

                        <button
                            type="button"
                            onClick={loadTables}
                            disabled={loading}
                        >
                            Retry
                        </button>
                    </div>
                )}

                {loading ? (
                    <div className="pos-tables-loading">
                        <RefreshCw size={18} className="spinning" />
                        Loading tables...
                    </div>
                ) : (
                    <div className="pos-tables-content">
                        {tables.length > 0 ? (
                            <section className="pos-tables-grid">
                                {tables.map((table) => {
                                    const orders = getTableOrders(table);
                                    const payment = getPaymentInfo(orders);
                                    const indicator = getTableIndicator(table, orders);

                                    return (
                                        <button
                                            type="button"
                                            className={`pos-table-card ${table.status || ''}`}
                                            key={table.id}
                                            onClick={() => openTable(table)}
                                            aria-label={`View ${table.name}`}
                                        >
                                            <span
                                                className={`pos-table-indicator ${indicator}`}
                                                title={
                                                    indicator === 'complete'
                                                        ? 'All orders completed'
                                                        : indicator === 'attention'
                                                            ? 'Payment needs attention'
                                                            : indicator === 'progress'
                                                                ? 'Orders in progress'
                                                                : indicator === 'reserved'
                                                                    ? 'Reserved'
                                                                    : 'Available'
                                                }
                                            />

                                            <div className="pos-table-card-heading">
                                                <span>TABLE</span>
                                                <strong>
                                                    {getTableNumber(table.name)}
                                                </strong>
                                            </div>

                                            <div className="pos-table-metrics">
                                                <div className="pos-table-metric">
                                                    <span>
                                                        <Users size={13} />
                                                        People
                                                    </span>

                                                    <strong>
                                                        {getGuestCount(table)}
                                                    </strong>
                                                </div>

                                                <div className="pos-table-metric">
                                                    <span>
                                                        <Clock3 size={13} />
                                                        Since
                                                    </span>

                                                    <strong>
                                                        {getTableTime(orders)}
                                                    </strong>
                                                </div>

                                                <div className="pos-table-metric">
                                                    <span>
                                                        <Wallet size={13} />
                                                        Total
                                                    </span>

                                                    <strong>
                                                        {formatPrice(
                                                            getTableTotal(orders)
                                                        )}
                                                    </strong>
                                                </div>

                                                <div className="pos-table-metric">
                                                    <span>
                                                        <CreditCard size={13} />
                                                        Payment
                                                    </span>

                                                    <strong
                                                        className={`pos-table-payment ${payment.className}`}
                                                    >
                                                        {payment.label}
                                                    </strong>
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </section>
                        ) : (
                            <div className="pos-tables-empty-state">
                                <Utensils size={30} />
                                <strong>No tables found</strong>
                                <span>
                                    Restaurant tables will appear here once configured.
                                </span>
                            </div>
                        )}

                        <section className="pos-offsite-section">
                            <div className="pos-offsite-header">
                                <div>
                                    <h2>Takeout & Delivery</h2>
                                    <p>
                                        Monitor orders placed for pickup and delivery.
                                    </p>
                                </div>

                                <span className="pos-offsite-count">
                                    {offsiteOrders.length}{' '}
                                    {offsiteOrders.length === 1
                                        ? 'active order'
                                        : 'active orders'}
                                </span>
                            </div>

                            {offsiteOrders.length > 0 ? (
                                <div className="pos-offsite-grid">
                                    {offsiteOrders.map((order) => {
                                        const orderType = String(
                                            order.type || order.orderType || ''
                                        ).toLowerCase();

                                        const isDelivery = orderType === 'delivery';

                                        const items = Array.isArray(order.items)
                                            ? order.items
                                            : [];

                                        const paymentStatus =
                                            order.paymentStatus ||
                                            order.payment_status;

                                        const orderStatus =
                                            order.status || '';

                                        const orderDetails = isDelivery
                                            ? order.deliveryAddress ||
                                              order.address ||
                                              order.notes ||
                                              'No delivery details provided'
                                            : order.notes || 'Pickup at counter';

                                        return (
                                            <article
                                                className="pos-offsite-card"
                                                key={order.id}
                                            >
                                                <div className="pos-offsite-card-header">
                                                    <div className="pos-offsite-customer">
                                                        <div className="pos-offsite-avatar">
                                                            {isDelivery ? (
                                                                <Bike size={19} />
                                                            ) : (
                                                                <ShoppingBag size={19} />
                                                            )}
                                                        </div>

                                                        <div>
                                                            <h3>
                                                                {isDelivery
                                                                    ? 'Delivery Order'
                                                                    : 'Takeout Order'}
                                                            </h3>

                                                            <p>
                                                                Order {order.orderNumber || order.id}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <span
                                                        className={`pos-order-state ${orderStatus}`}
                                                    >
                                                        {getStatusLabel(orderStatus)}
                                                    </span>
                                                </div>

                                                <div className="pos-offsite-details">
                                                    <div className="pos-offsite-detail">
                                                        {isDelivery ? (
                                                            <MapPin size={14} />
                                                        ) : (
                                                            <ShoppingBag size={14} />
                                                        )}

                                                        <span>{orderDetails}</span>
                                                    </div>

                                                    <div className="pos-offsite-detail">
                                                        <Clock3 size={14} />
                                                        <span>
                                                            {formatTime(order.createdAt)}
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="pos-offsite-items">
                                                    {items.length > 0 ? (
                                                        items.map((item, itemIndex) => (
                                                            <div
                                                                className="pos-offsite-item"
                                                                key={item.id || `${order.id}-${itemIndex}`}
                                                            >
                                                                <span>
                                                                    {formatQuantity(item.quantity)}
                                                                    {' × '}
                                                                    {item.name}
                                                                </span>

                                                                <strong>
                                                                    {formatPrice(
                                                                        item.lineTotal ??
                                                                        item.line_total ??
                                                                        0
                                                                    )}
                                                                </strong>
                                                            </div>
                                                        ))
                                                    ) : (
                                                        <span className="pos-table-no-items">
                                                            No order items.
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="pos-offsite-footer">
                                                    <span
                                                        className={`pos-payment-state ${paymentStatus || ''}`}
                                                    >
                                                        {getStatusLabel(paymentStatus)}
                                                    </span>

                                                    <strong>
                                                        {formatPrice(order.total)}
                                                    </strong>
                                                </div>
                                            </article>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="pos-offsite-empty">
                                    <Utensils size={25} />

                                    <strong>
                                        No active takeout or delivery orders
                                    </strong>

                                    <span>
                                        New pickup and delivery orders will appear here.
                                    </span>
                                </div>
                            )}
                        </section>
                    </div>
                )}
            </main>

            {selectedTable && (
                <div
                    className="pos-tables-modal-overlay"
                    onClick={closeTable}
                >
                    <section
                        className="pos-tables-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="pos-table-modal-title"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <header className="pos-tables-modal-header">
                            <div>
                                <span>TABLE DETAILS</span>
                                <h2 id="pos-table-modal-title">
                                    {selectedTable.name}
                                </h2>
                            </div>

                            <button
                                type="button"
                                className="pos-tables-modal-close"
                                onClick={closeTable}
                                aria-label="Close table details"
                            >
                                <X size={19} />
                            </button>
                        </header>

                        <div className="pos-tables-modal-content">
                            <div className="pos-tables-modal-section-heading">
                                <h3>Current Orders</h3>
                                <span>
                                    {getTableOrders(selectedTable).length}
                                </span>
                            </div>

                            {getTableOrders(selectedTable).length > 0 ? (
                                <div className="pos-tables-detail-orders">
                                    {getTableOrders(selectedTable).map(
                                        (order, index) => (
                                            <article
                                                className="pos-tables-detail-order"
                                                key={order.id}
                                            >
                                                <div className="pos-detail-order-header">
                                                    <div>
                                                        <strong>
                                                            Order {index + 1}
                                                        </strong>

                                                        <span>
                                                            {formatTime(order.createdAt)}
                                                        </span>
                                                    </div>

                                                    <span
                                                        className={`pos-detail-order-status ${order.status}`}
                                                    >
                                                        {getStatusLabel(order.status)}
                                                    </span>
                                                </div>

                                                <div className="pos-detail-items">
                                                    {(Array.isArray(order.items)
                                                        ? order.items
                                                        : []
                                                    ).map((item, itemIndex) => (
                                                        <div
                                                            className="pos-detail-item"
                                                            key={item.id || itemIndex}
                                                        >
                                                            <span>
                                                                {formatQuantity(item.quantity)}
                                                                × {item.name}
                                                            </span>

                                                            <strong>
                                                                {formatPrice(item.lineTotal)}
                                                            </strong>
                                                        </div>
                                                    ))}
                                                </div>

                                                {order.notes && (
                                                    <p className="pos-detail-notes">
                                                        {order.notes}
                                                    </p>
                                                )}

                                                <div className="pos-detail-order-footer">
                                                    <span
                                                        className={`pos-detail-payment ${order.paymentStatus}`}
                                                    >
                                                        {getStatusLabel(order.paymentStatus)}
                                                    </span>

                                                    <strong>
                                                        {formatPrice(order.total)}
                                                    </strong>
                                                </div>
                                            </article>
                                        )
                                    )}
                                </div>
                            ) : (
                                <div className="pos-tables-modal-empty">
                                    <Utensils size={24} />
                                    <span>
                                        No active orders for this table.
                                    </span>
                                </div>
                            )}
                        </div>

                        {clearError && (
                            <div className="pos-tables-clear-error">
                                <AlertCircle size={15} />
                                {clearError}
                            </div>
                        )}

                        {confirmClear ? (
                            <div className="pos-tables-clear-confirm">
                                <div>
                                    <strong>Clear this table?</strong>
                                    <span>
                                        This will release the table for the next guests.
                                    </span>
                                </div>

                                <div className="pos-tables-clear-actions">
                                    <button
                                        type="button"
                                        className="pos-tables-cancel"
                                        onClick={() => setConfirmClear(false)}
                                        disabled={clearing}
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="button"
                                        className="pos-tables-confirm"
                                        onClick={clearTable}
                                        disabled={clearing}
                                    >
                                        {clearing ? 'Clearing...' : 'Confirm Clear'}
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <footer className="pos-tables-modal-footer">
                                <button
                                    type="button"
                                    className="pos-tables-modal-dismiss"
                                    onClick={closeTable}
                                >
                                    Close
                                </button>

                                {getTableOrders(selectedTable).length > 0 && (
                                    <button
                                        type="button"
                                        className="pos-tables-clear-button"
                                        onClick={() => {
                                            setClearError('');
                                            setConfirmClear(true);
                                        }}
                                        disabled={
                                            !getTableOrders(selectedTable).every(
                                                (order) =>
                                                    order.paymentStatus === 'paid'
                                            )
                                        }
                                        title="All orders must be paid before clearing"
                                    >
                                        <Trash2 size={15} />
                                        Clear Table
                                    </button>
                                )}
                            </footer>
                        )}
                    </section>
                </div>
            )}
        </div>
    );
};

export default Tables;
