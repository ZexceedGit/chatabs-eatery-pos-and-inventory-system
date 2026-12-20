
import { useCallback, useEffect, useMemo, useState } from "react";
import POSBar from "../../components/POSBar/POSBar";
import "../../pages-css/History.css";
import {
    Search,
    X,
    ReceiptText,
    ShoppingBag,
    SlidersHorizontal,
    CalendarDays,
    Clock3,
    Banknote,
    CreditCard,
    Wallet,
    Utensils,
    Bike,
    RotateCcw,
    RefreshCw,
    CircleAlert,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight
} from "lucide-react";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const PAGE_SIZE_OPTIONS = [10, 25, 50];

const currencyFormatter = new Intl.NumberFormat("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
});

const formatPrice = (amount) =>
    `₱${currencyFormatter.format(Number(amount) || 0)}`;

const getCustomerName = (order) => {
    const value =
        order.customerName ??
        order.customer_name ??
        order.customer;

    return typeof value === "string" && value.trim()
        ? value.trim()
        : "Walk-in Customer";
};

const getOrderDate = (value) => {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return new Intl.DateTimeFormat("en-PH", {
        month: "short",
        day: "2-digit",
        year: "numeric"
    }).format(date);
};

const getOrderTime = (value) => {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return new Intl.DateTimeFormat("en-PH", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true
    }).format(date);
};

const getLocalDateValue = (value) => {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
};

const getOrderTimestamp = (order) => {
    const timestamp = new Date(order.createdAt).getTime();

    return Number.isNaN(timestamp) ? 0 : timestamp;
};

const getSubtotal = (order) => {
    if (order.subtotal !== null && order.subtotal !== undefined) {
        return Number(order.subtotal) || 0;
    }

    return (order.items || []).reduce((total, item) => {
        const extrasTotal = (item.extras || []).reduce(
            (sum, extra) => sum + Number(extra.price || 0),
            0
        );

        return total + (
            Number(item.price || 0) * Number(item.quantity || 0) +
            extrasTotal * Number(item.quantity || 0)
        );
    }, 0);
};

const getTotal = (order) => {
    if (order.total !== null && order.total !== undefined) {
        return Number(order.total) || 0;
    }

    return getSubtotal(order) - Number(order.discount || 0);
};

const getItemTotal = (item) => {
    if (item.lineTotal !== null && item.lineTotal !== undefined) {
        return Number(item.lineTotal) || 0;
    }

    const quantity = Number(item.quantity) || 0;
    const price = Number(item.price) || 0;

    const extrasTotal = (item.extras || []).reduce(
        (total, extra) => total + Number(extra.price || 0),
        0
    );

    return (price + extrasTotal) * quantity;
};

const getPaymentIcon = (payment) => {
    if (payment === "Cash") return Banknote;
    if (payment === "GCash") return Wallet;

    return CreditCard;
};

const getStatusClass = (status) => {
    return status === "Refunded"
        ? "status-refunded"
        : "status-paid";
};

const getErrorMessage = async (response) => {
    const data = await response.json().catch(() => ({}));

    return data.message || "Failed to retrieve transaction history.";
};

const getPaginationTokens = (currentPage, totalPages) => {
    if (totalPages <= 7) {
        return Array.from(
            { length: totalPages },
            (_, index) => index + 1
        );
    }

    const pages = [1];

    if (currentPage > 3) {
        pages.push("left-ellipsis");
    }

    for (
        let page = Math.max(2, currentPage - 1);
        page <= Math.min(totalPages - 1, currentPage + 1);
        page++
    ) {
        pages.push(page);
    }

    if (currentPage < totalPages - 2) {
        pages.push("right-ellipsis");
    }

    pages.push(totalPages);

    return pages;
};

const filterOptions = [
    { label: "All Orders", value: "All" },
    { label: "Dine In", value: "Dine In", icon: Utensils },
    { label: "Takeout", value: "Takeout", icon: ShoppingBag },
    { label: "Delivery", value: "Delivery", icon: Bike }
];

const History = () => {
    const [historyOrders, setHistoryOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState("");

    const [searchTerm, setSearchTerm] = useState("");
    const [activeFilter, setActiveFilter] = useState("All");
    const [paymentFilter, setPaymentFilter] = useState("All");
    const [statusFilter, setStatusFilter] = useState("All");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [sortOrder, setSortOrder] = useState("newest");

    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    const [selectedOrder, setSelectedOrder] = useState(null);

    const loadHistory = useCallback(async () => {
        try {
            setLoadError("");

            const response = await fetch(
                `${API_BASE_URL}/api/order-history`,
                {
                    method: "GET",
                    credentials: "include"
                }
            );

            if (!response.ok) {
                throw new Error(await getErrorMessage(response));
            }

            const data = await response.json();

            const orders = Array.isArray(data.orders)
                ? data.orders
                : [];

            setHistoryOrders(orders);

            setSelectedOrder((current) => {
                if (!current) return null;

                return orders.find(
                    (order) => order.id === current.id
                ) || null;
            });
        } catch (error) {
            console.error("Failed to load transaction history:", error);

            setLoadError(
                error.message || "Unable to load transaction history."
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        loadHistory();
    }, [loadHistory]);

    useEffect(() => {
        setCurrentPage(1);
    }, [
        searchTerm,
        activeFilter,
        paymentFilter,
        statusFilter,
        startDate,
        endDate,
        sortOrder,
        pageSize
    ]);

    useEffect(() => {
        if (!selectedOrder) return;

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                setSelectedOrder(null);
            }
        };

        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [selectedOrder]);

    const filteredOrders = useMemo(() => {
        const search = searchTerm.toLowerCase().trim();

        return historyOrders
            .filter((order) => {
                const searchableContent = [
                    order.orderNumber,
                    getCustomerName(order),
                    order.source,
                    order.type,
                    order.payment,
                    order.status,
                    order.notes,
                    ...(order.items || []).flatMap((item) => [
                        item.name,
                        ...(item.extras || []).map((extra) => extra.name)
                    ])
                ]
                    .filter(Boolean)
                    .join(" ")
                    .toLowerCase();

                const orderDate = getLocalDateValue(order.createdAt);

                const matchesSearch =
                    searchableContent.includes(search);

                const matchesType =
                    activeFilter === "All" ||
                    order.type === activeFilter;

                const matchesPayment =
                    paymentFilter === "All" ||
                    order.payment === paymentFilter;

                const matchesStatus =
                    statusFilter === "All" ||
                    order.status === statusFilter;

                const matchesStartDate =
                    !startDate || orderDate >= startDate;

                const matchesEndDate =
                    !endDate || orderDate <= endDate;

                return (
                    matchesSearch &&
                    matchesType &&
                    matchesPayment &&
                    matchesStatus &&
                    matchesStartDate &&
                    matchesEndDate
                );
            })
            .sort((a, b) => {
                const difference =
                    getOrderTimestamp(b) - getOrderTimestamp(a);

                return sortOrder === "newest"
                    ? difference
                    : -difference;
            });
    }, [
        historyOrders,
        searchTerm,
        activeFilter,
        paymentFilter,
        statusFilter,
        startDate,
        endDate,
        sortOrder
    ]);

    const totalPages = Math.max(
        1,
        Math.ceil(filteredOrders.length / pageSize)
    );

    const safeCurrentPage = Math.min(currentPage, totalPages);

    const paginatedOrders = useMemo(() => {
        const startIndex = (safeCurrentPage - 1) * pageSize;

        return filteredOrders.slice(
            startIndex,
            startIndex + pageSize
        );
    }, [filteredOrders, safeCurrentPage, pageSize]);

    const paginationTokens = useMemo(
        () => getPaginationTokens(safeCurrentPage, totalPages),
        [safeCurrentPage, totalPages]
    );

    const firstVisibleOrder =
        filteredOrders.length === 0
            ? 0
            : (safeCurrentPage - 1) * pageSize + 1;

    const lastVisibleOrder = Math.min(
        safeCurrentPage * pageSize,
        filteredOrders.length
    );

    const handleRefresh = () => {
        setRefreshing(true);
        loadHistory();
    };

    const handlePageChange = (page) => {
        if (page < 1 || page > totalPages) return;

        setCurrentPage(page);
    };

    const resetFilters = () => {
        setSearchTerm("");
        setActiveFilter("All");
        setPaymentFilter("All");
        setStatusFilter("All");
        setStartDate("");
        setEndDate("");
        setSortOrder("newest");
        setCurrentPage(1);
    };

    const hasActiveFilters =
        searchTerm !== "" ||
        activeFilter !== "All" ||
        paymentFilter !== "All" ||
        statusFilter !== "All" ||
        startDate !== "" ||
        endDate !== "" ||
        sortOrder !== "newest";

    return (
        <div className="pos-history-layout">
            <POSBar />

            <main className="pos-history-page">
                <header className="pos-history-header">
                    <div>
                        <h1>History</h1>
                        <p>
                            Review previous orders and transaction details.
                        </p>
                    </div>
                </header>

                <section className="pos-history-content">
                    <div className="pos-history-toolbar">
                        <div className="pos-history-search">
                            <Search size={18} />

                            <input
                                type="text"
                                placeholder="Search order ID, customer, item, or table..."
                                value={searchTerm}
                                onChange={(event) =>
                                    setSearchTerm(event.target.value)
                                }
                            />

                            {searchTerm && (
                                <button
                                    type="button"
                                    className="pos-history-clear-search"
                                    onClick={() => setSearchTerm("")}
                                    aria-label="Clear search"
                                >
                                    <X size={15} />
                                </button>
                            )}
                        </div>

                        <div className="pos-history-filters">
                            <div className="pos-history-filter-options">
                                {filterOptions.map((filter) => {
                                    const FilterIcon = filter.icon;

                                    return (
                                        <button
                                            type="button"
                                            key={filter.value}
                                            className={`pos-history-filter-button ${
                                                activeFilter === filter.value
                                                    ? "active"
                                                    : ""
                                            }`}
                                            onClick={() =>
                                                setActiveFilter(filter.value)
                                            }
                                        >
                                            {FilterIcon && (
                                                <FilterIcon size={14} />
                                            )}

                                            {filter.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    <div className="pos-history-advanced-filters">
                        <div className="pos-history-filter-heading">
                            <div>
                                <SlidersHorizontal size={16} />
                                <span>Filter Transactions</span>
                            </div>

                            <button
                                type="button"
                                className="pos-history-reset-button"
                                onClick={resetFilters}
                                disabled={!hasActiveFilters}
                            >
                                <RotateCcw size={13} />
                                Reset filters
                            </button>
                        </div>

                        <div className="pos-history-filter-grid">
                            <label className="pos-history-field">
                                <span>Date From</span>

                                <div className="pos-history-date-input">
                                    <CalendarDays size={15} />

                                    <input
                                        type="date"
                                        value={startDate}
                                        max={endDate || undefined}
                                        onChange={(event) =>
                                            setStartDate(event.target.value)
                                        }
                                    />
                                </div>
                            </label>

                            <label className="pos-history-field">
                                <span>Date To</span>

                                <div className="pos-history-date-input">
                                    <CalendarDays size={15} />

                                    <input
                                        type="date"
                                        value={endDate}
                                        min={startDate || undefined}
                                        onChange={(event) =>
                                            setEndDate(event.target.value)
                                        }
                                    />
                                </div>
                            </label>

                            <label className="pos-history-field">
                                <span>Payment Method</span>

                                <select
                                    value={paymentFilter}
                                    onChange={(event) =>
                                        setPaymentFilter(event.target.value)
                                    }
                                >
                                    <option value="All">All Payments</option>
                                    <option value="Cash">Cash</option>
                                    <option value="GCash">GCash</option>
                                    <option value="Card">Card</option>
                                    <option value="Other">Other</option>
                                    <option value="Multiple">Multiple</option>
                                </select>
                            </label>

                            <label className="pos-history-field">
                                <span>Payment Status</span>

                                <select
                                    value={statusFilter}
                                    onChange={(event) =>
                                        setStatusFilter(event.target.value)
                                    }
                                >
                                    <option value="All">All Statuses</option>
                                    <option value="Paid">Paid</option>
                                    <option value="Refunded">Refunded</option>
                                </select>
                            </label>

                            <label className="pos-history-field">
                                <span>Sort By</span>

                                <select
                                    value={sortOrder}
                                    onChange={(event) =>
                                        setSortOrder(event.target.value)
                                    }
                                >
                                    <option value="newest">Newest First</option>
                                    <option value="oldest">Oldest First</option>
                                </select>
                            </label>
                        </div>
                    </div>

                    <div className="pos-history-table-heading">
                        <div>
                            <div className="pos-history-table-title">
                                <h2>Previous Orders</h2>

                                <span className="pos-history-result-count">
                                    {loading ? "—" : filteredOrders.length}
                                </span>
                            </div>

                            <p>
                                {loading
                                    ? "Retrieving transactions..."
                                    : `Showing ${filteredOrders.length} ${
                                        filteredOrders.length === 1
                                            ? "transaction"
                                            : "transactions"
                                    }`}
                            </p>
                        </div>

                        <button
                            type="button"
                            className="pos-history-reset-button"
                            onClick={handleRefresh}
                            disabled={refreshing}
                        >
                            <RefreshCw
                                size={14}
                                className={
                                    refreshing ? "pos-history-spinning" : ""
                                }
                            />
                            Refresh
                        </button>
                    </div>

                    <div className="pos-history-table-wrapper">
                        <table className="pos-history-table">
                            <thead>
                                <tr>
                                    <th>Order ID</th>
                                    <th>Table / Channel</th>
                                    <th>Items</th>
                                    <th>Total</th>
                                    <th>Date &amp; Time</th>
                                    <th>Payment</th>
                                    <th>Status</th>
                                </tr>
                            </thead>

                            <tbody>
                                {!loading &&
                                    !loadError &&
                                    paginatedOrders.map((order) => {
                                        const PaymentIcon = getPaymentIcon(
                                            order.payment
                                        );

                                        const firstItem = order.items?.[0];
                                        const remainingItems =
                                            (order.items?.length || 0) - 1;

                                        return (
                                            <tr
                                                key={order.id}
                                                className={
                                                    selectedOrder?.id === order.id
                                                        ? "selected"
                                                        : ""
                                                }
                                                onClick={() =>
                                                    setSelectedOrder(order)
                                                }
                                                onKeyDown={(event) => {
                                                    if (
                                                        event.key === "Enter" ||
                                                        event.key === " "
                                                    ) {
                                                        event.preventDefault();
                                                        setSelectedOrder(order);
                                                    }
                                                }}
                                                tabIndex={0}
                                                role="button"
                                                aria-label={`View order ${order.orderNumber} for ${getCustomerName(order)}`}
                                            >
                                                <td>
                                                    <div className="pos-history-datetime">
                                                        <span className="pos-history-order-id">
                                                            {order.orderNumber}
                                                        </span>

                                                        <small>
                                                            {getCustomerName(order)}
                                                        </small>
                                                    </div>
                                                </td>

                                                <td>
                                                    <div className="pos-history-source">
                                                        <span>{order.source}</span>
                                                        <small>{order.type}</small>
                                                    </div>
                                                </td>

                                                <td>
                                                    <div className="pos-history-item-preview">
                                                        <span>
                                                            {firstItem?.name ||
                                                                "No item details"}
                                                        </span>

                                                        <small>
                                                            {firstItem
                                                                ? `×${firstItem.quantity}${
                                                                    remainingItems > 0
                                                                        ? ` · +${remainingItems} more`
                                                                        : ""
                                                                }`
                                                                : ""}
                                                        </small>
                                                    </div>
                                                </td>

                                                <td>
                                                    <span className="pos-history-total">
                                                        {formatPrice(
                                                            getTotal(order)
                                                        )}
                                                    </span>
                                                </td>

                                                <td>
                                                    <div className="pos-history-datetime">
                                                        <span>
                                                            {getOrderDate(
                                                                order.createdAt
                                                            )}
                                                        </span>

                                                        <small>
                                                            {getOrderTime(
                                                                order.createdAt
                                                            )}
                                                        </small>
                                                    </div>
                                                </td>

                                                <td>
                                                    <div className="pos-history-payment">
                                                        <PaymentIcon size={15} />
                                                        <span>
                                                            {order.payment}
                                                        </span>
                                                    </div>
                                                </td>

                                                <td>
                                                    <span
                                                        className={`pos-history-status ${getStatusClass(
                                                            order.status
                                                        )}`}
                                                    >
                                                        {order.status}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                            </tbody>
                        </table>

                        {loading && (
                            <div className="pos-history-empty">
                                <div className="pos-history-empty-icon">
                                    <RefreshCw
                                        size={22}
                                        className="pos-history-spinning"
                                    />
                                </div>

                                <h3>Loading transaction history</h3>

                                <p>
                                    Retrieving previous orders from the database.
                                </p>
                            </div>
                        )}

                        {!loading && loadError && (
                            <div className="pos-history-empty">
                                <div className="pos-history-empty-icon">
                                    <CircleAlert size={22} />
                                </div>

                                <h3>Unable to load history</h3>
                                <p>{loadError}</p>

                                <button
                                    type="button"
                                    className="pos-history-empty-reset"
                                    onClick={handleRefresh}
                                >
                                    <RefreshCw size={14} />
                                    Try Again
                                </button>
                            </div>
                        )}

                        {!loading &&
                            !loadError &&
                            filteredOrders.length === 0 && (
                                <div className="pos-history-empty">
                                    <div className="pos-history-empty-icon">
                                        <Search size={22} />
                                    </div>

                                    <h3>
                                        {historyOrders.length === 0
                                            ? "No previous transactions"
                                            : "No transactions found"}
                                    </h3>

                                    <p>
                                        {historyOrders.length === 0
                                            ? "Completed and paid orders will appear here."
                                            : "No orders match your search or selected filters. Try adjusting your criteria."}
                                    </p>

                                    {hasActiveFilters && (
                                        <button
                                            type="button"
                                            className="pos-history-empty-reset"
                                            onClick={resetFilters}
                                        >
                                            <RotateCcw size={14} />
                                            Clear all filters
                                        </button>
                                    )}
                                </div>
                            )}
                    </div>

                    {!loading && !loadError && filteredOrders.length > 0 && (
                        <div className="pos-history-pagination">
                            <div className="pos-history-pagination-info">
                                <span>Showing</span>

                                <strong>
                                    {firstVisibleOrder}–{lastVisibleOrder}
                                </strong>

                                <span>of</span>

                                <strong>{filteredOrders.length}</strong>

                                <span>transactions</span>
                            </div>

                            <div className="pos-history-pagination-controls">
                                <label className="pos-history-page-size">
                                    <span>Rows per page</span>

                                    <select
                                        value={pageSize}
                                        onChange={(event) =>
                                            setPageSize(Number(event.target.value))
                                        }
                                    >
                                        {PAGE_SIZE_OPTIONS.map((size) => (
                                            <option key={size} value={size}>
                                                {size}
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                <div className="pos-history-page-buttons">
                                    <button
                                        type="button"
                                        className="pos-history-page-button"
                                        onClick={() => handlePageChange(1)}
                                        disabled={safeCurrentPage === 1}
                                        aria-label="First page"
                                    >
                                        <ChevronsLeft size={16} />
                                    </button>

                                    <button
                                        type="button"
                                        className="pos-history-page-button"
                                        onClick={() =>
                                            handlePageChange(safeCurrentPage - 1)
                                        }
                                        disabled={safeCurrentPage === 1}
                                        aria-label="Previous page"
                                    >
                                        <ChevronLeft size={16} />
                                    </button>

                                    {paginationTokens.map((token) =>
                                        typeof token === "number" ? (
                                            <button
                                                type="button"
                                                key={token}
                                                className={`pos-history-page-number ${
                                                    safeCurrentPage === token
                                                        ? "active"
                                                        : ""
                                                }`}
                                                onClick={() =>
                                                    handlePageChange(token)
                                                }
                                                aria-current={
                                                    safeCurrentPage === token
                                                        ? "page"
                                                        : undefined
                                                }
                                            >
                                                {token}
                                            </button>
                                        ) : (
                                            <span
                                                className="pos-history-page-ellipsis"
                                                key={token}
                                            >
                                                ...
                                            </span>
                                        )
                                    )}

                                    <button
                                        type="button"
                                        className="pos-history-page-button"
                                        onClick={() =>
                                            handlePageChange(safeCurrentPage + 1)
                                        }
                                        disabled={
                                            safeCurrentPage === totalPages
                                        }
                                        aria-label="Next page"
                                    >
                                        <ChevronRight size={16} />
                                    </button>

                                    <button
                                        type="button"
                                        className="pos-history-page-button"
                                        onClick={() =>
                                            handlePageChange(totalPages)
                                        }
                                        disabled={
                                            safeCurrentPage === totalPages
                                        }
                                        aria-label="Last page"
                                    >
                                        <ChevronsRight size={16} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </section>
            </main>

            {selectedOrder && (
                <>
                    <button
                        type="button"
                        className="pos-history-drawer-overlay"
                        onClick={() => setSelectedOrder(null)}
                        aria-label="Close order details"
                    />

                    <aside className="pos-history-drawer">
                        <div className="pos-history-drawer-header">
                            <div>
                                <h2>Order Details</h2>
                                <p>Complete transaction information</p>
                            </div>

                            <button
                                type="button"
                                className="pos-history-drawer-close"
                                onClick={() => setSelectedOrder(null)}
                                aria-label="Close details"
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <div className="pos-history-drawer-content">
                            <div className="pos-history-receipt">
                                <div className="pos-history-receipt-brand">
                                    <div className="pos-history-receipt-logo">
                                        <ReceiptText size={23} />
                                    </div>

                                    <h3>CHATABS</h3>
                                    <span>ORDER RECEIPT</span>
                                </div>

                                <div className="pos-history-receipt-order">
                                    <div>
                                        <span>Order ID</span>

                                        <strong>
                                            {selectedOrder.orderNumber}
                                        </strong>
                                    </div>

                                    <span
                                        className={`pos-history-status ${getStatusClass(
                                            selectedOrder.status
                                        )}`}
                                    >
                                        {selectedOrder.status}
                                    </span>
                                </div>

                                <div className="pos-history-receipt-meta">
                                    <div>
                                        <span>Customer</span>

                                        <strong>
                                            {getCustomerName(selectedOrder)}
                                        </strong>
                                    </div>

                                    <div>
                                        <span>
                                            <CalendarDays size={13} />
                                            Date
                                        </span>

                                        <strong>
                                            {getOrderDate(
                                                selectedOrder.createdAt
                                            )}
                                        </strong>
                                    </div>

                                    <div>
                                        <span>
                                            <Clock3 size={13} />
                                            Time
                                        </span>

                                        <strong>
                                            {getOrderTime(
                                                selectedOrder.createdAt
                                            )}
                                        </strong>
                                    </div>

                                    <div>
                                        <span>
                                            <Utensils size={13} />
                                            Order Type
                                        </span>

                                        <strong>{selectedOrder.type}</strong>
                                    </div>

                                    <div>
                                        <span>
                                            <ShoppingBag size={13} />
                                            Table / Channel
                                        </span>

                                        <strong>{selectedOrder.source}</strong>
                                    </div>
                                </div>

                                <div className="pos-history-receipt-divider" />

                                <div className="pos-history-receipt-items">
                                    <div className="pos-history-receipt-section-title">
                                        <span>ORDER ITEMS</span>
                                        <span>AMOUNT</span>
                                    </div>

                                    {(selectedOrder.items || []).map(
                                        (item, index) => (
                                            <div
                                                className="pos-history-receipt-item"
                                                key={
                                                    item.id ||
                                                    `${item.name}-${index}`
                                                }
                                            >
                                                <div className="pos-history-receipt-item-main">
                                                    <div>
                                                        <strong>{item.name}</strong>

                                                        <span>
                                                            {item.quantity} ×{" "}
                                                            {formatPrice(item.price)}
                                                        </span>
                                                    </div>

                                                    <strong>
                                                        {formatPrice(
                                                            getItemTotal(item)
                                                        )}
                                                    </strong>
                                                </div>

                                                {item.extras?.length > 0 && (
                                                    <div className="pos-history-receipt-extras">
                                                        {item.extras.map(
                                                            (extra, extraIndex) => (
                                                                <div
                                                                    key={
                                                                        extra.id ||
                                                                        `${extra.name}-${extraIndex}`
                                                                    }
                                                                >
                                                                    <span>
                                                                        • {extra.name}
                                                                    </span>

                                                                    <span>
                                                                        {Number(
                                                                            extra.price
                                                                        ) > 0
                                                                            ? `+ ${formatPrice(
                                                                                Number(extra.price) *
                                                                                Number(item.quantity)
                                                                            )}`
                                                                            : "No charge"}
                                                                    </span>
                                                                </div>
                                                            )
                                                        )}
                                                    </div>
                                                )}

                                                {item.notes && (
                                                    <div className="pos-history-receipt-extras">
                                                        <div>
                                                            <span>
                                                                Note: {item.notes}
                                                            </span>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )
                                    )}

                                    {(!selectedOrder.items ||
                                        selectedOrder.items.length === 0) && (
                                        <p>
                                            No order item details are available.
                                        </p>
                                    )}
                                </div>

                                <div className="pos-history-receipt-divider" />

                                <div className="pos-history-receipt-summary">
                                    <div>
                                        <span>Subtotal</span>

                                        <strong>
                                            {formatPrice(
                                                getSubtotal(selectedOrder)
                                            )}
                                        </strong>
                                    </div>

                                    {Number(selectedOrder.discount) > 0 && (
                                        <div>
                                            <span>Discount</span>

                                            <strong>
                                                -{formatPrice(
                                                    selectedOrder.discount
                                                )}
                                            </strong>
                                        </div>
                                    )}

                                    <div className="pos-history-receipt-grand-total">
                                        <span>Total</span>

                                        <strong>
                                            {formatPrice(
                                                getTotal(selectedOrder)
                                            )}
                                        </strong>
                                    </div>
                                </div>

                                <div className="pos-history-receipt-divider" />

                                <div className="pos-history-receipt-payment">
                                    <h4>PAYMENT DETAILS</h4>

                                    {(selectedOrder.payments || []).map(
                                        (payment, index) => (
                                            <div key={payment.id || index}>
                                                <span>{payment.method}</span>

                                                <strong>
                                                    {formatPrice(payment.amount)}
                                                </strong>
                                            </div>
                                        )
                                    )}

                                    {(!selectedOrder.payments ||
                                        selectedOrder.payments.length === 0) && (
                                        <div>
                                            <span>Payment Method</span>

                                            <strong>
                                                {selectedOrder.payment}
                                            </strong>
                                        </div>
                                    )}

                                    <div>
                                        <span>Payment Status</span>

                                        <span
                                            className={`pos-history-status ${getStatusClass(
                                                selectedOrder.status
                                            )}`}
                                        >
                                            {selectedOrder.status}
                                        </span>
                                    </div>
                                </div>

                                <div className="pos-history-receipt-footer">
                                    <span>
                                        Thank you for dining with us!
                                    </span>

                                    <small>
                                        CHATABS · POS TRANSACTION RECORD
                                    </small>
                                </div>
                            </div>
                        </div>
                    </aside>
                </>
            )}
        </div>
    );
};

export default History;
