
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "../../pages-css/Order.css";
import POSBar from "../../components/POSBar/POSBar";
import ExtrasModal from "../../components/ExtrasModal/ExtrasModal";
import PaymentModal from "../../components/PaymentModal/PaymentModal";
import SuccessfulPaymentModal from "../../components/SuccessfulPaymentModal/SuccessfulPaymentModal";

import {
    Search,
    Plus,
    Minus,
    Trash2,
    ShoppingBag,
    UtensilsCrossed,
    Flame,
    ArrowRight,
    ChevronDown,
    CheckCircle2,
    X,
    Receipt,
    RefreshCw,
    AlertCircle
} from "lucide-react";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const formatPrice = (price) => {
    return new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency: "PHP"
    }).format(Number(price) || 0);
};

const getResponseList = (payload, key) => {
    const candidates = [
        payload,
        payload?.data,
        payload?.[key],
        payload?.data?.[key],
        payload?.result,
        payload?.result?.[key]
    ];

    return candidates.find(Array.isArray) || [];
};

const toBoolean = (value) => {
    return value !== false && value !== 0 && value !== "0";
};

const getImageUrl = (imagePath) => {
    if (!imagePath) return null;

    if (
        imagePath.startsWith("http://") ||
        imagePath.startsWith("https://")
    ) {
        return imagePath;
    }

    return `${API_BASE_URL}${imagePath.startsWith("/") ? "" : "/"}${imagePath}`;
};

const normalizeTable = (table) => ({
    id: String(table.id),
    name: table.name || table.tableNumber,
    status: table.status,
    seats: table.seats
});

const normalizeExtra = (extra) => ({
    id: String(extra.id),
    name: extra.name,
    price: Number(extra.price) || 0,
    isActive: toBoolean(extra.isActive ?? extra.is_active ?? true),
    sortOrder: Number(extra.sortOrder ?? extra.sort_order ?? 0)
});

const parseDateParts = (value) => {
    const date = value ? new Date(String(value).replace(" ", "T")) : new Date();

    if (Number.isNaN(date.getTime())) {
        return {
            date: "—",
            time: "—"
        };
    }

    return {
        date: date.toLocaleDateString("en-PH", {
            month: "short",
            day: "numeric",
            year: "numeric"
        }),
        time: date.toLocaleTimeString("en-PH", {
            hour: "numeric",
            minute: "2-digit"
        })
    };
};

const normalizeCheckoutOrder = (order) => {
    const dateParts = parseDateParts(order.createdAt);

    return {
        id: String(order.id),
        orderNumber: order.orderNumber,
        orderType: order.orderType,
        table: order.source || order.tableNumber || (
            order.orderType === "delivery"
                ? "Delivery"
                : order.orderType === "takeout"
                    ? "Takeout"
                    : "Dine-in"
        ),
        customer: order.customer || "Walk-in Customer",
        status: order.status,
        paymentStatus: order.paymentStatus,
        subtotal: Number(order.subtotal) || 0,
        discount: Number(order.discount) || 0,
        total: Number(order.total) || 0,
        paidAmount: Number(order.paidAmount) || 0,
        balanceDue: Number(order.balanceDue) || 0,
        date: dateParts.date,
        time: dateParts.time,
        createdAt: order.createdAt,
        items: (order.items || []).map((item) => ({
            id: String(item.id),
            menuItemId: String(item.menuItemId || item.id),
            name: item.name,
            price: Number(item.price) || 0,
            quantity: Number(item.quantity) || 1,
            extras: Array.isArray(item.extras)
                ? item.extras.map((extra) => ({
                    id: extra.id !== undefined && extra.id !== null
                        ? String(extra.id)
                        : undefined,
                    name: extra.name,
                    price: Number(extra.price) || 0
                }))
                : [],
            notes: item.notes || ""
        }))
    };
};

const Order = () => {
    const cartLineCounter = useRef(1);

    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [tables, setTables] = useState([]);
    const [cart, setCart] = useState([]);

    const [searchTerm, setSearchTerm] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("all");
    const [hideUnavailable, setHideUnavailable] = useState(false);
    const [orderType, setOrderType] = useState("dine_in");
    const [selectedTableId, setSelectedTableId] = useState("");

    const [loading, setLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");

    const [selectedProduct, setSelectedProduct] = useState(null);
    const [showExtrasModal, setShowExtrasModal] = useState(false);

    const [paymentOrder, setPaymentOrder] = useState(null);
    const [showPaymentModal, setShowPaymentModal] = useState(false);

    const [successfulOrder, setSuccessfulOrder] = useState(null);
    const [successfulPayment, setSuccessfulPayment] = useState(null);
    const [showSuccessfulPayment, setShowSuccessfulPayment] = useState(false);

    const [openOrders, setOpenOrders] = useState([]);
    const [showOpenOrders, setShowOpenOrders] = useState(false);
    const [loadingOpenOrders, setLoadingOpenOrders] = useState(false);
    const [openOrdersError, setOpenOrdersError] = useState("");

    const loadMenu = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const [categoryResponse, menuResponse, tableResponse] =
                await Promise.all([
                    fetch(`${API_BASE_URL}/api/categories?type=menu`, {
                        credentials: "include"
                    }),
                    fetch(`${API_BASE_URL}/api/menu-items`, {
                        credentials: "include"
                    }),
                    fetch(`${API_BASE_URL}/api/tables`, {
                        credentials: "include"
                    })
                ]);

            const [categoryPayload, menuPayload, tablePayload] =
                await Promise.all([
                    categoryResponse.json().catch(() => ({})),
                    menuResponse.json().catch(() => ({})),
                    tableResponse.json().catch(() => ({}))
                ]);

            if (!categoryResponse.ok || categoryPayload.success === false) {
                throw new Error(
                    categoryPayload.message || "Unable to load menu categories."
                );
            }

            if (!menuResponse.ok || menuPayload.success === false) {
                throw new Error(
                    menuPayload.message || "Unable to load menu items."
                );
            }

            if (!tableResponse.ok || tablePayload.success === false) {
                throw new Error(
                    tablePayload.message || "Unable to load restaurant tables."
                );
            }

            const rawCategories = getResponseList(
                categoryPayload,
                "categories"
            );

            const rawProducts = getResponseList(menuPayload, "items");
            const rawTables = getResponseList(tablePayload, "tables");

            const menuCategories = rawCategories
                .filter((category) => {
                    const type = String(
                        category.categoryType ??
                        category.category_type ??
                        ""
                    ).toLowerCase();

                    return !type || type === "menu";
                })
                .map((category) => ({
                    id: String(category.id),
                    name: category.name,
                    key: `id:${String(category.id)}`
                }));

            const categoryMap = new Map(
                menuCategories.map((category) => [
                    category.id,
                    category.name
                ])
            );

            const normalizedProducts = rawProducts.map((item) => {
                const categoryId = String(
                    item.categoryId ??
                    item.category_id ??
                    item.category?.id ??
                    ""
                );

                const categoryName =
                    item.categoryName ??
                    item.category_name ??
                    item.category?.name ??
                    (typeof item.category === "string"
                        ? item.category
                        : null) ??
                    categoryMap.get(categoryId) ??
                    "Uncategorized";

                const availableValue =
                    item.isAvailable ??
                    item.is_available ??
                    true;

                const extras = Array.isArray(item.extras)
                    ? item.extras.map(normalizeExtra)
                    : [];

                return {
                    id: String(item.id),
                    name: item.name,
                    categoryId,
                    categoryName,
                    categoryKey: categoryId
                        ? `id:${categoryId}`
                        : `name:${categoryName.toLowerCase()}`,
                    price: Number(item.price) || 0,
                    imagePath: item.imagePath ?? item.image_path ?? null,
                    tag: item.tag ?? null,
                    isAvailable: toBoolean(availableValue),
                    extras
                };
            });

            const categoryOptions = [...menuCategories];
            const existingCategoryKeys = new Set(
                categoryOptions.map((category) => category.key)
            );

            normalizedProducts.forEach((product) => {
                if (!existingCategoryKeys.has(product.categoryKey)) {
                    categoryOptions.push({
                        id: product.categoryId || product.categoryName,
                        name: product.categoryName,
                        key: product.categoryKey
                    });

                    existingCategoryKeys.add(product.categoryKey);
                }
            });

            setProducts(normalizedProducts);
            setCategories(categoryOptions);
            setTables(rawTables.map(normalizeTable));
        } catch (err) {
            setError(
                err.message || "Unable to connect to the POS services."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    const refreshTables = useCallback(async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/tables`, {
                credentials: "include"
            });

            const payload = await response.json().catch(() => ({}));

            if (response.ok && payload.success !== false) {
                setTables(
                    getResponseList(payload, "tables").map(normalizeTable)
                );
            }
        } catch {
            return;
        }
    }, []);

    useEffect(() => {
        loadMenu();
    }, [loadMenu]);

    const filteredProducts = useMemo(() => {
        return products.filter((product) => {
            const matchesCategory =
                selectedCategory === "all" ||
                product.categoryKey === selectedCategory;

            const matchesSearch = product.name
                .toLowerCase()
                .includes(searchTerm.trim().toLowerCase());

            const matchesAvailability =
                !hideUnavailable || product.isAvailable;

            return (
                matchesCategory &&
                matchesSearch &&
                matchesAvailability
            );
        });
    }, [
        products,
        selectedCategory,
        searchTerm,
        hideUnavailable
    ]);

    const selectableTables = tables.filter(
        (table) => table.status !== "reserved"
    );

    const cartCount = cart.reduce(
        (total, item) => total + item.quantity,
        0
    );

    const subtotal = cart.reduce((total, item) => {
        const extrasTotal = (item.extras || []).reduce(
            (sum, extra) => sum + Number(extra.price || 0),
            0
        );

        return total + (item.price + extrasTotal) * item.quantity;
    }, 0);

    const formatDate = new Intl.DateTimeFormat("en-PH", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric"
    }).format(new Date());

    const openExtrasModal = (product) => {
        if (!product.isAvailable || isSubmitting) return;

        setSelectedProduct({
            ...product,
            image: getImageUrl(product.imagePath)
        });

        setShowExtrasModal(true);
        setError("");
        setSuccessMessage("");
    };

    const addCustomizedItem = (customizedItem) => {
        const lineId =
            `cart-${Date.now()}-${cartLineCounter.current++}`;

        const selectedExtras = (customizedItem.extras || []).map((extra) => ({
            id: String(extra.id),
            name: extra.name,
            price: Number(extra.price) || 0
        }));

        const extraIds = Array.isArray(customizedItem.extraIds)
            ? customizedItem.extraIds.map(String)
            : selectedExtras.map((extra) => extra.id);

        setCart((currentCart) => [
            ...currentCart,
            {
                id: lineId,
                menuItemId: String(customizedItem.id),
                name: customizedItem.name,
                price: Number(customizedItem.price) || 0,
                imagePath: customizedItem.image || null,
                quantity: Number(customizedItem.quantity) || 1,
                extras: selectedExtras,
                extraIds,
                notes: customizedItem.notes || ""
            }
        ]);

        setSuccessMessage("");
        setError("");
    };

    const updateQuantity = (lineId, amount) => {
        if (isSubmitting) return;

        setCart((currentCart) =>
            currentCart
                .map((item) => {
                    if (item.id !== lineId) return item;

                    return {
                        ...item,
                        quantity: item.quantity + amount
                    };
                })
                .filter((item) => item.quantity > 0)
        );
    };

    const removeFromCart = (lineId) => {
        if (isSubmitting) return;

        setCart((currentCart) =>
            currentCart.filter((item) => item.id !== lineId)
        );
    };

    const clearCart = () => {
        if (isSubmitting) return;

        setCart([]);
        setSuccessMessage("");
        setError("");
    };

    const getSelectedQuantity = (productId) => {
        return cart
            .filter((item) => item.menuItemId === productId)
            .reduce((total, item) => total + item.quantity, 0);
    };

    const createOrder = async (openPaymentAfterSave = false) => {
        if (isSubmitting || cart.length === 0) return;

        if (
            orderType === "dine_in" &&
            !selectableTables.some((table) => table.id === selectedTableId)
        ) {
            setError("Please select a table for this dine-in order.");
            setSuccessMessage("");
            return;
        }

        setIsSubmitting(true);
        setError("");
        setSuccessMessage("");

        try {
            const selectedTable = tables.find(
                (table) => table.id === selectedTableId
            );

            const response = await fetch(`${API_BASE_URL}/api/orders`, {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    orderType,
                    tableId:
                        orderType === "dine_in"
                            ? selectedTableId
                            : null,
                    items: cart.map((item) => ({
                        menuItemId: item.menuItemId,
                        quantity: item.quantity,
                        extraIds: item.extraIds,
                        notes: item.notes
                    }))
                })
            });

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || "Unable to save the order."
                );
            }

            const savedOrder = payload.order;

            if (!savedOrder?.id) {
                throw new Error(
                    "The order was saved, but the server did not return its order ID."
                );
            }

            const total = Number(savedOrder.total ?? subtotal) || 0;
            const dateParts = parseDateParts(new Date().toISOString());

            const orderForPayment = {
                id: String(savedOrder.id),
                orderNumber: savedOrder.orderNumber || `Order ${savedOrder.id}`,
                orderType,
                table:
                    orderType === "dine_in"
                        ? selectedTable?.name || "Dine-in"
                        : "Takeout",
                customer: "Walk-in Customer",
                status: savedOrder.status || "new",
                paymentStatus: savedOrder.paymentStatus || "unpaid",
                subtotal: Number(savedOrder.subtotal ?? total),
                discount: Number(savedOrder.discount) || 0,
                total,
                paidAmount: 0,
                balanceDue: total,
                date: dateParts.date,
                time: dateParts.time,
                createdAt: new Date().toISOString(),
                items: cart.map((item) => ({
                    id: item.id,
                    menuItemId: item.menuItemId,
                    name: item.name,
                    price: item.price,
                    quantity: item.quantity,
                    extras: item.extras,
                    notes: item.notes
                }))
            };

            setCart([]);
            setSelectedTableId("");
            setSuccessMessage(
                `Order ${orderForPayment.orderNumber} was saved successfully and sent to the kitchen queue.`
            );

            if (openPaymentAfterSave) {
                setPaymentOrder(orderForPayment);
                setShowPaymentModal(true);
            }

            await refreshTables();
        } catch (err) {
            setError(err.message || "Unable to save the order.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSendToKitchen = () => {
        createOrder(false);
    };

    const handleProceedToPayment = () => {
        createOrder(true);
    };

    const loadOpenOrders = async () => {
        setLoadingOpenOrders(true);
        setOpenOrdersError("");
        setOpenOrders([]);
        setShowOpenOrders(true);

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/payments/open-orders`,
                {
                    credentials: "include"
                }
            );

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || "Unable to load outstanding orders."
                );
            }

            const normalizedOrders = getResponseList(payload, "orders")
                .map(normalizeCheckoutOrder)
                .filter((order) => order.balanceDue > 0);

            setOpenOrders(normalizedOrders);
        } catch (err) {
            setOpenOrdersError(
                err.message || "Unable to load outstanding orders."
            );
        } finally {
            setLoadingOpenOrders(false);
        }
    };

    const selectExistingOrder = (order) => {
        setPaymentOrder(order);
        setShowOpenOrders(false);
        setShowPaymentModal(true);
    };

    const handleGuestPayment = async ({
        order,
        amountDue,
        paymentMethod,
        amountTendered,
        referenceNumber
    }) => {
        const response = await fetch(
            `${API_BASE_URL}/api/orders/${order.id}/payments`,
            {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    paymentMethod,
                    amount: amountDue,
                    amountTendered,
                    referenceNumber
                })
            }
        );

        const payload = await response.json().catch(() => ({}));

        if (!response.ok || payload.success === false) {
            throw new Error(
                payload.message || "Unable to record this payment."
            );
        }

        setSuccessMessage(payload.message || "Payment recorded successfully.");
        await refreshTables();

        return payload;
    };

    const handleAllGuestsPaid = async ({
        order,
        guests
    }) => {
        const previousPaid = Number(order.paidAmount || 0);
        const total = Number(order.total || 0);
        const change = guests.reduce(
            (sum, guest) =>
                sum + Number(guest.paymentRecord?.changeAmount || 0),
            0
        );

        const dateParts = {
            date: order.date || parseDateParts(order.createdAt).date,
            time: order.time || parseDateParts(order.createdAt).time
        };

        const receiptGuests = guests.map((guest) => ({
            ...guest,
            method: guest.method,
            amountDue: Number(guest.amountDue || 0),
            reference: guest.reference || "",
            changeAmount: Number(
                guest.paymentRecord?.changeAmount || 0
            )
        }));

        setSuccessfulOrder({
            ...order,
            date: dateParts.date,
            time: dateParts.time
        });

        setSuccessfulPayment({
            status: "Paid",
            total,
            amountPaid: total,
            previouslyPaid: previousPaid,
            change,
            guests: receiptGuests
        });

        setShowPaymentModal(false);
        setPaymentOrder(null);
        setShowSuccessfulPayment(true);

        await refreshTables();
    };

    const closePaymentModal = () => {
        setShowPaymentModal(false);
        setPaymentOrder(null);
        refreshTables();
    };

    const handleNewOrder = () => {
        setCart([]);
        setSelectedTableId("");
        setSearchTerm("");
        setSelectedCategory("all");
        setSuccessMessage("");
        setError("");
    };

    const cashCartSubtotal = subtotal;

    return (
        <div className="pos-order-layout">
            <POSBar />

            <main className="pos-order-page">
                <header className="pos-order-header">
                    <div className="pos-order-heading">
                        <h1>Orders</h1>
                        <p>{formatDate} · POS order entry</p>
                    </div>
                </header>

                {successMessage && (
                    <div
                        className="pos-order-success-banner"
                        role="status"
                        style={{
                            width: "100%",
                            minHeight: "52px",
                            marginBottom: "20px",
                            padding: "12px 15px",
                            border: "1px solid #cde7d5",
                            borderRadius: "9px",
                            background: "#f0faf3",
                            color: "#287344",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "12px",
                            boxSizing: "border-box"
                        }}
                    >
                        <div
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "10px",
                                minWidth: 0
                            }}
                        >
                            <CheckCircle2
                                size={20}
                                style={{ flexShrink: 0 }}
                            />

                            <span
                                style={{
                                    fontSize: "13px",
                                    fontWeight: 500,
                                    lineHeight: 1.5
                                }}
                            >
                                {successMessage}
                            </span>
                        </div>

                        <button
                            type="button"
                            onClick={() => setSuccessMessage("")}
                            aria-label="Dismiss success message"
                            style={{
                                width: "28px",
                                height: "28px",
                                padding: 0,
                                border: "none",
                                borderRadius: "5px",
                                background: "transparent",
                                color: "#287344",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: "pointer",
                                flexShrink: 0
                            }}
                        >
                            <X size={17} />
                        </button>
                    </div>
                )}

                <section className="pos-order-content">
                    <div className="pos-menu-panel">
                        <div className="pos-menu-toolbar">
                            <div className="pos-menu-search">
                                <Search size={18} />

                                <input
                                    type="text"
                                    placeholder="Search menu items..."
                                    value={searchTerm}
                                    onChange={(event) =>
                                        setSearchTerm(event.target.value)
                                    }
                                />

                                {searchTerm && (
                                    <button
                                        type="button"
                                        className="pos-search-clear"
                                        onClick={() => setSearchTerm("")}
                                        aria-label="Clear search"
                                    >
                                        <Plus size={15} />
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="pos-menu-categories">
                            <button
                                type="button"
                                className={`pos-category-button ${
                                    selectedCategory === "all" ? "active" : ""
                                }`}
                                onClick={() => setSelectedCategory("all")}
                            >
                                All Items
                            </button>

                            {categories.map((category) => (
                                <button
                                    type="button"
                                    key={category.key}
                                    className={`pos-category-button ${
                                        selectedCategory === category.key
                                            ? "active"
                                            : ""
                                    }`}
                                    onClick={() =>
                                        setSelectedCategory(category.key)
                                    }
                                >
                                    {category.name}
                                </button>
                            ))}
                        </div>

                        <div className="pos-menu-meta">
                            <label className="pos-hide-sold-out">
                                <input
                                    type="checkbox"
                                    checked={hideUnavailable}
                                    onChange={(event) =>
                                        setHideUnavailable(event.target.checked)
                                    }
                                />
                                <span>Hide unavailable</span>
                            </label>

                            <span className="pos-menu-count">
                                {filteredProducts.length}{" "}
                                {filteredProducts.length === 1 ? "Item" : "Items"}
                            </span>
                        </div>

                        {error && (
                            <div className="pos-menu-message error">
                                <span>{error}</span>

                                <button
                                    type="button"
                                    onClick={() => setError("")}
                                >
                                    Dismiss
                                </button>
                            </div>
                        )}

                        {loading ? (
                            <div className="pos-menu-message">
                                Loading menu items...
                            </div>
                        ) : (
                            <div className="pos-products-grid">
                                {filteredProducts.map((product) => {
                                    const isSoldOut = !product.isAvailable;
                                    const selectedQuantity =
                                        getSelectedQuantity(product.id);

                                    return (
                                        <article
                                            className={`pos-product-card ${
                                                isSoldOut ? "sold-out" : ""
                                            } ${
                                                selectedQuantity ? "selected" : ""
                                            }`}
                                            key={product.id}
                                            role="button"
                                            tabIndex={isSoldOut ? -1 : 0}
                                            aria-disabled={isSoldOut}
                                            onClick={() => openExtrasModal(product)}
                                            onKeyDown={(event) => {
                                                if (
                                                    !isSoldOut &&
                                                    (event.key === "Enter" ||
                                                        event.key === " ")
                                                ) {
                                                    event.preventDefault();
                                                    openExtrasModal(product);
                                                }
                                            }}
                                        >
                                            {selectedQuantity > 0 && (
                                                <span className="pos-product-selected-count">
                                                    {selectedQuantity}
                                                </span>
                                            )}

                                            <div className="pos-product-image">
                                                {product.imagePath ? (
                                                    <img
                                                        src={getImageUrl(product.imagePath)}
                                                        alt={product.name}
                                                    />
                                                ) : (
                                                    <span className="pos-product-image-placeholder">
                                                        Product Image
                                                    </span>
                                                )}

                                                {product.tag && !isSoldOut && (
                                                    <span className="pos-product-tag">
                                                        <Flame size={12} />
                                                        {product.tag}
                                                    </span>
                                                )}

                                                {isSoldOut && (
                                                    <span className="pos-product-sold-label">
                                                        UNAVAILABLE
                                                    </span>
                                                )}
                                            </div>

                                            <div className="pos-product-details">
                                                <h3>{product.name}</h3>

                                                <div className="pos-product-info">
                                                    <span
                                                        className={`pos-product-stock ${
                                                            isSoldOut
                                                                ? "unavailable"
                                                                : ""
                                                        }`}
                                                    >
                                                        {isSoldOut
                                                            ? "Unavailable"
                                                            : "Available"}
                                                    </span>

                                                    <span className="pos-product-price">
                                                        {formatPrice(product.price)}
                                                    </span>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}

                                {!error && filteredProducts.length === 0 && (
                                    <div className="pos-menu-message empty">
                                        No menu items found.
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <aside className="pos-order-panel">
                        <div className="pos-cart-header">
                            <div>
                                <h2>Current Order</h2>
                                <p>New customer order</p>
                            </div>

                            <div className="pos-cart-icon">
                                <ShoppingBag size={20} />
                            </div>
                        </div>

                        <div className="pos-order-type">
                            <button
                                type="button"
                                className={orderType === "dine_in" ? "active" : ""}
                                onClick={() => setOrderType("dine_in")}
                                disabled={isSubmitting}
                            >
                                <UtensilsCrossed size={16} />
                                Dine In
                            </button>

                            <button
                                type="button"
                                className={orderType === "takeout" ? "active" : ""}
                                onClick={() => setOrderType("takeout")}
                                disabled={isSubmitting}
                            >
                                <ShoppingBag size={16} />
                                Takeout
                            </button>
                        </div>

                        {orderType === "dine_in" && (
                            <div className="pos-table-selection">
                                <label htmlFor="pos-order-table">
                                    Table Number
                                </label>

                                <div className="pos-table-select">
                                    <select
                                        id="pos-order-table"
                                        value={selectedTableId}
                                        onChange={(event) =>
                                            setSelectedTableId(event.target.value)
                                        }
                                        disabled={
                                            isSubmitting ||
                                            selectableTables.length === 0
                                        }
                                        style={{
                                            width: "100%",
                                            height: "100%",
                                            border: "none",
                                            outline: "none",
                                            background: "transparent",
                                            color: "#333333",
                                            fontFamily: "inherit",
                                            fontSize: "12px",
                                            cursor: "pointer"
                                        }}
                                    >
                                        <option value="">
                                            {selectableTables.length === 0
                                                ? "No tables available"
                                                : "Select a table"}
                                        </option>

                                        {selectableTables.map((table) => (
                                            <option
                                                value={table.id}
                                                key={table.id}
                                            >
                                                {table.name} · {table.status}
                                            </option>
                                        ))}
                                    </select>

                                    <ChevronDown size={16} />
                                </div>
                            </div>
                        )}

                        <div className="pos-cart-divider"></div>

                        <div className="pos-cart-list-header">
                            <div>
                                <h3>Order Items</h3>
                                <span>
                                    {cartCount} {cartCount === 1 ? "item" : "items"}
                                </span>
                            </div>

                            <button
                                type="button"
                                className="pos-cart-clear"
                                onClick={clearCart}
                                disabled={cart.length === 0 || isSubmitting}
                            >
                                <Trash2 size={14} />
                                Clear
                            </button>
                        </div>

                        <div className="pos-cart-items">
                            {cart.map((item) => {
                                const extrasTotal = item.extras.reduce(
                                    (sum, extra) =>
                                        sum + Number(extra.price || 0),
                                    0
                                );

                                const lineTotal =
                                    (item.price + extrasTotal) * item.quantity;

                                return (
                                    <div className="pos-cart-item" key={item.id}>
                                        <div className="pos-cart-item-image">
                                            {item.imagePath ? (
                                                <img
                                                    src={getImageUrl(item.imagePath)}
                                                    alt={item.name}
                                                />
                                            ) : (
                                                <span>Image</span>
                                            )}
                                        </div>

                                        <div className="pos-cart-item-details">
                                            <div className="pos-cart-item-heading">
                                                <h4>{item.name}</h4>

                                                <strong>
                                                    {formatPrice(lineTotal)}
                                                </strong>
                                            </div>

                                            {item.extras.length > 0 && (
                                                <div
                                                    style={{
                                                        display: "flex",
                                                        flexDirection: "column",
                                                        gap: "3px",
                                                        color: "#999999",
                                                        fontSize: "10px"
                                                    }}
                                                >
                                                    {item.extras.map((extra) => (
                                                        <span key={extra.id}>
                                                            {extra.name}
                                                            {Number(extra.price) > 0
                                                                ? ` · +${formatPrice(extra.price)}`
                                                                : " · Free"}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}

                                            {item.notes && (
                                                <span
                                                    style={{
                                                        color: "#997b37",
                                                        fontSize: "10px",
                                                        lineHeight: 1.4
                                                    }}
                                                >
                                                    Note: {item.notes}
                                                </span>
                                            )}

                                            <div className="pos-cart-item-controls">
                                                <div className="pos-cart-quantity">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            updateQuantity(item.id, -1)
                                                        }
                                                        disabled={isSubmitting}
                                                        aria-label={`Decrease ${item.name} quantity`}
                                                    >
                                                        <Minus size={13} />
                                                    </button>

                                                    <span>{item.quantity}</span>

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            updateQuantity(item.id, 1)
                                                        }
                                                        disabled={isSubmitting}
                                                        aria-label={`Increase ${item.name} quantity`}
                                                    >
                                                        <Plus size={13} />
                                                    </button>
                                                </div>

                                                <button
                                                    type="button"
                                                    className="pos-cart-remove"
                                                    onClick={() =>
                                                        removeFromCart(item.id)
                                                    }
                                                    disabled={isSubmitting}
                                                    aria-label={`Remove ${item.name}`}
                                                >
                                                    <Trash2 size={15} />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}

                            {cart.length === 0 && (
                                <div className="pos-cart-empty">
                                    <ShoppingBag size={25} />
                                    <strong>No items added</strong>
                                    <span>
                                        Select a product to start an order.
                                    </span>
                                </div>
                            )}
                        </div>

                        <div className="pos-cart-summary">
                            <div className="pos-cart-total-row">
                                <span>Subtotal</span>
                                <span>{formatPrice(cashCartSubtotal)}</span>
                            </div>

                            <div className="pos-cart-total-row">
                                <span>Additional Charges</span>
                                <span>{formatPrice(0)}</span>
                            </div>

                            <div className="pos-cart-divider"></div>

                            <div className="pos-cart-grand-total">
                                <span>Total</span>
                                <strong>{formatPrice(cashCartSubtotal)}</strong>
                            </div>

                            <button
                                type="button"
                                className="pos-checkout-button"
                                onClick={handleProceedToPayment}
                                disabled={
                                    isSubmitting ||
                                    cart.length === 0 ||
                                    (orderType === "dine_in" &&
                                        !selectedTableId)
                                }
                            >
                                <span>
                                    {isSubmitting
                                        ? "Saving Order..."
                                        : "Proceed to Payment"}
                                </span>
                                <ArrowRight size={18} />
                            </button>

                            <div className="pos-cart-actions">
                                <button
                                    type="button"
                                    className="pos-send-kitchen"
                                    onClick={handleSendToKitchen}
                                    disabled={
                                        isSubmitting ||
                                        cart.length === 0 ||
                                        (orderType === "dine_in" &&
                                            !selectedTableId)
                                    }
                                >
                                    <UtensilsCrossed size={15} />
                                    {isSubmitting
                                        ? "Saving Order..."
                                        : "Send to Kitchen"}
                                </button>

                                <button
                                    type="button"
                                    className="pos-clear-order"
                                    onClick={clearCart}
                                    disabled={
                                        cart.length === 0 || isSubmitting
                                    }
                                >
                                    <Trash2 size={15} />
                                    Clear Order
                                </button>
                            </div>

                            <button
                                type="button"
                                onClick={loadOpenOrders}
                                disabled={loadingOpenOrders}
                                style={{
                                    width: "100%",
                                    minHeight: "39px",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: "8px",
                                    marginTop: "10px",
                                    padding: "9px 12px",
                                    background: "#ffffff",
                                    border: "1px solid #e3e3e3",
                                    borderRadius: "8px",
                                    color: "#555555",
                                    fontFamily: "inherit",
                                    fontSize: "11px",
                                    fontWeight: 600,
                                    cursor: "pointer"
                                }}
                            >
                                <Receipt size={15} />
                                Collect Payment for Existing Order
                            </button>

                            <p className="pos-order-integration-note">
                                Proceed to Payment saves the order and opens checkout.
                                Send to Kitchen saves it without collecting payment.
                            </p>
                        </div>
                    </aside>
                </section>
            </main>

            <ExtrasModal
                isOpen={showExtrasModal}
                item={selectedProduct}
                table={
                    orderType === "dine_in"
                        ? tables.find((table) => table.id === selectedTableId)?.name ||
                            "No table selected"
                        : "Takeout"
                }
                customer="Walk-in Customer"
                onClose={() => {
                    setShowExtrasModal(false);
                    setSelectedProduct(null);
                }}
                onAddToOrder={addCustomizedItem}
            />

            <PaymentModal
                isOpen={showPaymentModal}
                order={paymentOrder}
                table={paymentOrder?.table}
                customer={paymentOrder?.customer}
                onClose={closePaymentModal}
                onMarkPaid={handleGuestPayment}
                onAllPaid={handleAllGuestsPaid}
            />

            <SuccessfulPaymentModal
                isOpen={showSuccessfulPayment}
                order={successfulOrder}
                payment={successfulPayment}
                onClose={() => setShowSuccessfulPayment(false)}
                onNewOrder={() => {
                    setShowSuccessfulPayment(false);
                    handleNewOrder();
                }}
                onEmailReceipt={() => {
                    setSuccessMessage(
                        "Email receipt delivery is not connected yet."
                    );
                }}
            />

            {showOpenOrders && (
                <div
                    onClick={(event) => {
                        if (event.target === event.currentTarget) {
                            setShowOpenOrders(false);
                        }
                    }}
                    style={{
                        position: "fixed",
                        inset: 0,
                        zIndex: 110,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "20px",
                        background: "rgba(20,20,20,0.48)"
                    }}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="pos-open-orders-title"
                        style={{
                            width: "100%",
                            maxWidth: "520px",
                            maxHeight: "min(650px, 90vh)",
                            display: "flex",
                            flexDirection: "column",
                            overflow: "hidden",
                            background: "#ffffff",
                            border: "1px solid #e8e8e8",
                            borderRadius: "13px",
                            boxShadow: "0 16px 50px rgba(0,0,0,0.16)"
                        }}
                    >
                        <header
                            style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: "15px",
                                padding: "20px 22px",
                                borderBottom: "1px solid #eeeeee"
                            }}
                        >
                            <div>
                                <h2
                                    id="pos-open-orders-title"
                                    style={{
                                        margin: 0,
                                        color: "#222222",
                                        fontSize: "18px",
                                        fontWeight: 600
                                    }}
                                >
                                    Outstanding Orders
                                </h2>
                                <p
                                    style={{
                                        margin: "5px 0 0",
                                        color: "#888888",
                                        fontSize: "11px"
                                    }}
                                >
                                    Select an order to collect payment.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => setShowOpenOrders(false)}
                                aria-label="Close outstanding orders"
                                style={{
                                    width: "32px",
                                    height: "32px",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    padding: 0,
                                    border: "1px solid #eeeeee",
                                    borderRadius: "8px",
                                    background: "#f7f7f7",
                                    color: "#666666",
                                    cursor: "pointer"
                                }}
                            >
                                <X size={17} />
                            </button>
                        </header>

                        <div
                            style={{
                                padding: "16px 20px 20px",
                                overflowY: "auto"
                            }}
                        >
                            {loadingOpenOrders ? (
                                <div
                                    style={{
                                        minHeight: "130px",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: "9px",
                                        color: "#888888",
                                        fontSize: "12px"
                                    }}
                                >
                                    <RefreshCw size={17} />
                                    Loading outstanding orders...
                                </div>
                            ) : openOrdersError ? (
                                <div
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "9px",
                                        padding: "13px",
                                        background: "#fff5f3",
                                        border: "1px solid #f0d8d3",
                                        borderRadius: "8px",
                                        color: "#a4483b",
                                        fontSize: "12px"
                                    }}
                                >
                                    <AlertCircle size={16} />
                                    {openOrdersError}
                                </div>
                            ) : openOrders.length === 0 ? (
                                <div
                                    style={{
                                        minHeight: "150px",
                                        display: "flex",
                                        flexDirection: "column",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: "9px",
                                        color: "#999999",
                                        textAlign: "center"
                                    }}
                                >
                                    <Receipt size={25} />
                                    <strong
                                        style={{
                                            color: "#444444",
                                            fontSize: "13px"
                                        }}
                                    >
                                        No outstanding orders
                                    </strong>
                                    <span style={{ fontSize: "11px" }}>
                                        All active orders are fully paid.
                                    </span>
                                </div>
                            ) : (
                                <div
                                    style={{
                                        display: "flex",
                                        flexDirection: "column",
                                        gap: "9px"
                                    }}
                                >
                                    {openOrders.map((order) => (
                                        <button
                                            type="button"
                                            key={order.id}
                                            onClick={() =>
                                                selectExistingOrder(order)
                                            }
                                            style={{
                                                width: "100%",
                                                display: "flex",
                                                alignItems: "center",
                                                gap: "12px",
                                                padding: "13px",
                                                background: "#ffffff",
                                                border: "1px solid #e6e6e6",
                                                borderRadius: "9px",
                                                textAlign: "left",
                                                cursor: "pointer"
                                            }}
                                        >
                                            <span
                                                style={{
                                                    width: "36px",
                                                    height: "36px",
                                                    flexShrink: 0,
                                                    display: "flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    background: "#f7f7f7",
                                                    borderRadius: "8px",
                                                    color: "#666666"
                                                }}
                                            >
                                                <ShoppingBag size={17} />
                                            </span>

                                            <span
                                                style={{
                                                    minWidth: 0,
                                                    flex: 1,
                                                    display: "flex",
                                                    flexDirection: "column",
                                                    gap: "4px"
                                                }}
                                            >
                                                <strong
                                                    style={{
                                                        color: "#333333",
                                                        fontSize: "12px"
                                                    }}
                                                >
                                                    {order.orderNumber}
                                                </strong>
                                                <small
                                                    style={{
                                                        color: "#999999",
                                                        fontSize: "10px"
                                                    }}
                                                >
                                                    {order.table} ·{" "}
                                                    {order.paymentStatus ===
                                                    "partially_paid"
                                                        ? "Partially paid"
                                                        : "Unpaid"}
                                                </small>
                                            </span>

                                            <span
                                                style={{
                                                    flexShrink: 0,
                                                    display: "flex",
                                                    flexDirection: "column",
                                                    alignItems: "flex-end",
                                                    gap: "4px"
                                                }}
                                            >
                                                <strong
                                                    style={{
                                                        color: "#292929",
                                                        fontSize: "12px"
                                                    }}
                                                >
                                                    {formatPrice(order.balanceDue)}
                                                </strong>
                                                <small
                                                    style={{
                                                        color: "#999999",
                                                        fontSize: "10px"
                                                    }}
                                                >
                                                    Balance due
                                                </small>
                                            </span>

                                            <ArrowRight
                                                size={15}
                                                color="#999999"
                                            />
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
};

export default Order;
