
import { useEffect, useState } from "react";
import logo from "../../assets/images/logo.png";
import {
    LayoutDashboard,
    Package,
    Layers3,
    ShoppingBasket,
    FileText,
    MessageSquare,
    History,
    Menu,
    X,
    LogOut,
    Image,
    ChevronDown,
    PlusCircle
} from "lucide-react";
import "./InventoryBar.css";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const pageRoutes = {
    Dashboard: "/inventory/dashboard",
    Stocks: "/inventory/items",
    Categories: "/inventory/categories",
    "Add-ons": "/inventory/add-ons",
    "Market List": "/inventory/market-list",
    Articles: "/inventory/content",
    Reviews: "/inventory/reviews",
    Gallery: "/inventory/gallery",
    "Activity Log": "/inventory/activity-log",
    "Account Settings": "/inventory/account-settings"
};

const inventoryItems = [
    { label: "Dashboard", icon: LayoutDashboard },
    { label: "Stocks", icon: Package },
    { label: "Categories", icon: Layers3 },
    { label: "Add-ons", icon: PlusCircle },
    { label: "Market List", icon: ShoppingBasket }
];

const websiteItems = [
    { label: "Articles", icon: FileText },
    { label: "Reviews", icon: MessageSquare },
    { label: "Gallery", icon: Image }
];

const systemItems = [
    { label: "Activity Log", icon: History }
];

const getInitials = (name) => {
    if (!name) return "CA";

    return name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0))
        .join("")
        .toUpperCase();
};

const getRoleLabel = (role) => {
    const roles = {
        owner: "Owner",
        admin: "Administrator",
        cashier: "Cashier"
    };

    return roles[role] || "Staff";
};

const InventoryBar = ({
    activePage = "Dashboard",
    onNavigate,
    onLogout,
    user: providedUser
}) => {
    const [menuOpen, setMenuOpen] = useState(false);
    const [webpageManagerOpen, setWebpageManagerOpen] = useState(
        () => websiteItems.some((item) => item.label === activePage)
    );
    const [currentUser, setCurrentUser] = useState(providedUser || null);

    useEffect(() => {
        if (providedUser) {
            setCurrentUser(providedUser);
        }
    }, [providedUser]);

    useEffect(() => {
        if (websiteItems.some((item) => item.label === activePage)) {
            setWebpageManagerOpen(true);
        }
    }, [activePage]);

    useEffect(() => {
        if (providedUser) return;

        let isMounted = true;

        const fetchCurrentUser = async () => {
            try {
                const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
                    credentials: "include"
                });

                if (!response.ok) return;

                const data = await response.json();

                if (isMounted) {
                    setCurrentUser(data.user);
                }
            } catch (error) {
                console.error("Unable to retrieve current user:", error);
            }
        };

        fetchCurrentUser();

        return () => {
            isMounted = false;
        };
    }, [providedUser]);

    const handleNavigation = (page) => {
        setMenuOpen(false);

        if (onNavigate) {
            onNavigate(page);
            return;
        }

        const targetPath = pageRoutes[page];

        if (!targetPath) return;

        if (window.location.pathname !== targetPath) {
            window.history.pushState({}, "", targetPath);
            window.dispatchEvent(new PopStateEvent("popstate"));
        }
    };

    const handleAccountKeyDown = (event) => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            handleNavigation("Account Settings");
        }
    };

    const handleLogout = async () => {
        setMenuOpen(false);

        if (onLogout) {
            onLogout();
            return;
        }

        try {
            await fetch(`${API_BASE_URL}/api/auth/logout`, {
                method: "POST",
                credentials: "include"
            });
        } catch (error) {
            console.error("Logout request failed:", error);
        } finally {
            window.location.assign("/");
        }
    };

    const renderNavigation = (items) =>
        items.map((item) => {
            const Icon = item.icon;
            const active =
                item.label === activePage ||
                (item.label === "Stocks" && activePage === "Items");

            return (
                <button
                    type="button"
                    key={item.label}
                    className={`inventory-bar-link ${active ? "active" : ""}`}
                    aria-current={active ? "page" : undefined}
                    onClick={() => handleNavigation(item.label)}
                >
                    <Icon size={18} strokeWidth={1.9} />
                    <span>{item.label}</span>
                </button>
            );
        });

    const renderWebsiteNavigation = () => (
        <div className="inventory-bar-webpage-group">
            <button
                type="button"
                className={`inventory-bar-link inventory-bar-webpage-toggle ${
                    webpageManagerOpen ||
                    websiteItems.some((item) => item.label === activePage)
                        ? "active"
                        : ""
                }`}
                onClick={() =>
                    setWebpageManagerOpen((current) => !current)
                }
                aria-expanded={webpageManagerOpen}
                aria-controls="inventory-bar-webpage-submenu"
            >
                <FileText size={18} strokeWidth={1.9} />

                <span>Pages</span>

                <ChevronDown
                    size={15}
                    className={`inventory-bar-webpage-chevron ${
                        webpageManagerOpen ? "open" : ""
                    }`}
                />
            </button>

            {webpageManagerOpen && (
                <nav
                    className="inventory-bar-subnavigation"
                    id="inventory-bar-webpage-submenu"
                    aria-label="Website Pages"
                >
                    {renderNavigation(websiteItems)}
                </nav>
            )}
        </div>
    );

    const displayName =
        currentUser?.fullName ||
        currentUser?.username ||
        "Loading account";

    const displayRole = getRoleLabel(currentUser?.role);

    return (
        <aside className={`inventory-bar ${menuOpen ? "menu-open" : ""}`}>
            <div className="inventory-bar-header">
                <div className="inventory-bar-brand">
                    <img src={logo} alt="Chatabs logo" />

                    <div>
                        <h2>CHATABS</h2>
                        <span>INVENTORY SYSTEM</span>
                    </div>
                </div>

                <button
                    type="button"
                    className="inventory-bar-menu-toggle"
                    onClick={() => setMenuOpen((current) => !current)}
                    aria-label={
                        menuOpen
                            ? "Close inventory menu"
                            : "Open inventory menu"
                    }
                    aria-expanded={menuOpen}
                    aria-controls="inventory-bar-menu"
                >
                    {menuOpen ? <X size={21} /> : <Menu size={21} />}
                </button>
            </div>

            <div className="inventory-bar-content" id="inventory-bar-menu">
                <div className="inventory-bar-divider" />

                <div className="inventory-bar-section-label">
                    INVENTORY
                </div>

                <nav className="inventory-bar-navigation">
                    {renderNavigation(inventoryItems)}
                </nav>

                <div className="inventory-bar-divider" />

                <div className="inventory-bar-section-label">
                    WEBSITE CONTENT
                </div>

                <nav className="inventory-bar-navigation">
                    {renderWebsiteNavigation()}
                </nav>

                <div className="inventory-bar-divider" />

                <div className="inventory-bar-section-label">
                    SYSTEM
                </div>

                <nav className="inventory-bar-navigation">
                    {renderNavigation(systemItems)}
                </nav>

                <div className="inventory-bar-bottom">
                    <div
                        className="inventory-bar-user"
                        role="button"
                        tabIndex={0}
                        aria-label={`Open account settings for ${displayName}`}
                        aria-current={
                            activePage === "Account Settings"
                                ? "page"
                                : undefined
                        }
                        title="Open account settings"
                        onClick={() => handleNavigation("Account Settings")}
                        onKeyDown={handleAccountKeyDown}
                        style={{ cursor: "pointer" }}
                    >
                        <div className="inventory-bar-avatar">
                            {getInitials(
                                currentUser?.fullName ||
                                currentUser?.username
                            )}
                        </div>

                        <div className="inventory-bar-user-info">
                            <strong>{displayName}</strong>
                            <span>{displayRole}</span>
                        </div>
                    </div>

                    <button
                        type="button"
                        className="inventory-bar-logout"
                        onClick={handleLogout}
                    >
                        <LogOut size={17} strokeWidth={1.9} />
                        <span>Log Out</span>
                    </button>
                </div>
            </div>
        </aside>
    );
};

export default InventoryBar;
