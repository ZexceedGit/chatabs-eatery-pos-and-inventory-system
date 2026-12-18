
import { useCallback, useEffect, useMemo, useState } from "react";
import InventoryBar from "../../components/InventoryBar/InventoryBar";
import "../../pages-css/Dashboard.css";
import {
    Bell,
    Users,
    Package,
    CircleDollarSign,
    ShoppingBag,
    TrendingUp,
    TrendingDown,
    ArrowUpRight,
    ClipboardList,
    CheckCircle2,
    RefreshCw,
    AlertTriangle
} from "lucide-react";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const inventoryStats = [
    {
        label: "Total Customers",
        value: "128",
        growth: "8.2%",
        direction: "up",
        description: "customers vs last month",
        icon: Users,
        highlight: true
    },
    {
        label: "Total Products",
        value: "48",
        growth: "2.1%",
        direction: "up",
        description: "products vs last month",
        icon: Package
    },
    {
        label: "Total Sales",
        value: "₱34,850",
        growth: "12.4%",
        direction: "up",
        description: "sales vs last month",
        icon: CircleDollarSign
    },
    {
        label: "Total Orders",
        value: "186",
        growth: "2.3%",
        direction: "down",
        description: "orders vs last month",
        icon: ShoppingBag
    }
];

const dailyStats = [
    {
        label: "Orders Today",
        value: "98",
        unit: "orders",
        description: "3 are running late in the kitchen.",
        icon: ClipboardList
    },
    {
        label: "Customers Today",
        value: "112",
        unit: "customers",
        description: "68 dine-in customers served today.",
        icon: Users
    }
];

const getResponseList = (payload, key) => {
    const result =
        payload?.[key] ??
        payload?.data?.[key] ??
        [];

    return Array.isArray(result) ? result : [];
};

const toBoolean = (value, fallback = true) => {
    if (value === undefined || value === null) {
        return fallback;
    }

    if (typeof value === "boolean") {
        return value;
    }

    return !["0", "false", "no", "off", ""].includes(
        String(value).toLowerCase()
    );
};

const normalizeInventoryItem = (item) => ({
    id: String(item.id),
    name: item.name || "Unnamed item",
    quantity: Number(
        item.currentStock ??
        item.current_stock ??
        item.quantity ??
        0
    ),
    unit: item.unit || "pcs",
    lowStockAt: Number(
        item.reorderLevel ??
        item.reorder_level ??
        item.lowStockAt ??
        0
    ),
    isActive: toBoolean(item.isActive ?? item.is_active)
});

const normalizeMenuItem = (item) => {
    const isActive = toBoolean(
        item.isActive ?? item.is_active
    );

    const isAvailable = toBoolean(
        item.isAvailable ??
        item.is_available ??
        item.available
    );

    const category =
        item.categoryName ??
        item.category_name ??
        item.category?.name ??
        (typeof item.category === "string"
            ? item.category
            : "Uncategorized");

    return {
        id: String(item.id),
        name: item.name || "Unnamed menu item",
        category: category || "Uncategorized",
        available: isActive && isAvailable,
        isActive
    };
};

const getItemStatus = (item) => {
    if (item.quantity <= 0) return "Out of Stock";
    if (item.quantity <= item.lowStockAt) return "Low Stock";

    return "In Stock";
};

const formatNumber = (value) =>
    Number(value || 0).toLocaleString("en-PH");

const formatQuantity = (value) =>
    Number(value || 0).toLocaleString("en-PH", {
        maximumFractionDigits: 3
    });

const Dashboard = () => {
    const [inventoryItems, setInventoryItems] = useState([]);
    const [menuItems, setMenuItems] = useState([]);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [resourceErrors, setResourceErrors] = useState({
        inventory: "",
        menu: ""
    });

    const [menuError, setMenuError] = useState("");
    const [busyMenuIds, setBusyMenuIds] = useState([]);

    const loadDashboard = useCallback(async (manual = false) => {
        if (manual) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }

        setResourceErrors({
            inventory: "",
            menu: ""
        });

        const fetchResource = async (endpoint, fallbackMessage) => {
            const response = await fetch(
                `${API_BASE_URL}${endpoint}`,
                {
                    credentials: "include"
                }
            );

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || fallbackMessage
                );
            }

            return payload;
        };

        const [inventoryResult, menuResult] =
            await Promise.allSettled([
                fetchResource(
                    "/api/inventory-items",
                    "Unable to load inventory items."
                ),
                fetchResource(
                    "/api/menu-items",
                    "Unable to load menu items."
                )
            ]);

        if (inventoryResult.status === "fulfilled") {
            setInventoryItems(
                getResponseList(
                    inventoryResult.value,
                    "items"
                ).map(normalizeInventoryItem)
            );
        } else {
            setResourceErrors((current) => ({
                ...current,
                inventory:
                    inventoryResult.reason?.message ||
                    "Unable to load inventory."
            }));
        }

        if (menuResult.status === "fulfilled") {
            setMenuItems(
                getResponseList(
                    menuResult.value,
                    "items"
                ).map(normalizeMenuItem)
            );
        } else {
            setResourceErrors((current) => ({
                ...current,
                menu:
                    menuResult.reason?.message ||
                    "Unable to load menu items."
            }));
        }

        setLoading(false);
        setRefreshing(false);
    }, []);

    useEffect(() => {
        loadDashboard();
    }, [loadDashboard]);

    const lowStockItems = useMemo(() => {
        return inventoryItems
            .filter((item) =>
                ["Low Stock", "Out of Stock"].includes(
                    getItemStatus(item)
                )
            )
            .sort((first, second) => {
                const firstOut = first.quantity <= 0 ? 0 : 1;
                const secondOut = second.quantity <= 0 ? 0 : 1;

                if (firstOut !== secondOut) {
                    return firstOut - secondOut;
                }

                return first.quantity - second.quantity;
            });
    }, [inventoryItems]);

    const availableCount = menuItems.filter(
        (item) => item.available
    ).length;

    const unavailableCount =
        menuItems.length - availableCount;

    const displayedLowStock = lowStockItems.slice(0, 4);
    const displayedMenuItems = menuItems.slice(0, 4);

    const dateToday = new Intl.DateTimeFormat("en-PH", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
        timeZone: "Asia/Manila"
    }).format(new Date());

    const toggleAvailability = async (item) => {
        if (busyMenuIds.includes(item.id)) return;

        const nextAvailability = !item.available;

        setMenuError("");

        setBusyMenuIds((current) => [
            ...current,
            item.id
        ]);

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/menu-items/${item.id}/availability`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    credentials: "include",
                    body: JSON.stringify({
                        available: nextAvailability
                    })
                }
            );

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message ||
                    "Unable to update menu availability."
                );
            }

            const updatedItem = payload.item
                ? normalizeMenuItem(payload.item)
                : {
                    ...item,
                    available: nextAvailability
                };

            setMenuItems((current) =>
                current.map((menuItem) =>
                    menuItem.id === item.id
                        ? updatedItem
                        : menuItem
                )
            );
        } catch (error) {
            setMenuError(
                error.message ||
                "Unable to update menu availability."
            );
        } finally {
            setBusyMenuIds((current) =>
                current.filter((id) => id !== item.id)
            );
        }
    };

    return (
        <div className="inventory-layout inventory-dashboard-layout">
            <InventoryBar />

            <main className="inventory-page inventory-dashboard-page">
                <header className="inventory-page-header">
                    <div>
                        <span className="inventory-page-eyebrow">
                            INVENTORY MANAGEMENT
                        </span>

                        <h1>Hello, Mr. Richard 👋</h1>

                        <p>
                            Here's what's happening with your inventory today.
                        </p>
                    </div>

                    <div className="inventory-header-actions">
                        <div className="inventory-header-date">
                            {dateToday}
                        </div>

                        <button
                            type="button"
                            className="inventory-refresh-button"
                            onClick={() => loadDashboard(true)}
                            disabled={refreshing || loading}
                        >
                            <RefreshCw
                                size={15}
                                className={
                                    refreshing
                                        ? "inventory-refreshing"
                                        : ""
                                }
                            />
                            Refresh
                        </button>

                        <button
                            type="button"
                            className="inventory-notification-button"
                            aria-label="Notifications"
                            onClick={() =>
                                document
                                    .getElementById("inventory-low-stock")
                                    ?.scrollIntoView({
                                        behavior: "smooth",
                                        block: "center"
                                    })
                            }
                        >
                            <Bell size={17} />

                            {lowStockItems.length > 0 && (
                                <span />
                            )}
                        </button>
                    </div>
                </header>

                <div className="inventory-dashboard-grid">
                    <section className="inventory-stats-grid">
                        {inventoryStats.map((stat) => {
                            const Icon = stat.icon;

                            const GrowthIcon =
                                stat.direction === "up"
                                    ? TrendingUp
                                    : TrendingDown;

                            return (
                                <article
                                    className={`inventory-stat-card ${
                                        stat.highlight
                                            ? "inventory-stat-highlight"
                                            : ""
                                    }`}
                                    key={stat.label}
                                >
                                    <div className="inventory-stat-top">
                                        <div className="inventory-stat-icon">
                                            <Icon
                                                size={21}
                                                strokeWidth={1.9}
                                            />
                                        </div>

                                        <span
                                            className={`inventory-stat-growth ${
                                                stat.direction === "up"
                                                    ? "growth-up"
                                                    : "growth-down"
                                            }`}
                                        >
                                            <GrowthIcon size={12} />
                                            {stat.growth}
                                        </span>
                                    </div>

                                    <div className="inventory-stat-content">
                                        <span className="inventory-stat-label">
                                            {stat.label}
                                        </span>

                                        <div className="inventory-stat-value-row">
                                            <h2>{stat.value}</h2>
                                            <span>
                                                {stat.description}
                                            </span>
                                        </div>
                                    </div>
                                </article>
                            );
                        })}
                    </section>

                    <section
                        className="inventory-panel inventory-low-stock-panel"
                        id="inventory-low-stock"
                    >
                        <div className="inventory-panel-heading">
                            <div>
                                <div className="inventory-low-stock-title">
                                    <h2>Low Stock Alerts</h2>
                                    <span>
                                        {loading
                                            ? "—"
                                            : lowStockItems.length}
                                    </span>
                                </div>

                                <p>Items that need restocking</p>
                            </div>

                            <div className="inventory-panel-heading-icon inventory-low-stock-heading-icon">
                                <ArrowUpRight
                                    size={21}
                                    strokeWidth={2}
                                />
                            </div>
                        </div>

                        {resourceErrors.inventory ? (
                            <div className="inventory-dashboard-message">
                                <AlertTriangle size={18} />
                                <span>{resourceErrors.inventory}</span>
                            </div>
                        ) : (
                            <>
                                <div className="inventory-low-stock-list">
                                    {loading ? (
                                        <div className="inventory-dashboard-loading">
                                            <RefreshCw size={16} />
                                            Loading inventory...
                                        </div>
                                    ) : displayedLowStock.length > 0 ? (
                                        displayedLowStock.map((item) => (
                                            <div
                                                className="inventory-low-stock-item"
                                                key={item.id}
                                            >
                                                <div className="inventory-low-stock-item-info">
                                                    <strong>{item.name}</strong>

                                                    <span
                                                        className={
                                                            item.quantity <= 0
                                                                ? "inventory-stock-out-text"
                                                                : "inventory-stock-low-text"
                                                        }
                                                    >
                                                        {item.quantity <= 0
                                                            ? "Out of stock"
                                                            : `${formatQuantity(item.quantity)} ${item.unit} left`}
                                                    </span>
                                                </div>

                                                <a
                                                    href="/inventory/items"
                                                    className="inventory-restock-button"
                                                >
                                                    Restock
                                                </a>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="inventory-dashboard-empty">
                                            <CheckCircle2 size={23} />
                                            <strong>
                                                Stock levels look good
                                            </strong>
                                            <span>
                                                No items currently require restocking.
                                            </span>
                                        </div>
                                    )}
                                </div>

                                <a
                                    href="/inventory/items"
                                    className="inventory-view-all-button"
                                >
                                    View all inventory items
                                    <ArrowUpRight size={15} />
                                </a>
                            </>
                        )}
                    </section>

                    <section className="inventory-daily-grid">
                        {dailyStats.map((stat) => {
                            const Icon = stat.icon;

                            return (
                                <article
                                    className="inventory-daily-card"
                                    key={stat.label}
                                >
                                    <div className="inventory-daily-top">
                                        <div className="inventory-daily-icon">
                                            <Icon
                                                size={22}
                                                strokeWidth={1.9}
                                            />
                                        </div>

                                        <a
                                            href="/cashier/history"
                                            className="inventory-daily-arrow"
                                            aria-label={`View ${stat.label} details`}
                                        >
                                            <ArrowUpRight size={18} />
                                        </a>
                                    </div>

                                    <div className="inventory-daily-content">
                                        <span>{stat.label}</span>

                                        <h2>
                                            {stat.value}
                                            <small>{stat.unit}</small>
                                        </h2>

                                        <p>{stat.description}</p>
                                    </div>
                                </article>
                            );
                        })}
                    </section>

                    <section className="inventory-panel inventory-menu-panel">
                        <div className="inventory-panel-heading">
                            <div>
                                <h2>Menu Availability</h2>
                                <p>POS item availability overview</p>
                            </div>

                            <div className="inventory-panel-heading-icon">
                                <CheckCircle2 size={19} />
                            </div>
                        </div>

                        {resourceErrors.menu ? (
                            <div className="inventory-dashboard-message">
                                <AlertTriangle size={18} />
                                <span>{resourceErrors.menu}</span>
                            </div>
                        ) : (
                            <>
                                <div className="inventory-menu-summary">
                                    <span>
                                        <span className="inventory-menu-summary-dot" />
                                        {loading
                                            ? "—"
                                            : formatNumber(availableCount)} Available
                                    </span>

                                    <span>
                                        {loading
                                            ? "—"
                                            : formatNumber(unavailableCount)} Unavailable
                                    </span>
                                </div>

                                {menuError && (
                                    <div
                                        className="inventory-menu-error"
                                        role="alert"
                                    >
                                        <AlertTriangle size={14} />
                                        <span>{menuError}</span>
                                    </div>
                                )}

                                <div className="inventory-menu-list">
                                    {loading ? (
                                        <div className="inventory-dashboard-loading">
                                            <RefreshCw size={16} />
                                            Loading menu items...
                                        </div>
                                    ) : displayedMenuItems.length > 0 ? (
                                        displayedMenuItems.map((item) => {
                                            const isBusy =
                                                busyMenuIds.includes(item.id);

                                            return (
                                                <div
                                                    className="inventory-menu-item"
                                                    key={item.id}
                                                >
                                                    <div className="inventory-menu-item-info">
                                                        <strong>{item.name}</strong>
                                                        <span>{item.category}</span>
                                                    </div>

                                                    <div className="inventory-menu-item-control">
                                                        <span
                                                            className={
                                                                item.available
                                                                    ? "menu-status-available"
                                                                    : "menu-status-unavailable"
                                                            }
                                                        >
                                                            {item.available
                                                                ? "Available"
                                                                : "Unavailable"}
                                                        </span>

                                                        <button
                                                            type="button"
                                                            className={`inventory-toggle ${
                                                                item.available
                                                                    ? "active"
                                                                    : ""
                                                            }`}
                                                            role="switch"
                                                            aria-checked={item.available}
                                                            aria-label={`Toggle ${item.name} availability`}
                                                            disabled={isBusy}
                                                            onClick={() =>
                                                                toggleAvailability(item)
                                                            }
                                                        >
                                                            <span />
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <div className="inventory-dashboard-empty">
                                            <Package size={23} />
                                            <strong>No menu items yet</strong>
                                            <span>
                                                Your POS menu items will appear here.
                                            </span>
                                        </div>
                                    )}
                                </div>

                                <a
                                    href="/inventory/categories"
                                    className="inventory-menu-footer"
                                >
                                    View all {formatNumber(menuItems.length)} menu items
                                    <ArrowUpRight size={14} />
                                </a>
                            </>
                        )}
                    </section>
                </div>

                {(resourceErrors.inventory ||
                    resourceErrors.menu) && (
                    <div className="inventory-dashboard-retry">
                        <span>
                            Some dashboard information could not be loaded.
                        </span>

                        <button
                            type="button"
                            onClick={() => loadDashboard(true)}
                            disabled={refreshing}
                        >
                            <RefreshCw size={13} />
                            Try again
                        </button>
                    </div>
                )}
            </main>
        </div>
    );
};

export default Dashboard;
