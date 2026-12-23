import { useCallback, useEffect, useMemo, useState } from "react";
import POSBar from "../../components/POSBar/POSBar";
import "../../pages-css/History.css";
import {
    Search,
    X,
    ShoppingBag,
    SlidersHorizontal,
    CalendarDays,
    Clock3,
    Banknote,
    Wallet,
    Utensils,
    RotateCcw,
    RefreshCw,
    CircleAlert,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    AlertTriangle,
    CheckCircle2,
    Printer
} from "lucide-react";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const PRINT_API_URL =
    import.meta.env.VITE_PRINT_API_URL ||
    "http://127.0.0.1:5001/print";

const PAGE_SIZE_OPTIONS = [5, 6];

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

const getOrderNumber = (order) => {
    return (
        order.orderNumber ??
        order.order_number ??
        order.id ??
        "Unknown Order"
    );
};

const getOrderType = (order) => {
    const value = String(
        order.type ??
        order.orderType ??
        order.order_type ??
        ""
    );

    const normalized = value.toLowerCase();

    if (normalized === "dine_in" || normalized === "dine in") {
        return "Dine In";
    }

    if (normalized === "takeout" || normalized === "take out") {
        return "Takeout";
    }

    return "Unknown";
};

const getOrderSource = (order) => {
    if (order.source) return order.source;

    const tableNumber =
        order.tableNumber ??
        order.table_number;

    if (tableNumber) {
        return tableNumber;
    }

    return getOrderType(order);
};

const getTransactionStatus = (order) => {
    const value = String(
        order.paymentStatus ??
        order.payment_status ??
        order.transactionStatus ??
        order.transaction_status ??
        order.status ??
        ""
    ).toLowerCase();

    if (value === "refunded") return "Refunded";

    if (
        value === "paid" ||
        value === "completed"
    ) {
        return "Paid";
    }

    return order.status || value || "Unknown";
};

const getStatusClass = (status) => {
    return status === "Refunded"
        ? "status-refunded"
        : "status-paid";
};

const isRefundEligible = (order) => {
    const status = getTransactionStatus(order);

    const orderStatus = String(
        order.orderStatus ??
        order.order_status ??
        ""
    ).toLowerCase();

    return (
        status === "Paid" &&
        orderStatus !== "cancelled"
    );
};

const getPaymentMethods = (order) => {
    const payments = Array.isArray(order.payments)
        ? order.payments
        : [];

    const methods = payments
        .map((payment) =>
            payment.method ??
            payment.paymentMethod ??
            payment.payment_method
        )
        .filter(Boolean);

    if (methods.length === 0) {
        const paymentMethod =
            order.payment ??
            order.paymentMethod ??
            order.payment_method;

        if (paymentMethod) {
            methods.push(paymentMethod);
        }
    }

    return [
        ...new Set(
            methods.map((method) => {
                const normalized = String(method).toLowerCase();

                if (normalized === "cash") return "Cash";
                if (normalized === "gcash") return "GCash";

                return String(method);
            })
        )
    ];
};

const getPaymentLabel = (order) => {
    const methods = getPaymentMethods(order);

    if (methods.length === 0) return "Not available";

    return methods.join(" + ");
};

const getPaymentIcon = (payment) => {
    return payment === "GCash" ? Wallet : Banknote;
};

const getOrderDate = (value) => {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return new Intl.DateTimeFormat("en-PH", {
        month: "short",
        day: "2-digit",
        year: "numeric"
    }).format(date);
};

const getOrderTime = (value) => {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return new Intl.DateTimeFormat("en-PH", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true
    }).format(date);
};

const getLocalDateValue = (value) => {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
};

const getOrderTimestamp = (order) => {
    const timestamp = new Date(
        order.createdAt ??
        order.created_at ??
        0
    ).getTime();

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

const getPaymentAmount = (payment) => {
    return Number(
        payment.amount ??
        payment.paymentAmount ??
        payment.payment_amount ??
        0
    ) || 0;
};

const getPaymentAmountReceived = (payment) => {
    const received =
        payment.amountTendered ??
        payment.amount_tendered ??
        payment.amountReceived ??
        payment.amount_received;

    if (received !== null && received !== undefined) {
        return Number(received) || 0;
    }

    return getPaymentAmount(payment);
};

const getPaymentChange = (payment) => {
    const savedChange =
        payment.changeAmount ??
        payment.change_amount ??
        payment.change;

    if (savedChange !== null && savedChange !== undefined) {
        return Number(savedChange) || 0;
    }

    return Math.max(
        0,
        getPaymentAmountReceived(payment) - getPaymentAmount(payment)
    );
};

const buildHistoryPrintPayload = (order) => {
    const items = Array.isArray(order.items)
        ? order.items
        : [];

    const paymentRecords = Array.isArray(order.payments)
        ? order.payments
        : [];

    const subtotal = getSubtotal(order);
    const discount = Number(order.discount || 0);
    const total = getTotal(order);
    const paymentStatus = getTransactionStatus(order);

    const savedAmountPaid =
        order.amountPaid ??
        order.amount_paid ??
        order.paidAmount ??
        order.paid_amount;

    const recordedAmountPaid = paymentRecords.reduce(
        (sum, payment) => sum + getPaymentAmount(payment),
        0
    );

    const amountPaid =
        savedAmountPaid !== null && savedAmountPaid !== undefined
            ? Number(savedAmountPaid) || 0
            : paymentRecords.length > 0
                ? recordedAmountPaid
                : ["Paid", "Refunded"].includes(paymentStatus)
                    ? total
                    : 0;

    const recordedChange = paymentRecords.reduce(
        (sum, payment) => sum + getPaymentChange(payment),
        0
    );

    const savedChange =
        order.change ??
        order.changeAmount ??
        order.change_amount;

    const change =
        savedChange !== null && savedChange !== undefined
            ? Number(savedChange) || 0
            : recordedChange;

    const paymentMethods = getPaymentMethods(order);

    const paymentMethod = paymentMethods.length > 1
        ? "Split Payment"
        : paymentMethods[0] || "Not available";

    const payments = paymentRecords.length > 0
        ? paymentRecords.map((payment, index) => ({
            label:
                payment.label ||
                `Payment ${index + 1}`,
            method:
                payment.method ??
                payment.paymentMethod ??
                payment.payment_method ??
                "Payment",
            amount: getPaymentAmount(payment),
            amountReceived: getPaymentAmountReceived(payment),
            reference:
                payment.reference ??
                payment.referenceNumber ??
                payment.reference_number ??
                ""
        }))
        : [
            {
                label: "Payment",
                method: paymentMethod,
                amount: amountPaid,
                amountReceived:
                    paymentMethod === "Cash"
                        ? amountPaid + change
                        : amountPaid,
                reference:
                    order.reference ??
                    order.referenceNumber ??
                    order.reference_number ??
                    ""
            }
        ];

    const orderType = getOrderType(order);

    const rawTable =
        order.table ??
        order.tableName ??
        order.table_name ??
        order.tableNumber ??
        order.table_number;

    const table = typeof rawTable === "object" && rawTable !== null
        ? (
            rawTable.name ??
            rawTable.tableNumber ??
            rawTable.table_number ??
            rawTable.number ??
            ""
        )
        : rawTable || (
            orderType === "Dine In" &&
            getOrderSource(order) !== "Dine In"
                ? getOrderSource(order)
                : ""
        );

    const orderDate =
        order.date ||
        getOrderDate(order.createdAt ?? order.created_at);

    const orderTime =
        order.time ||
        getOrderTime(order.createdAt ?? order.created_at);

    return {
        orderNumber: String(getOrderNumber(order)),
        orderType:
            orderType === "Dine In"
                ? "DINE IN"
                : orderType === "Takeout"
                    ? "TAKE OUT"
                    : "UNKNOWN",
        table: String(table || ""),
        date: orderDate || "",
        time: orderTime || "",
        cashier:
            order.cashierName ??
            order.cashier_name ??
            order.cashier ??
            "Cashier",
        items: items.map((item) => ({
            name: item.servingSize
                ? `${item.name} (${item.servingSize})`
                : item.name || item.itemName || item.item_name || "Unnamed item",
            quantity: Number(item.quantity ?? item.qty ?? 1),
            price: Number(item.price ?? item.unitPrice ?? item.unit_price ?? 0),
            extras: (item.extras || []).map((extra) => ({
                name: extra.name || extra.extraName || "Extra",
                price: Number(extra.price || 0)
            })),
            notes: item.notes || item.note || ""
        })),
        subtotal,
        discount,
        total,
        amountPaid,
        change,
        paymentMethod,
        paymentStatus,
        payments
    };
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
    { label: "Takeout", value: "Takeout", icon: ShoppingBag }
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
    const [pageSize, setPageSize] = useState(6);

    const [selectedOrder, setSelectedOrder] = useState(null);
    const [isPrintingReceipt, setIsPrintingReceipt] = useState(false);

    const [refundDialogOpen, setRefundDialogOpen] = useState(false);
    const [refundReason, setRefundReason] = useState("");
    const [refundSubmitting, setRefundSubmitting] = useState(false);
    const [refundError, setRefundError] = useState("");
    const [refundNotice, setRefundNotice] = useState("");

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

            if (data.success === false) {
                throw new Error(
                    data.message || "Failed to retrieve transaction history."
                );
            }

            const orders = Array.isArray(data.orders)
                ? data.orders
                : [];

            setHistoryOrders(orders);

            setSelectedOrder((current) => {
                if (!current) return null;

                return orders.find(
                    (order) => String(order.id) === String(current.id)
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
            if (event.key !== "Escape") return;

            if (refundDialogOpen) {
                if (!refundSubmitting) {
                    setRefundDialogOpen(false);
                }

                return;
            }

            setSelectedOrder(null);
        };

        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [
        selectedOrder,
        refundDialogOpen,
        refundSubmitting
    ]);

    const filteredOrders = useMemo(() => {
        const search = searchTerm.toLowerCase().trim();

        return historyOrders
            .filter((order) => {
                const searchableContent = [
                    getOrderNumber(order),
                    getCustomerName(order),
                    getOrderSource(order),
                    getOrderType(order),
                    getPaymentLabel(order),
                    getTransactionStatus(order),
                    order.notes,
                    ...(order.items || []).flatMap((item) => [
                        item.name,
                        ...(item.extras || []).map((extra) => extra.name)
                    ])
                ]
                    .filter(Boolean)
                    .join(" ")
                    .toLowerCase();

                const orderDate = getLocalDateValue(
                    order.createdAt ?? order.created_at
                );

                const matchesSearch =
                    searchableContent.includes(search);

                const matchesType =
                    activeFilter === "All" ||
                    getOrderType(order) === activeFilter;

                const matchesPayment =
                    paymentFilter === "All" ||
                    getPaymentMethods(order).includes(paymentFilter);

                const matchesStatus =
                    statusFilter === "All" ||
                    getTransactionStatus(order) === statusFilter;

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

    const handlePrintReceipt = async () => {
        if (!selectedOrder || isPrintingReceipt) return;

        setIsPrintingReceipt(true);

        try {
            const response = await fetch(PRINT_API_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(
                    buildHistoryPrintPayload(selectedOrder)
                )
            });

            const result = await response.json().catch(() => ({}));

            if (!response.ok || !result.ok) {
                throw new Error(
                    result.error || "Unable to print the receipt."
                );
            }

            window.alert("Receipt sent to the printer successfully.");
        } catch (error) {
            console.error("Failed to print receipt:", error);

            window.alert(
                error.message ||
                "Unable to connect to the Chatabs printer service."
            );
        } finally {
            setIsPrintingReceipt(false);
        }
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

    const openOrderDetails = (order) => {
        setSelectedOrder(order);
        setRefundNotice("");
        setRefundError("");
    };

    const openRefundDialog = () => {
        if (!selectedOrder || !isRefundEligible(selectedOrder)) {
            return;
        }

        setRefundReason("");
        setRefundError("");
        setRefundDialogOpen(true);
    };

    const closeRefundDialog = () => {
        if (refundSubmitting) return;

        setRefundDialogOpen(false);
        setRefundReason("");
        setRefundError("");
    };

    const handleRefundSubmit = async (event) => {
        event.preventDefault();

        if (
            !selectedOrder ||
            refundSubmitting ||
            !isRefundEligible(selectedOrder)
        ) {
            return;
        }

        setRefundSubmitting(true);
        setRefundError("");

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/refunds/${encodeURIComponent(selectedOrder.id)}`,
                {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        reason: refundReason.trim() || null
                    })
                }
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok || data.success === false) {
                throw new Error(
                    data.message || "Unable to process the refund."
                );
            }

            const refundedOrderId = String(selectedOrder.id);

            setHistoryOrders((currentOrders) =>
                currentOrders.map((order) =>
                    String(order.id) === refundedOrderId
                        ? {
                            ...order,
                            paymentStatus: "refunded",
                            payment_status: "refunded",
                            status: "Refunded"
                        }
                        : order
                )
            );

            setSelectedOrder((currentOrder) => {
                if (
                    !currentOrder ||
                    String(currentOrder.id) !== refundedOrderId
                ) {
                    return currentOrder;
                }

                return {
                    ...currentOrder,
                    paymentStatus: "refunded",
                    payment_status: "refunded",
                    status: "Refunded"
                };
            });

            setRefundDialogOpen(false);
            setRefundReason("");

            setRefundNotice(
                data.message || "The transaction was refunded successfully."
            );

            await loadHistory();
        } catch (error) {
            console.error("Failed to refund transaction:", error);

            setRefundError(
                error.message || "Unable to process the refund."
            );
        } finally {
            setRefundSubmitting(false);
        }
    };

    const hasActiveFilters =
        searchTerm !== "" ||
        activeFilter !== "All" ||
        paymentFilter !== "All" ||
        statusFilter !== "All" ||
        startDate !== "" ||
        endDate !== "" ||
        sortOrder !== "newest";

    const selectedTransactionStatus = selectedOrder
        ? getTransactionStatus(selectedOrder)
        : "";

    const selectedOrderCanBeRefunded =
        selectedOrder && isRefundEligible(selectedOrder);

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
                                </select>
                            </label>

                            <label className="pos-history-field">
                                <span>Transaction Status</span>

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
                                    <th>Transaction Status</th>
                                </tr>
                            </thead>

                            <tbody>
                                {!loading &&
                                    !loadError &&
                                    paginatedOrders.map((order) => {
                                        const paymentMethods =
                                            getPaymentMethods(order);

                                        const PaymentIcon = getPaymentIcon(
                                            paymentMethods[0]
                                        );

                                        const firstItem = order.items?.[0];
                                        const remainingItems =
                                            (order.items?.length || 0) - 1;

                                        const transactionStatus =
                                            getTransactionStatus(order);

                                        const orderDate =
                                            order.createdAt ??
                                            order.created_at;

                                        return (
                                            <tr
                                                key={order.id}
                                                className={
                                                    String(selectedOrder?.id) === String(order.id)
                                                        ? "selected"
                                                        : ""
                                                }
                                                onClick={() =>
                                                    openOrderDetails(order)
                                                }
                                                onKeyDown={(event) => {
                                                    if (
                                                        event.key === "Enter" ||
                                                        event.key === " "
                                                    ) {
                                                        event.preventDefault();
                                                        openOrderDetails(order);
                                                    }
                                                }}
                                                tabIndex={0}
                                                role="button"
                                                aria-label={`View order ${getOrderNumber(order)} for ${getCustomerName(order)}`}
                                            >
                                                <td>
                                                    <div className="pos-history-datetime">
                                                        <span className="pos-history-order-id">
                                                            {getOrderNumber(order)}
                                                        </span>

                                                        <small>
                                                            {getCustomerName(order)}
                                                        </small>
                                                    </div>
                                                </td>

                                                <td>
                                                    <div className="pos-history-source">
                                                        <span>
                                                            {getOrderSource(order)}
                                                        </span>
                                                        <small>
                                                            {getOrderType(order)}
                                                        </small>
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
                                                            {getOrderDate(orderDate)}
                                                        </span>

                                                        <small>
                                                            {getOrderTime(orderDate)}
                                                        </small>
                                                    </div>
                                                </td>

                                                <td>
                                                    <div className="pos-history-payment">
                                                        <PaymentIcon size={15} />
                                                        <span>
                                                            {getPaymentLabel(order)}
                                                        </span>
                                                    </div>
                                                </td>

                                                <td>
                                                    <span
                                                        className={`pos-history-status ${getStatusClass(
                                                            transactionStatus
                                                        )}`}
                                                    >
                                                        {transactionStatus}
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
                                    <span>Orders per page</span>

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
                                <div className="pos-history-receipt-order">
                                    <div>
                                        <span>Order ID</span>

                                        <strong>
                                            {getOrderNumber(selectedOrder)}
                                        </strong>
                                    </div>

                                    <span
                                        className={`pos-history-status ${getStatusClass(
                                            selectedTransactionStatus
                                        )}`}
                                    >
                                        {selectedTransactionStatus}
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
                                                selectedOrder.createdAt ??
                                                selectedOrder.created_at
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
                                                selectedOrder.createdAt ??
                                                selectedOrder.created_at
                                            )}
                                        </strong>
                                    </div>

                                    <div>
                                        <span>
                                            <Utensils size={13} />
                                            Order Type
                                        </span>

                                        <strong>
                                            {getOrderType(selectedOrder)}
                                        </strong>
                                    </div>

                                    <div>
                                        <span>
                                            <ShoppingBag size={13} />
                                            Table / Channel
                                        </span>

                                        <strong>
                                            {getOrderSource(selectedOrder)}
                                        </strong>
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

                                    {(selectedOrder.payments || []).length > 0 ? (
                                        selectedOrder.payments.map(
                                            (payment, index) => (
                                                <div key={payment.id || index}>
                                                    <span>
                                                        {payment.method ||
                                                            payment.paymentMethod ||
                                                            payment.payment_method ||
                                                            "Payment"}
                                                    </span>

                                                    <strong>
                                                        {formatPrice(payment.amount)}
                                                    </strong>
                                                </div>
                                            )
                                        )
                                    ) : (
                                        <div>
                                            <span>Payment Method</span>

                                            <strong>
                                                {getPaymentLabel(selectedOrder)}
                                            </strong>
                                        </div>
                                    )}

                                    <div>
                                        <span>Transaction Status</span>

                                        <span
                                            className={`pos-history-status ${getStatusClass(
                                                selectedTransactionStatus
                                            )}`}
                                        >
                                            {selectedTransactionStatus}
                                        </span>
                                    </div>
                                </div>

                                {refundNotice && (
                                    <div className="pos-history-refund-notice">
                                        <CheckCircle2 size={16} />
                                        <span>{refundNotice}</span>
                                    </div>
                                )}
                            </div>

                            <div className="pos-history-refund-action">
                                <div className="pos-history-refund-action-heading">
                                    <div>
                                        <h3>Transaction Actions</h3>
                                        <p>
                                            {selectedOrderCanBeRefunded
                                                ? "Manage this transaction or print another receipt."
                                                : "Print another copy of this transaction receipt."}
                                        </p>
                                    </div>
                                </div>

                                {selectedOrderCanBeRefunded && (
                                    <>
                                        <button
                                            type="button"
                                            className="pos-history-refund-button"
                                            onClick={openRefundDialog}
                                        >
                                            <RotateCcw size={15} />
                                            Refund Order
                                        </button>

                                        <p className="pos-history-refund-hint">
                                            Return the payment to the customer first.
                                            This action records the refund in Chatabs.
                                        </p>
                                    </>
                                )}

                                <button
                                    type="button"
                                    onClick={handlePrintReceipt}
                                    disabled={isPrintingReceipt}
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: "8px",
                                        width: "100%",
                                        minHeight: "42px",
                                        marginTop: selectedOrderCanBeRefunded ? "12px" : "0",
                                        padding: "10px 14px",
                                        border: "1px solid #deded9",
                                        borderRadius: "8px",
                                        background: "#ffffff",
                                        color: "#343434",
                                        fontSize: "13px",
                                        fontWeight: 600,
                                        cursor: isPrintingReceipt ? "wait" : "pointer",
                                        opacity: isPrintingReceipt ? 0.7 : 1
                                    }}
                                >
                                    {isPrintingReceipt ? (
                                        <RefreshCw
                                            size={15}
                                            className="pos-history-spinning"
                                        />
                                    ) : (
                                        <Printer size={15} />
                                    )}

                                    {isPrintingReceipt
                                        ? "Sending to printer..."
                                        : "Print Receipt"}
                                </button>
                            </div>

                            {selectedTransactionStatus === "Refunded" && (
                                <div className="pos-history-refunded-info">
                                    <CheckCircle2 size={16} />
                                    <div>
                                        <strong>Order refunded</strong>
                                        <span>
                                            This transaction has already been
                                            refunded. No further refund action is
                                            available.
                                        </span>
                                    </div>
                                </div>
                            )}
                        </div>
                    </aside>
                </>
            )}

            {refundDialogOpen && selectedOrder && (
                <>
                    <button
                        type="button"
                        className="pos-history-refund-overlay"
                        onClick={closeRefundDialog}
                        aria-label="Close refund confirmation"
                        disabled={refundSubmitting}
                    />

                    <div
                        className="pos-history-refund-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="pos-history-refund-title"
                    >
                        <div className="pos-history-refund-dialog-header">
                            <div className="pos-history-refund-dialog-icon">
                                <AlertTriangle size={21} />
                            </div>

                            <button
                                type="button"
                                className="pos-history-refund-dialog-close"
                                onClick={closeRefundDialog}
                                disabled={refundSubmitting}
                                aria-label="Close dialog"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="pos-history-refund-dialog-content">
                            <h2 id="pos-history-refund-title">
                                Confirm Order Refund
                            </h2>

                            <p className="pos-history-refund-dialog-description">
                                You are about to record a full refund for this
                                transaction. This action cannot be undone.
                            </p>

                            <div className="pos-history-refund-order-summary">
                                <div>
                                    <span>Order ID</span>
                                    <strong>
                                        {getOrderNumber(selectedOrder)}
                                    </strong>
                                </div>

                                <div>
                                    <span>Customer</span>
                                    <strong>
                                        {getCustomerName(selectedOrder)}
                                    </strong>
                                </div>

                                <div>
                                    <span>Payment Method</span>
                                    <strong>
                                        {getPaymentLabel(selectedOrder)}
                                    </strong>
                                </div>

                                <div className="pos-history-refund-amount">
                                    <span>Refund Amount</span>
                                    <strong>
                                        {formatPrice(getTotal(selectedOrder))}
                                    </strong>
                                </div>
                            </div>

                            <form onSubmit={handleRefundSubmit}>
                                <label className="pos-history-refund-reason">
                                    <span>
                                        Reason for Refund
                                        <small>Optional</small>
                                    </span>

                                    <textarea
                                        value={refundReason}
                                        onChange={(event) =>
                                            setRefundReason(
                                                event.target.value.slice(0, 500)
                                            )
                                        }
                                        placeholder="Enter the reason for refund..."
                                        rows={3}
                                        maxLength={500}
                                        disabled={refundSubmitting}
                                    />

                                    <small className="pos-history-refund-character-count">
                                        {refundReason.length}/500
                                    </small>
                                </label>

                                <div className="pos-history-refund-warning">
                                    <AlertTriangle size={15} />

                                    <p>
                                        Make sure the customer has received
                                        the refund through the original payment
                                        method before confirming. Chatabs will
                                        record the refund and update the order
                                        and inventory records.
                                    </p>
                                </div>

                                {refundError && (
                                    <div className="pos-history-refund-error">
                                        <CircleAlert size={15} />
                                        <span>{refundError}</span>
                                    </div>
                                )}

                                <div className="pos-history-refund-dialog-actions">
                                    <button
                                        type="button"
                                        className="pos-history-refund-cancel"
                                        onClick={closeRefundDialog}
                                        disabled={refundSubmitting}
                                    >
                                        Keep Order
                                    </button>

                                    <button
                                        type="submit"
                                        className="pos-history-refund-confirm"
                                        disabled={refundSubmitting}
                                    >
                                        {refundSubmitting ? (
                                            <>
                                                <RefreshCw
                                                    size={14}
                                                    className="pos-history-spinning"
                                                />
                                                Processing...
                                            </>
                                        ) : (
                                            <>
                                                <RotateCcw size={14} />
                                                Confirm Refund
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default History;