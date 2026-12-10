
import { useCallback, useEffect, useState } from 'react';
import '../../pages-css/Tables.css';
import POSBar from '../../components/POSBar/POSBar';

import {
    Table2,
    ShoppingBag,
    Bike,
    Clock3,
    MapPin,
    UtensilsCrossed,
    RefreshCw,
    ChevronDown,
    ChevronUp
} from 'lucide-react';

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const INITIAL_VISIBLE_ORDERS = 2;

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
    if (!value) return 'Time unavailable';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return 'Time unavailable';
    }

    return new Intl.DateTimeFormat('en-PH', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
    }).format(date);
};

const getStatusLabel = (status) => {
    const labels = {
        available: 'Available',
        occupied: 'Occupied',
        reserved: 'Reserved',
        new: 'New',
        preparing: 'Preparing',
        ready: 'Ready',
        unpaid: 'Unpaid',
        partially_paid: 'Partially paid',
        paid: 'Paid',
        refunded: 'Refunded'
    };

    return labels[status] || status;
};

const Tables = () => {
    const [tables, setTables] = useState([]);
    const [offsiteOrders, setOffsiteOrders] = useState([]);
    const [expandedTables, setExpandedTables] = useState({});

    const [summary, setSummary] = useState({
        totalTables: 0,
        availableTables: 0,
        occupiedTables: 0,
        reservedTables: 0,
        activeDineInOrders: 0,
        activeOffsiteOrders: 0
    });

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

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
                    payload.message || 'Unable to load restaurant tables.'
                );
            }

            const loadedTables = Array.isArray(payload.tables)
                ? payload.tables
                : [];

            setTables(loadedTables);
            setOffsiteOrders(
                Array.isArray(payload.offsiteOrders)
                    ? payload.offsiteOrders
                    : []
            );

            setSummary({
                totalTables: Number(payload.summary?.totalTables) || 0,
                availableTables: Number(payload.summary?.availableTables) || 0,
                occupiedTables: Number(payload.summary?.occupiedTables) || 0,
                reservedTables: Number(payload.summary?.reservedTables) || 0,
                activeDineInOrders:
                    Number(payload.summary?.activeDineInOrders) || 0,
                activeOffsiteOrders:
                    Number(payload.summary?.activeOffsiteOrders) || 0
            });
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

    const toggleTableOrders = (tableId) => {
        setExpandedTables((current) => ({
            ...current,
            [tableId]: !current[tableId]
        }));
    };

    return (
        <div className="pos-tables-layout">
            <POSBar />

            <main className="pos-tables-page">
                <header className="pos-tables-header">
                    <div>
                        <h1>Tables</h1>
                        <p>Monitor dine-in tables and off-premise orders.</p>
                    </div>

                    <div className="pos-tables-header-actions">
                        <div className="pos-tables-summary">
                            <span className="pos-tables-summary-dot"></span>
                            <span>{summary.totalTables} Total Tables</span>
                        </div>

                        <button
                            type="button"
                            className="pos-tables-refresh"
                            onClick={loadTables}
                            disabled={loading}
                            aria-label="Refresh tables and orders"
                        >
                            <RefreshCw
                                size={15}
                                className={loading ? 'spinning' : ''}
                            />
                            Refresh
                        </button>
                    </div>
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
                        Loading tables and active orders...
                    </div>
                ) : (
                    <div className="pos-tables-content">
                        <section className="pos-tables-section">
                            <div className="pos-tables-section-header">
                                <div>
                                    <h2>Dine-In Tables</h2>
                                    <p>Monitor table occupancy and active orders.</p>
                                </div>

                                <span className="pos-tables-section-count">
                                    {summary.totalTables} Tables
                                </span>
                            </div>

                            <div className="pos-tables-overview">
                                <div>
                                    <span className="pos-overview-dot available"></span>
                                    <span>Available</span>
                                    <strong>{summary.availableTables}</strong>
                                </div>

                                <div>
                                    <span className="pos-overview-dot occupied"></span>
                                    <span>Occupied</span>
                                    <strong>{summary.occupiedTables}</strong>
                                </div>

                                <div>
                                    <span className="pos-overview-dot reserved"></span>
                                    <span>Reserved</span>
                                    <strong>{summary.reservedTables}</strong>
                                </div>
                            </div>

                            {tables.length > 0 ? (
                                <div className="pos-tables-grid">
                                    {tables.map((table) => {
                                        const isExpanded =
                                            Boolean(expandedTables[table.id]);

                                        const visibleOrders = isExpanded
                                            ? table.orders
                                            : table.orders.slice(
                                                0,
                                                INITIAL_VISIBLE_ORDERS
                                            );

                                        const hasMoreOrders =
                                            table.orders.length >
                                            INITIAL_VISIBLE_ORDERS;

                                        return (
                                            <article
                                                className={`pos-table-card ${table.status}`}
                                                key={table.id}
                                            >
                                                <div className="pos-table-card-header">
                                                    <div className="pos-table-info">
                                                        <div className="pos-table-icon">
                                                            <Table2
                                                                size={23}
                                                                strokeWidth={1.7}
                                                            />
                                                        </div>

                                                        <div>
                                                            <h3>{table.name}</h3>
                                                            <p>{table.seats}</p>
                                                        </div>
                                                    </div>

                                                    <span
                                                        className={`pos-table-status ${table.status}`}
                                                    >
                                                        {getStatusLabel(table.status)}
                                                    </span>
                                                </div>

                                                <div className="pos-table-card-body">
                                                    {table.orders.length === 0 ? (
                                                        <div className="pos-table-empty">
                                                            <span>
                                                                {table.status === 'reserved'
                                                                    ? 'Reserved table'
                                                                    : 'No active orders'}
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <div className="pos-table-orders">
                                                            {visibleOrders.map((order) => (
                                                                <div
                                                                    className="pos-table-order"
                                                                    key={order.id}
                                                                >
                                                                    <div className="pos-table-order-header">
                                                                        <div>
                                                                            <h4>
                                                                                Order {order.orderNumber}
                                                                            </h4>

                                                                            <span className="pos-table-order-time">
                                                                                <Clock3 size={12} />
                                                                                {formatDateTime(order.createdAt)}
                                                                            </span>
                                                                        </div>

                                                                        <span
                                                                            className={`pos-order-state ${order.status}`}
                                                                        >
                                                                            {getStatusLabel(order.status)}
                                                                        </span>
                                                                    </div>

                                                                    <div className="pos-table-order-items">
                                                                        {order.items.map((item) => (
                                                                            <div
                                                                                className="pos-table-order-item"
                                                                                key={item.id}
                                                                            >
                                                                                <span>
                                                                                    {formatQuantity(item.quantity)} × {item.name}
                                                                                </span>

                                                                                <span>
                                                                                    {formatPrice(item.lineTotal)}
                                                                                </span>
                                                                            </div>
                                                                        ))}

                                                                        {order.items.length === 0 && (
                                                                            <span className="pos-table-no-items">
                                                                                No active order items.
                                                                            </span>
                                                                        )}
                                                                    </div>

                                                                    {order.notes && (
                                                                        <p className="pos-table-order-notes">
                                                                            {order.notes}
                                                                        </p>
                                                                    )}

                                                                    <div className="pos-table-order-footer">
                                                                        <span
                                                                            className={`pos-payment-state ${order.paymentStatus}`}
                                                                        >
                                                                            {getStatusLabel(order.paymentStatus)}
                                                                        </span>

                                                                        <strong>
                                                                            Total {formatPrice(order.total)}
                                                                        </strong>
                                                                    </div>
                                                                </div>
                                                            ))}

                                                            {hasMoreOrders && (
                                                                <button
                                                                    type="button"
                                                                    className="pos-table-see-all"
                                                                    onClick={() =>
                                                                        toggleTableOrders(table.id)
                                                                    }
                                                                    aria-expanded={isExpanded}
                                                                    style={{
                                                                        width: '100%',
                                                                        minHeight: '36px',
                                                                        marginTop: '2px',
                                                                        padding: '0 12px',
                                                                        border: '1px solid #e5e5e5',
                                                                        borderRadius: '7px',
                                                                        background: '#ffffff',
                                                                        color: '#666666',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        justifyContent: 'center',
                                                                        gap: '7px',
                                                                        fontFamily: 'inherit',
                                                                        fontSize: '11px',
                                                                        fontWeight: 600,
                                                                        cursor: 'pointer'
                                                                    }}
                                                                >
                                                                    {isExpanded ? (
                                                                        <>
                                                                            Show less
                                                                            <ChevronUp size={14} />
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            See all {table.orders.length} orders
                                                                            <ChevronDown size={14} />
                                                                        </>
                                                                    )}
                                                                </button>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </article>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="pos-tables-empty-state">
                                    <Table2 size={30} />
                                    <strong>No restaurant tables configured</strong>
                                    <span>
                                        Add your restaurant tables to the database to
                                        display them here.
                                    </span>
                                </div>
                            )}
                        </section>

                        <section className="pos-offsite-section">
                            <div className="pos-offsite-header">
                                <div>
                                    <h2>Takeout & Delivery</h2>
                                    <p>Active orders placed for pickup and delivery.</p>
                                </div>

                                <span className="pos-offsite-count">
                                    {offsiteOrders.length} Orders
                                </span>
                            </div>

                            {offsiteOrders.length > 0 ? (
                                <div className="pos-offsite-grid">
                                    {offsiteOrders.map((order) => {
                                        const isDelivery = order.type === 'delivery';

                                        return (
                                            <article
                                                className="pos-offsite-card"
                                                key={order.id}
                                            >
                                                <div className="pos-offsite-card-header">
                                                    <div className="pos-offsite-customer">
                                                        <div className="pos-offsite-avatar">
                                                            {isDelivery ? (
                                                                <Bike size={21} />
                                                            ) : (
                                                                <ShoppingBag size={21} />
                                                            )}
                                                        </div>

                                                        <div>
                                                            <h3>
                                                                {isDelivery
                                                                    ? 'Delivery Order'
                                                                    : 'Takeout Order'}
                                                            </h3>
                                                            <p>{order.orderNumber}</p>
                                                        </div>
                                                    </div>

                                                    <span
                                                        className={`pos-offsite-type ${
                                                            isDelivery ? 'delivery' : 'takeout'
                                                        }`}
                                                    >
                                                        {isDelivery ? (
                                                            <Bike size={13} />
                                                        ) : (
                                                            <ShoppingBag size={13} />
                                                        )}

                                                        {isDelivery ? 'Delivery' : 'Takeout'}
                                                    </span>
                                                </div>

                                                <div className="pos-offsite-details">
                                                    <div className="pos-offsite-detail">
                                                        {isDelivery ? (
                                                            <MapPin size={14} />
                                                        ) : (
                                                            <ShoppingBag size={14} />
                                                        )}

                                                        <span>
                                                            {order.notes ||
                                                                (isDelivery
                                                                    ? 'No delivery notes'
                                                                    : 'Pickup at counter')}
                                                        </span>
                                                    </div>

                                                    <div className="pos-offsite-detail">
                                                        <Clock3 size={14} />
                                                        <span>
                                                            {formatDateTime(order.createdAt)}
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="pos-offsite-divider"></div>

                                                <div className="pos-offsite-items">
                                                    {order.items.map((item) => (
                                                        <div
                                                            className="pos-offsite-item"
                                                            key={item.id}
                                                        >
                                                            <span>
                                                                {formatQuantity(item.quantity)} × {item.name}
                                                            </span>

                                                            <span>
                                                                {formatPrice(item.lineTotal)}
                                                            </span>
                                                        </div>
                                                    ))}

                                                    {order.items.length === 0 && (
                                                        <span className="pos-table-no-items">
                                                            No active order items.
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="pos-offsite-footer">
                                                    <span
                                                        className={`pos-payment-state ${order.paymentStatus}`}
                                                    >
                                                        {getStatusLabel(order.paymentStatus)}
                                                    </span>

                                                    <strong>
                                                        Total {formatPrice(order.total)}
                                                    </strong>
                                                </div>
                                            </article>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="pos-offsite-empty">
                                    <UtensilsCrossed size={25} />
                                    <span>No active takeout or delivery orders.</span>
                                </div>
                            )}
                        </section>
                    </div>
                )}
            </main>
        </div>
    );
};

export default Tables;
