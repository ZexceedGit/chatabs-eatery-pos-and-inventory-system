
import { useCallback, useEffect, useMemo, useState } from "react";
import InventoryBar from "../../components/InventoryBar/InventoryBar";
import "../../pages-css/Dashboard.css";
import {
    AlertTriangle,
    ArrowRight,
    ArrowUpRight,
    Boxes,
    CheckCircle2,
    Package,
    RefreshCw,
    Utensils
} from "lucide-react";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const DASHBOARD_HERO_IMAGE =
    "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=1400&q=85";

const getResponseList = (payload, key) => {
    const result = payload?.[key] ?? payload?.data?.[key] ?? [];
    return Array.isArray(result) ? result : [];
};

const toBoolean = (value, fallback = true) => {
    if (value === undefined || value === null) return fallback;
    if (typeof value === "boolean") return value;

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
    const isActive = toBoolean(item.isActive ?? item.is_active);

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

const getGreeting = () => {
    const hour = Number(
        new Intl.DateTimeFormat("en-US", {
            hour: "numeric",
            hourCycle: "h23",
            timeZone: "Asia/Manila"
        }).format(new Date())
    );

    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
};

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
            const response = await fetch(`${API_BASE_URL}${endpoint}`, {
                credentials: "include"
            });

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(payload.message || fallbackMessage);
            }

            return payload;
        };

        const [inventoryResult, menuResult] = await Promise.allSettled([
            fetchResource(
                "/api/inventory-items",
                "Unable to load inventory items."
            ),
            fetchResource(
                "/api/menu-items",
                "Unable to load menu items."
            )
        ]);

        const errors = {
            inventory: "",
            menu: ""
        };

        if (inventoryResult.status === "fulfilled") {
            setInventoryItems(
                getResponseList(inventoryResult.value, "items")
                    .map(normalizeInventoryItem)
            );
        } else {
            errors.inventory =
                inventoryResult.reason?.message ||
                "Unable to load inventory.";
        }

        if (menuResult.status === "fulfilled") {
            setMenuItems(
                getResponseList(menuResult.value, "items")
                    .map(normalizeMenuItem)
            );
        } else {
            errors.menu =
                menuResult.reason?.message ||
                "Unable to load menu items.";
        }

        setResourceErrors(errors);
        setLoading(false);
        setRefreshing(false);
    }, []);

    useEffect(() => {
        loadDashboard();
    }, [loadDashboard]);

    const activeInventoryItems = useMemo(
        () => inventoryItems.filter((item) => item.isActive),
        [inventoryItems]
    );

    const stockCounts = useMemo(() => {
        return activeInventoryItems.reduce(
            (counts, item) => {
                const status = getItemStatus(item);

                if (status === "In Stock") counts.inStock += 1;
                if (status === "Low Stock") counts.lowStock += 1;
                if (status === "Out of Stock") counts.outOfStock += 1;

                return counts;
            },
            {
                inStock: 0,
                lowStock: 0,
                outOfStock: 0
            }
        );
    }, [activeInventoryItems]);

    const lowStockItems = useMemo(() => {
        return activeInventoryItems
            .filter((item) =>
                ["Low Stock", "Out of Stock"].includes(getItemStatus(item))
            )
            .sort((first, second) => {
                const firstOut = first.quantity <= 0 ? 0 : 1;
                const secondOut = second.quantity <= 0 ? 0 : 1;

                if (firstOut !== secondOut) {
                    return firstOut - secondOut;
                }

                return first.quantity - second.quantity;
            });
    }, [activeInventoryItems]);

    const availableCount = menuItems.filter(
        (item) => item.available
    ).length;

    const unavailableCount = menuItems.length - availableCount;

    const availabilityPercent = menuItems.length > 0
        ? Math.round((availableCount / menuItems.length) * 100)
        : 0;

    const displayedLowStock = lowStockItems.slice(0, 5);

    const displayedMenuItems = useMemo(
        () => [...menuItems]
            .sort((first, second) =>
                Number(first.available) - Number(second.available)
            )
            .slice(0, 5),
        [menuItems]
    );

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
        setBusyMenuIds((current) => [...current, item.id]);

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
                ? normalizeMenuItem({
                    ...item,
                    ...payload.item
                })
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
                <div className="dashboard-container">

                    <header className="dashboard-topbar">
                        <div className="dashboard-heading">
                            <div className="dashboard-breadcrumb">
                                Inventory Management
                                <span>/</span>
                                Overview
                            </div>
                            <h1>Dashboard</h1>
                        </div>

                        <div className="dashboard-topbar-actions">
                            <span className="dashboard-date">
                                {dateToday}
                            </span>

                            <button
                                type="button"
                                className="dashboard-refresh"
                                onClick={() => loadDashboard(true)}
                                disabled={loading || refreshing}
                            >
                                <RefreshCw
                                    size={15}
                                    className={refreshing ? "dashboard-spinning" : ""}
                                />
                                Refresh
                            </button>
                        </div>
                    </header>

                    <section className="dashboard-hero">
                        <div className="dashboard-hero-content">
                            <span className="dashboard-hero-eyebrow">
                                CHATABS · OWNER OVERVIEW
                            </span>

                            <h2>
                                {getGreeting()},
                                <br />
                                Mr. Richard.
                            </h2>

                            <p>
                                Everything at a glance. Keep your inventory
                                organized and your menu ready for service.
                            </p>

                            <div className="dashboard-hero-actions">
                                <a href="/inventory/items">
                                    View Inventory
                                    <ArrowRight size={15} />
                                </a>

                                <a
                                    href="/inventory/categories"
                                    className="dashboard-hero-secondary"
                                >
                                    Manage Menu
                                    <ArrowUpRight size={15} />
                                </a>
                            </div>
                        </div>

                        <div className="dashboard-hero-image">
                            <img
                                src={DASHBOARD_HERO_IMAGE}
                                alt="Freshly prepared food"
                                fetchPriority="high"
                                onError={(event) => {
                                    event.currentTarget.style.display = "none";
                                }}
                            />
                        </div>

                        <span className="dashboard-hero-caption">
                            FRESHLY PREPARED · CHATABS
                        </span>
                    </section>

                    <section className="dashboard-metrics">

                        <article className="dashboard-metric dashboard-metric-attention">
                            <div className="dashboard-metric-heading">
                                <span>Needs Attention</span>
                                <div className="dashboard-metric-icon">
                                    <AlertTriangle size={19} />
                                </div>
                            </div>

                            <strong className="dashboard-metric-value">
                                {loading ? "—" : formatNumber(lowStockItems.length)}
                            </strong>

                            <span className="dashboard-metric-description">
                                {loading
                                    ? "Stock requiring attention"
                                    : `${stockCounts.outOfStock} out of stock · ${stockCounts.lowStock} low stock`}
                            </span>
                        </article>

                        <article className="dashboard-metric">
                            <div className="dashboard-metric-heading">
                                <span>Inventory Items</span>
                                <div className="dashboard-metric-icon">
                                    <Boxes size={19} />
                                </div>
                            </div>

                            <strong className="dashboard-metric-value">
                                {loading ? "—" : formatNumber(activeInventoryItems.length)}
                            </strong>

                            <span className="dashboard-metric-description">
                                Active inventory records
                            </span>
                        </article>

                        <article className="dashboard-metric">
                            <div className="dashboard-metric-heading">
                                <span>Available Menu Items</span>
                                <div className="dashboard-metric-icon">
                                    <Utensils size={19} />
                                </div>
                            </div>

                            <strong className="dashboard-metric-value">
                                {loading
                                    ? "—"
                                    : `${formatNumber(availableCount)} / ${formatNumber(menuItems.length)}`}
                            </strong>

                            <span className="dashboard-metric-description">
                                Ready for POS ordering
                            </span>
                        </article>

                    </section>

                    {(resourceErrors.inventory || resourceErrors.menu) && (
                        <div className="dashboard-error-banner" role="alert">
                            <AlertTriangle size={17} />
                            <div>
                                <strong>Unable to load some information.</strong>
                                {resourceErrors.inventory && (
                                    <span>{resourceErrors.inventory}</span>
                                )}
                                {resourceErrors.menu && (
                                    <span>{resourceErrors.menu}</span>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => loadDashboard(true)}
                                disabled={refreshing}
                            >
                                Retry
                            </button>
                        </div>
                    )}

                    <section className="dashboard-content-grid">

                        <article className="dashboard-panel dashboard-stock-panel">
                            <div className="dashboard-stock-header">
                                <div>
                                    <span className="dashboard-panel-eyebrow">
                                        INVENTORY CONTROL
                                    </span>
                                    <h2>Restock queue</h2>
                                    <p>
                                        Items that need attention before your next service.
                                    </p>
                                </div>

                                <div className="dashboard-stock-header-count">
                                    <strong>
                                        {loading ? "—" : formatNumber(lowStockItems.length)}
                                    </strong>
                                    <span>TO REVIEW</span>
                                </div>
                            </div>

                            <div className="dashboard-stock-content">
                                <div className="dashboard-stock-list-heading">
                                    <span>ITEM DETAILS</span>
                                    <span>STOCK LEVEL</span>
                                    <span>CONDITION</span>
                                </div>

                                <div className="dashboard-stock-table">
                                    {resourceErrors.inventory ? (
                                        <div className="dashboard-table-message">
                                            <AlertTriangle size={20} />
                                            <span>Inventory data could not be loaded.</span>
                                        </div>
                                    ) : loading ? (
                                        <div className="dashboard-table-message">
                                            <RefreshCw size={18} className="dashboard-spinning" />
                                            <span>Loading inventory...</span>
                                        </div>
                                    ) : displayedLowStock.length > 0 ? (
                                        displayedLowStock.map((item, index) => {
                                            const isOutOfStock = item.quantity <= 0;
                                            const stockPercentage = item.lowStockAt > 0
                                                ? Math.min((item.quantity / item.lowStockAt) * 100, 100)
                                                : 0;

                                            return (
                                                <div
                                                    className={`dashboard-stock-row ${isOutOfStock ? "stock-row-out" : ""}`}
                                                    key={item.id}
                                                >
                                                    <div className="dashboard-stock-item-main">
                                                        <div className="dashboard-stock-item-number">
                                                            {String(index + 1).padStart(2, "0")}
                                                        </div>

                                                        <div className="dashboard-stock-name">
                                                            <strong>{item.name}</strong>
                                                            <span>
                                                                Reorder level: {formatQuantity(item.lowStockAt)} {item.unit}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div className="dashboard-stock-level">
                                                        <div className="dashboard-stock-level-value">
                                                            <strong>
                                                                {formatQuantity(item.quantity)}
                                                            </strong>
                                                            <span>{item.unit}</span>
                                                        </div>

                                                        <div className="dashboard-stock-meter">
                                                            <span
                                                                className={isOutOfStock ? "empty" : ""}
                                                                style={{
                                                                    width: `${stockPercentage}%`
                                                                }}
                                                            />
                                                        </div>
                                                    </div>

                                                    <div className={`dashboard-stock-status ${isOutOfStock ? "out" : "low"}`}>
                                                        <span />
                                                        {isOutOfStock
                                                            ? "Out of stock"
                                                            : "Low stock"}
                                                    </div>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <div className="dashboard-table-empty">
                                            <div className="dashboard-empty-icon">
                                                <CheckCircle2 size={22} />
                                            </div>
                                            <strong>Everything is in good shape</strong>
                                            <span>
                                                No active inventory items currently need restocking.
                                            </span>
                                        </div>
                                    )}
                                </div>

                                <a
                                    href="/inventory/items"
                                    className="dashboard-stock-footer"
                                >
                                    <span>Open inventory management</span>
                                    <ArrowRight size={15} />
                                </a>
                            </div>
                        </article>

                        <article className="dashboard-panel dashboard-menu-panel">
                            <div className="dashboard-menu-header">
                                <div>
                                    <span className="dashboard-panel-eyebrow">
                                        POINT OF SALE
                                    </span>
                                    <h2>Menu availability</h2>
                                    <p>
                                        Manage what customers can order right now.
                                    </p>
                                </div>

                                <div className="dashboard-menu-header-icon">
                                    <Utensils size={19} />
                                </div>
                            </div>

                            <div className="dashboard-menu-summary">
                                <div className="dashboard-menu-summary-top">
                                    <div className="dashboard-menu-summary-primary">
                                        <span>Available for ordering</span>
                                        <strong>
                                            {loading ? "—" : formatNumber(availableCount)}
                                            <small> / {formatNumber(menuItems.length)}</small>
                                        </strong>
                                    </div>

                                    <div className="dashboard-menu-summary-secondary">
                                        <span>Unavailable</span>
                                        <strong>
                                            {loading ? "—" : formatNumber(unavailableCount)}
                                        </strong>
                                    </div>
                                </div>

                                <div className="dashboard-menu-progress">
                                    <div className="dashboard-menu-progress-track">
                                        <span
                                            style={{
                                                width: loading
                                                    ? "0%"
                                                    : `${availabilityPercent}%`
                                            }}
                                        />
                                    </div>
                                    <span>
                                        {loading ? "—" : `${availabilityPercent}%`} menu availability
                                    </span>
                                </div>
                            </div>

                            <div className="dashboard-menu-list-heading">
                                <span>MENU ITEM</span>
                                <span>AVAILABILITY</span>
                            </div>

                            {resourceErrors.menu ? (
                                <div className="dashboard-table-message">
                                    <AlertTriangle size={20} />
                                    <span>Menu information could not be loaded.</span>
                                </div>
                            ) : (
                                <>
                                    {menuError && (
                                        <div className="dashboard-menu-error" role="alert">
                                            <AlertTriangle size={14} />
                                            {menuError}
                                        </div>
                                    )}

                                    <div className="dashboard-menu-list">
                                        {loading ? (
                                            <div className="dashboard-table-message">
                                                <RefreshCw size={18} className="dashboard-spinning" />
                                                <span>Loading menu...</span>
                                            </div>
                                        ) : displayedMenuItems.length > 0 ? (
                                            displayedMenuItems.map((item) => {
                                                const isBusy = busyMenuIds.includes(item.id);

                                                return (
                                                    <div
                                                        className={`dashboard-menu-row ${!item.available ? "menu-row-unavailable" : ""}`}
                                                        key={item.id}
                                                    >
                                                        <div className="dashboard-menu-item-info">
                                                            <strong>{item.name}</strong>
                                                            <span>{item.category}</span>
                                                        </div>

                                                        <div className="dashboard-menu-control">
                                                            <span className={item.available ? "available" : "unavailable"}>
                                                                <span />
                                                                {item.available ? "Available" : "Unavailable"}
                                                            </span>

                                                            <button
                                                                type="button"
                                                                className={`dashboard-toggle ${item.available ? "active" : ""}`}
                                                                role="switch"
                                                                aria-checked={item.available}
                                                                aria-label={`Toggle ${item.name} availability`}
                                                                disabled={isBusy}
                                                                onClick={() => toggleAvailability(item)}
                                                            >
                                                                <span />
                                                            </button>
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        ) : (
                                            <div className="dashboard-table-empty">
                                                <div className="dashboard-empty-icon">
                                                    <Package size={22} />
                                                </div>
                                                <strong>No menu items yet</strong>
                                                <span>
                                                    Your POS menu items will appear here.
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}

                            <a
                                href="/inventory/categories"
                                className="dashboard-menu-footer"
                            >
                                <span>Manage all menu items</span>
                                <ArrowRight size={15} />
                            </a>
                        </article>

                    </section>

                    <footer className="dashboard-footer">
                        <span>CHATABS · INVENTORY MANAGEMENT</span>
                        <span>{dateToday}</span>
                    </footer>

                </div>
            </main>
        </div>
    );
};

export default Dashboard;
