
import { useCallback, useEffect, useMemo, useState } from "react";
import InventoryBar from "../../components/InventoryBar/InventoryBar";
import "../../pages-css/Dashboard.css";
import {
    AlertTriangle,
    ArrowUpRight,
    Bell,
    CheckCircle2,
    Package,
    RefreshCw,
    UtensilsCrossed,
    Wheat,
} from "lucide-react";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const getResponseList = (payload, key) => {
    const result = payload?.[key] ?? payload?.data?.[key] ?? [];
    return Array.isArray(result) ? result : [];
};

const toBoolean = (value, fallback = true) => {
    if (value === undefined || value === null) return fallback;
    if (typeof value === "boolean") return value;
    return !["0", "false", "no", "off", ""].includes(
        String(value).toLowerCase(),
    );
};

const formatDisplayName = (value) =>
    String(value ?? "")
        .toLocaleLowerCase("en-PH")
        .replace(
            /(^|[\s\-\/'&(.])([\p{L}\p{N}])/gu,
            (_, prefix, character) =>
                `${prefix}${character.toLocaleUpperCase("en-PH")}`,
        );

const normalizeInventoryItem = (item) => ({
    id: String(item.id),
    name: item.name || "Unnamed item",
    quantity: Number(
        item.currentStock ?? item.current_stock ?? item.quantity ?? 0,
    ),
    unit: item.unit || "pcs",
    lowStockAt: Number(
        item.reorderLevel ?? item.reorder_level ?? item.lowStockAt ?? 0,
    ),
    image:
        item.imageUrl ??
        item.image_url ??
        item.image ??
        item.photoUrl ??
        item.photo_url ??
        "",
    isActive: toBoolean(item.isActive ?? item.is_active),
});

const normalizeMenuItem = (item) => {
    const isActive = toBoolean(item.isActive ?? item.is_active);
    const isAvailable = toBoolean(
        item.isAvailable ?? item.is_available ?? item.available,
    );

    return {
        id: String(item.id),
        name: item.name || "Unnamed menu item",
        available: isActive && isAvailable,
        isActive,
    };
};

const getItemStatus = (item) => {
    if (item.quantity <= 0) return "Out of Stock";
    if (item.quantity <= item.lowStockAt) return "Low Stock";
    return "In Stock";
};

const getStockPercentage = (item) => {
    if (item.quantity <= 0) return 0;
    if (item.lowStockAt <= 0) return 100;
    return Math.min(Math.round((item.quantity / item.lowStockAt) * 100), 100);
};

const STATUS_ORDER = {
    "Out of Stock": 0,
    "Low Stock": 1,
    "In Stock": 2,
};

const STATUS_CLASS = {
    "Out of Stock": "out",
    "Low Stock": "low",
    "In Stock": "in",
};

const formatNumber = (value) => Number(value || 0).toLocaleString("en-PH");

const formatQuantity = (value) =>
    Number(value || 0).toLocaleString("en-PH", {
        maximumFractionDigits: 3,
    });

const percent = (part, total) =>
    total > 0 ? Math.round((part / total) * 100) : 0;

const formatPercent = (value) => `${Math.round(Number(value) || 0)}%`;

const plural = (count, one, many) =>
    `${formatNumber(count)} ${count === 1 ? one : many}`;

const getGreeting = () => {
    const hour = Number(
        new Intl.DateTimeFormat("en-US", {
            hour: "numeric",
            hourCycle: "h23",
            timeZone: "Asia/Manila",
        }).format(new Date()),
    );

    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
};

const IngredientAvatar = ({ item }) => {
    const [imageFailed, setImageFailed] = useState(false);

    return (
        <span
            className="dashboard-hero-avatar"
            title={formatDisplayName(item.name)}
            aria-label={formatDisplayName(item.name)}
        >
            {item.image && !imageFailed ? (
                <img
                    src={item.image}
                    alt=""
                    onError={() => setImageFailed(true)}
                />
            ) : (
                <Wheat size={17} strokeWidth={1.8} />
            )}
        </span>
    );
};

const Empty = ({ icon: Icon, spin, className, children }) => (
    <div className={className}>
        <Icon size={20} className={spin ? "dashboard-spinning" : ""} />
        <span>{children}</span>
    </div>
);

const Dashboard = () => {
    const [inventoryItems, setInventoryItems] = useState([]);
    const [menuItems, setMenuItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [resourceErrors, setResourceErrors] = useState({
        inventory: "",
        menu: "",
    });

    const loadDashboard = useCallback(async (manual = false) => {
        if (manual) setRefreshing(true);
        else setLoading(true);

        setResourceErrors({ inventory: "", menu: "" });

        const fetchResource = async (endpoint, fallbackMessage) => {
            const response = await fetch(`${API_BASE_URL}${endpoint}`, {
                credentials: "include",
            });

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(payload.message || fallbackMessage);
            }

            return payload;
        };

        const [inventory, menu] = await Promise.allSettled([
            fetchResource(
                "/api/inventory-items",
                "Unable to load inventory items.",
            ),
            fetchResource("/api/menu-items", "Unable to load menu items."),
        ]);

        const errors = { inventory: "", menu: "" };

        if (inventory.status === "fulfilled") {
            setInventoryItems(
                getResponseList(inventory.value, "items").map(
                    normalizeInventoryItem,
                ),
            );
        } else {
            errors.inventory =
                inventory.reason?.message || "Unable to load inventory.";
        }

        if (menu.status === "fulfilled") {
            setMenuItems(
                getResponseList(menu.value, "items").map(normalizeMenuItem),
            );
        } else {
            errors.menu = menu.reason?.message || "Unable to load menu items.";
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
        [inventoryItems],
    );

    const stockCounts = useMemo(
        () =>
            activeInventoryItems.reduce(
                (counts, item) => {
                    const status = getItemStatus(item);

                    if (status === "In Stock") counts.inStock += 1;
                    if (status === "Low Stock") counts.lowStock += 1;
                    if (status === "Out of Stock") counts.outOfStock += 1;

                    return counts;
                },
                { inStock: 0, lowStock: 0, outOfStock: 0 },
            ),
        [activeInventoryItems],
    );

    const lowStockItems = useMemo(
        () =>
            activeInventoryItems
                .filter((item) =>
                    ["Low Stock", "Out of Stock"].includes(getItemStatus(item)),
                )
                .sort(
                    (first, second) =>
                        Number(first.quantity > 0) -
                            Number(second.quantity > 0) ||
                        first.quantity - second.quantity,
                ),
        [activeInventoryItems],
    );

    const displayedRestockItems = lowStockItems.slice(0, 5);
    const heroRestockItems = lowStockItems.slice(0, 3);

    const otherRestockCount = Math.max(
        lowStockItems.length - heroRestockItems.length,
        0,
    );

    const displayedStockItems = useMemo(
        () =>
            [...activeInventoryItems]
                .sort(
                    (first, second) =>
                        STATUS_ORDER[getItemStatus(first)] -
                            STATUS_ORDER[getItemStatus(second)] ||
                        first.name.localeCompare(second.name),
                )
                .slice(0, 5),
        [activeInventoryItems],
    );

    const availableCount = menuItems.filter((item) => item.available).length;
    const unavailableCount = menuItems.length - availableCount;
    const availabilityPercent = percent(availableCount, menuItems.length);

    const attentionRate = percent(
        lowStockItems.length,
        activeInventoryItems.length,
    );

    const stockHealthRate = percent(
        stockCounts.inStock,
        activeInventoryItems.length,
    );

    const urgent = lowStockItems[0];

    const operationalAlerts = useMemo(
        () =>
            [
                stockCounts.outOfStock > 0 && {
                    id: "out-of-stock",
                    type: "critical",
                    title: `${plural(stockCounts.outOfStock, "item is", "items are")} out of stock`,
                    description: "Replenishment needed.",
                },
                stockCounts.lowStock > 0 && {
                    id: "low-stock",
                    type: "warning",
                    title: `${plural(stockCounts.lowStock, "item needs", "items need")} restocking`,
                    description: "Stock has reached its reorder level.",
                },
                unavailableCount > 0 && {
                    id: "menu-unavailable",
                    type: "neutral",
                    title: `${plural(unavailableCount, "menu item is", "menu items are")} unavailable`,
                    description: "Review POS availability.",
                },
            ].filter(Boolean),
        [stockCounts, unavailableCount],
    );

    const invError = resourceErrors.inventory;
    const menuError = resourceErrors.menu;

    const invValue = (value) => (loading || invError ? "—" : value);
    const menuValue = (value) => (loading || menuError ? "—" : value);

    const dateToday = new Intl.DateTimeFormat("en-PH", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "Asia/Manila",
    }).format(new Date());

    const rings = [
        {
            label: "In stock",
            count: stockCounts.inStock,
            tone: "in",
            radius: 72,
        },
        {
            label: "Low stock",
            count: stockCounts.lowStock,
            tone: "low",
            radius: 56,
        },
        {
            label: "Out of stock",
            count: stockCounts.outOfStock,
            tone: "out",
            radius: 40,
        },
    ];

    let hero = {
        title: "Your pantry is stocked",
        text: "Every active ingredient is above its reorder level.",
    };

    if (loading) {
        hero = {
            title: "Checking the pantry",
            text: "Loading your stock levels.",
        };
    } else if (invError) {
        hero = {
            title: "Stock levels unavailable",
            text: "Refresh to try loading your inventory again.",
        };
    } else if (urgent) {
        hero = {
            title: urgent.name,
            text: "This ingredient is at or below its reorder point.",
        };
    } else if (!activeInventoryItems.length) {
        hero = {
            title: "Set up your pantry",
            text: "Add ingredients to start tracking stock.",
        };
    }

    return (
        <div className="inventory-layout inventory-dashboard-layout">
            <InventoryBar />

            <main className="inventory-page inventory-dashboard-page">
                <div className="dashboard-container">
                    <header className="dashboard-topbar">
                        <div className="dashboard-heading">
                            <h1>{getGreeting()}, Mr. Richard 👋</h1>
                            <p>Here’s your kitchen stock today.</p>
                        </div>

                        <div className="dashboard-topbar-actions">
                            <span className="dashboard-date">{dateToday}</span>

                            <button
                                type="button"
                                className="dashboard-refresh"
                                onClick={() => loadDashboard(true)}
                                disabled={loading || refreshing}
                            >
                                <RefreshCw
                                    size={15}
                                    className={
                                        refreshing ? "dashboard-spinning" : ""
                                    }
                                />
                                Refresh
                            </button>
                        </div>
                    </header>

                    {(invError || menuError) && (
                        <div className="dashboard-error-banner" role="alert">
                            <AlertTriangle size={18} />
                            <span>
                                <strong>
                                    Some information didn’t load.
                                </strong>{" "}
                                {invError} {menuError}
                            </span>

                            <button
                                type="button"
                                onClick={() => loadDashboard(true)}
                                disabled={refreshing}
                            >
                                Retry
                            </button>
                        </div>
                    )}

                    <div className="dashboard-overview-grid">
                        <div className="dashboard-overview-main">
                            <section className="dashboard-hero">
                                <div className="dashboard-hero-content">
                                    <span className="dashboard-hero-caption">
                                        {urgent && !loading && !invError
                                            ? "Restock next"
                                            : "Pantry status"}
                                    </span>

                                    <h2>
                                        {urgent && !loading && !invError
                                            ? formatDisplayName(hero.title)
                                            : hero.title}
                                    </h2>

                                    <p>{hero.text}</p>

                                    {urgent && !loading && !invError && (
                                        <div className="dashboard-hero-restock-summary">
                                            <div
                                                className="dashboard-hero-avatar-stack"
                                                role="group"
                                                aria-label="Ingredients needing restocking"
                                            >
                                                {heroRestockItems.map(
                                                    (item) => (
                                                        <IngredientAvatar
                                                            key={item.id}
                                                            item={item}
                                                        />
                                                    ),
                                                )}
                                            </div>

                                            <span className="dashboard-hero-restock-summary-text">
                                                {otherRestockCount > 0
                                                    ? `+${otherRestockCount} other ${otherRestockCount === 1 ? "item" : "items"} need attention`
                                                    : plural(
                                                          lowStockItems.length,
                                                          "ingredient needs restocking",
                                                          "ingredients need restocking",
                                                      )}
                                            </span>
                                        </div>
                                    )}
                                </div>

                                <div className="dashboard-hero-actions">
                                    <a
                                        href="/inventory/categories"
                                        className="dashboard-hero-secondary"
                                    >
                                        <UtensilsCrossed size={15} />
                                        Manage menu
                                    </a>

                                    <a href="/inventory/items">
                                        View inventory
                                        <ArrowUpRight size={15} />
                                    </a>
                                </div>
                            </section>

                            <section className="dashboard-metrics">
                                <article className="dashboard-metric is-featured">
                                    <div className="dashboard-metric-top">
                                        <span>Needs attention</span>
                                        <span className="dashboard-metric-rate is-blue">
                                            {invValue(
                                                formatPercent(attentionRate),
                                            )}
                                        </span>
                                    </div>

                                    <strong className="dashboard-metric-value">
                                        {invValue(
                                            formatNumber(lowStockItems.length),
                                        )}
                                    </strong>

                                    <span className="dashboard-metric-description">
                                        Of active stock items
                                    </span>
                                </article>

                                <article className="dashboard-metric">
                                    <div className="dashboard-metric-top">
                                        <span>Inventory items</span>
                                        <span className="dashboard-metric-rate is-green">
                                            {invValue(
                                                formatPercent(stockHealthRate),
                                            )}
                                        </span>
                                    </div>

                                    <strong className="dashboard-metric-value">
                                        {invValue(
                                            formatNumber(
                                                activeInventoryItems.length,
                                            ),
                                        )}
                                    </strong>

                                    <span className="dashboard-metric-description">
                                        Active stock items
                                    </span>
                                </article>

                                <article className="dashboard-metric">
                                    <div className="dashboard-metric-top">
                                        <span>Available menu</span>
                                        <span className="dashboard-metric-rate is-blue">
                                            {menuValue(
                                                formatPercent(
                                                    availabilityPercent,
                                                ),
                                            )}
                                        </span>
                                    </div>

                                    <strong className="dashboard-metric-value">
                                        {menuValue(
                                            formatNumber(availableCount),
                                        )}
                                    </strong>

                                    <span className="dashboard-metric-description">
                                        Ready for POS
                                    </span>
                                </article>
                            </section>

                            <section className="dashboard-panel dashboard-stock-panel">
                                <div className="dashboard-stock-header">
                                    <h3>Kitchen stock</h3>

                                    {!invError &&
                                        activeInventoryItems.length > 5 && (
                                            <span className="dashboard-stock-count">
                                                Showing 5 of{" "}
                                                {formatNumber(
                                                    activeInventoryItems.length,
                                                )}
                                            </span>
                                        )}
                                </div>

                                {loading ? (
                                    <Empty
                                        className="dashboard-stock-state"
                                        icon={RefreshCw}
                                        spin
                                    >
                                        Loading stock items…
                                    </Empty>
                                ) : invError ? (
                                    <Empty
                                        className="dashboard-stock-state"
                                        icon={AlertTriangle}
                                    >
                                        Inventory data could not be loaded.
                                    </Empty>
                                ) : !displayedStockItems.length ? (
                                    <Empty
                                        className="dashboard-stock-empty"
                                        icon={Package}
                                    >
                                        No stock items yet. Add one to see it
                                        here.
                                    </Empty>
                                ) : (
                                    <div className="dashboard-stock-list">
                                        {displayedStockItems.map((item) => {
                                            const status = getItemStatus(item);

                                            return (
                                                <div
                                                    className={`dashboard-stock-row ${STATUS_CLASS[status]}`}
                                                    key={item.id}
                                                >
                                                    <div className="dashboard-stock-name">
                                                        <strong>
                                                            {formatDisplayName(item.name)}
                                                        </strong>
                                                        <small>
                                                            Reorder at{" "}
                                                            {formatQuantity(
                                                                item.lowStockAt,
                                                            )}{" "}
                                                            {item.unit}
                                                        </small>
                                                    </div>

                                                    <div className="dashboard-stock-level">
                                                        <strong className="dashboard-stock-level-value">
                                                            {formatQuantity(
                                                                item.quantity,
                                                            )}{" "}
                                                            {item.unit}
                                                        </strong>

                                                        <div className="dashboard-stock-meter">
                                                            <span
                                                                style={{
                                                                    width: `${getStockPercentage(item)}%`,
                                                                }}
                                                            />
                                                        </div>
                                                    </div>

                                                    <span className="dashboard-stock-status">
                                                        {status}
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </section>
                        </div>

                        <aside className="dashboard-overview-aside">
                            <section className="dashboard-panel dashboard-notifications-panel">
                                <div className="dashboard-panel-heading">
                                    <h3>Notifications</h3>
                                    <span>
                                        {loading
                                            ? "—"
                                            : plural(
                                                  operationalAlerts.length,
                                                  "alert",
                                                  "alerts",
                                              )}
                                    </span>
                                </div>

                                {loading ? (
                                    <Empty
                                        className="dashboard-aside-loading"
                                        icon={RefreshCw}
                                        spin
                                    >
                                        Checking operations…
                                    </Empty>
                                ) : operationalAlerts.length ? (
                                    <div className="dashboard-alert-list">
                                        {operationalAlerts.map((alert) => (
                                            <div
                                                className={`dashboard-alert-item ${alert.type}`}
                                                key={alert.id}
                                            >
                                                <div className="dashboard-alert-indicator">
                                                    <Bell size={16} />
                                                </div>

                                                <div className="dashboard-alert-copy">
                                                    <strong>
                                                        {alert.title}
                                                    </strong>
                                                    <span>
                                                        {alert.description}
                                                    </span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : invError || menuError ? (
                                    <Empty
                                        className="dashboard-notification-empty"
                                        icon={AlertTriangle}
                                    >
                                        Some information could not be checked.
                                    </Empty>
                                ) : (
                                    <Empty
                                        className="dashboard-notification-empty is-clear"
                                        icon={CheckCircle2}
                                    >
                                        All clear. No issues need attention.
                                    </Empty>
                                )}
                            </section>

                            <section className="dashboard-panel dashboard-health-panel">
                                <div className="dashboard-panel-heading">
                                    <h3>Stock health</h3>
                                </div>

                                <div className="dashboard-health-gauge">
                                    <svg
                                        viewBox="0 0 170 170"
                                        aria-hidden="true"
                                    >
                                        {rings.map((ring) => {
                                            const share =
                                                loading || invError
                                                    ? 0
                                                    : percent(
                                                          ring.count,
                                                          activeInventoryItems.length,
                                                      );

                                            return (
                                                <g
                                                    key={ring.tone}
                                                    transform="rotate(-90 85 85)"
                                                >
                                                    <circle
                                                        className="dashboard-health-track"
                                                        cx="85"
                                                        cy="85"
                                                        r={ring.radius}
                                                    />

                                                    {share > 0 && (
                                                        <circle
                                                            className={`dashboard-health-arc ${ring.tone}`}
                                                            cx="85"
                                                            cy="85"
                                                            r={ring.radius}
                                                            pathLength="100"
                                                            strokeDasharray={`${share} 100`}
                                                        />
                                                    )}
                                                </g>
                                            );
                                        })}
                                    </svg>

                                    <strong>
                                        {invValue(`${stockHealthRate}%`)}
                                    </strong>
                                </div>

                                {rings.map((ring) => (
                                    <div
                                        className={`dashboard-health-legend ${ring.tone}`}
                                        key={ring.tone}
                                    >
                                        <span>{ring.label}</span>
                                        <b>
                                            {invValue(formatNumber(ring.count))}
                                        </b>
                                    </div>
                                ))}
                            </section>

                            <section className="dashboard-panel dashboard-restock-panel">
                                <div className="dashboard-panel-heading">
                                    <h3>Restock list</h3>
                                    <span className="dashboard-restock-count">
                                        {invValue(
                                            formatNumber(lowStockItems.length),
                                        )}
                                    </span>
                                </div>

                                {loading ? (
                                    <Empty
                                        className="dashboard-restock-message"
                                        icon={RefreshCw}
                                        spin
                                    >
                                        Checking stock…
                                    </Empty>
                                ) : invError ? (
                                    <Empty
                                        className="dashboard-restock-message"
                                        icon={AlertTriangle}
                                    >
                                        Unable to check stock levels.
                                    </Empty>
                                ) : !lowStockItems.length ? (
                                    <Empty
                                        className="dashboard-restock-clear"
                                        icon={CheckCircle2}
                                    >
                                        Nothing needs replenishment right now.
                                    </Empty>
                                ) : (
                                    <div className="dashboard-restock-list">
                                        {displayedRestockItems.map(
                                            (item, index) => (
                                                <div
                                                    className="dashboard-restock-item"
                                                    key={item.id}
                                                >
                                                    <span className="dashboard-restock-index">
                                                        {String(
                                                            index + 1,
                                                        ).padStart(2, "0")}
                                                    </span>

                                                    <div className="dashboard-restock-item-copy">
                                                        <strong>
                                                            {formatDisplayName(item.name)}
                                                        </strong>
                                                        <span>
                                                            Reorder at{" "}
                                                            {formatQuantity(
                                                                item.lowStockAt,
                                                            )}{" "}
                                                            {item.unit}
                                                        </span>
                                                    </div>

                                                    <div
                                                        className={`dashboard-restock-quantity ${item.quantity <= 0 ? "out" : ""}`}
                                                    >
                                                        <strong>
                                                            {formatQuantity(
                                                                item.quantity,
                                                            )}
                                                        </strong>
                                                        <span>
                                                            {item.unit} left
                                                        </span>
                                                    </div>
                                                </div>
                                            ),
                                        )}
                                    </div>
                                )}
                            </section>
                        </aside>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default Dashboard;
