
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import logo from "../../assets/images/logo.png";
import {
    LayoutDashboard,
    Package,
    Layers3,
    ShoppingBasket,
    FileText,
    MessageSquare,
    Menu,
    X,
    LogOut,
    Image,
    ChevronDown,
    ChevronRight,
    ChevronLeft,
    PlusCircle,
    LoaderCircle,
    Table2
} from "lucide-react";
import "./InventoryBar.css";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const pageRoutes = {
    Dashboard: "/inventory/dashboard",
    Tables: "/inventory/tables",
    Stocks: "/inventory/items",
    Categories: "/inventory/categories",
    "Add-ons": "/inventory/add-ons",
    "Market List": "/inventory/market-list",
    Articles: "/inventory/content",
    Reviews: "/inventory/reviews",
    Gallery: "/inventory/gallery",
    "Account Settings": "/inventory/account-settings"
};

const inventoryItems = [
    { label: "Dashboard", icon: LayoutDashboard },
    { label: "Tables", icon: Table2 },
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

const inventoryBarCollapseStyles = `
    .inventory-bar-slot {
        --inventory-bar-width: 250px;
        position: relative;
        width: var(--inventory-bar-width);
        min-width: var(--inventory-bar-width);
        height: 100vh;
        height: 100dvh;
        flex: 0 0 var(--inventory-bar-width);
        align-self: stretch;
        box-sizing: border-box;
        transition:
            width 0.25s ease,
            min-width 0.25s ease,
            flex-basis 0.25s ease;
    }

    .inventory-bar-slot.is-hidden {
        width: 0;
        min-width: 0;
        flex-basis: 0;
    }

    .inventory-bar-slot .inventory-bar {
        position: fixed;
        top: 0;
        bottom: 0;
        left: 0;
        z-index: 30;
        width: var(--inventory-bar-width);
        min-width: var(--inventory-bar-width);
        height: 100vh;
        height: 100dvh;
        min-height: 0;
        box-sizing: border-box;
        overflow-x: hidden;
        overflow-y: auto;
        overscroll-behavior-y: contain;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: none;
        transition: transform 0.25s ease;
    }

    .inventory-bar-slot .inventory-bar::-webkit-scrollbar {
        display: none;
        width: 0;
        height: 0;
    }

    .inventory-bar-slot .inventory-bar.is-hidden {
        transform: translateX(-100%);
        pointer-events: none;
    }

    .inventory-bar-toggle {
        position: fixed;
        top: 50%;
        left: calc(var(--inventory-bar-width) - 17px);
        z-index: 31;
        width: 34px;
        height: 34px;
        padding: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 1px solid #dededb;
        border-radius: 50%;
        background: #ffffff;
        color: #777777;
        cursor: pointer;
        transform: translateY(-50%);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.11);
        transition:
            left 0.25s ease,
            background 0.18s ease,
            border-color 0.18s ease,
            color 0.18s ease,
            box-shadow 0.18s ease,
            transform 0.18s ease;
    }

    .inventory-bar-toggle svg {
        width: 16px;
        height: 16px;
        flex-shrink: 0;
        stroke-width: 2.2;
    }

    .inventory-bar-toggle:hover {
        background: #fff8e6;
        border-color: #e5d49d;
        color: #816300;
        box-shadow: 0 3px 11px rgba(0, 0, 0, 0.14);
        transform: translateY(-50%) scale(1.07);
    }

    .inventory-bar-toggle:active {
        transform: translateY(-50%) scale(0.94);
    }

    .inventory-bar-toggle:focus-visible {
        outline: 2px solid #d6a400;
        outline-offset: 3px;
    }

    .inventory-bar-toggle.is-hidden {
        left: 10px;
        background: #fff8e6;
        border-color: #e5d49d;
        color: #816300;
    }

    .inventory-bar-toggle.is-hidden:hover {
        background: #fff0c9;
        border-color: #dfc779;
    }

    @media (max-width: 650px) {
        .inventory-bar-slot,
        .inventory-bar-slot.is-hidden {
            position: relative;
            width: 100%;
            min-width: 0;
            max-width: none;
            height: auto;
            min-height: 0;
            flex: 0 0 auto;
            align-self: stretch;
            transition: none;
        }

        .inventory-bar-slot .inventory-bar,
        .inventory-bar-slot .inventory-bar.is-hidden {
            position: sticky;
            top: 0;
            bottom: auto;
            left: auto;
            z-index: 100;
            width: 100%;
            min-width: 0;
            max-width: none;
            height: auto;
            min-height: 0;
            max-height: none;
            flex: none;
            align-self: stretch;
            overflow: visible;
            overflow-x: visible;
            overflow-y: visible;
            overscroll-behavior: auto;
            -webkit-overflow-scrolling: auto;
            scrollbar-width: none;
            transform: none;
            pointer-events: auto;
        }

        .inventory-bar-slot .inventory-bar::-webkit-scrollbar {
            display: none;
            width: 0;
            height: 0;
        }

        .inventory-bar-slot .inventory-bar-content {
            scrollbar-width: none;
        }

        .inventory-bar-slot .inventory-bar-content::-webkit-scrollbar {
            display: none;
            width: 0;
            height: 0;
        }

        .inventory-bar-toggle {
            display: none;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .inventory-bar,
        .inventory-bar-slot,
        .inventory-bar-toggle {
            transition: none;
        }
    }
`;

const logoutModalStyles = `
    .inventory-bar-logout-overlay {
        position: fixed;
        inset: 0;
        z-index: 1200;
        padding: 18px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(20, 20, 20, 0.42);
        backdrop-filter: blur(3px);
        -webkit-backdrop-filter: blur(3px);
        animation: inventory-logout-overlay-in 0.18s ease;
    }

    .inventory-bar-logout-modal {
        position: relative;
        width: 100%;
        max-width: 390px;
        padding: 30px;
        background: #fff;
        border: 1px solid #e8e8e5;
        border-radius: 13px;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.16);
        text-align: center;
        box-sizing: border-box;
        animation: inventory-logout-modal-in 0.2s ease;
    }

    .inventory-bar-logout-close {
        position: absolute;
        top: 12px;
        right: 12px;
        width: 31px;
        height: 31px;
        padding: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 1px solid #e9e9e6;
        border-radius: 7px;
        background: #fff;
        color: #777;
        cursor: pointer;
        transition:
            background 0.15s ease,
            color 0.15s ease;
    }

    .inventory-bar-logout-close:hover:not(:disabled) {
        background: #f5f5f3;
        color: #292929;
    }

    .inventory-bar-logout-icon {
        width: 48px;
        height: 48px;
        margin: 0 auto 17px;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 1px solid #f0dfac;
        border-radius: 50%;
        background: #fff8df;
        color: #987000;
    }

    .inventory-bar-logout-modal h2 {
        margin: 0;
        color: #292929;
        font-size: 17px;
        font-weight: 700;
        letter-spacing: -0.3px;
        line-height: 1.4;
    }

    .inventory-bar-logout-description {
        max-width: 290px;
        margin: 9px auto 22px;
        color: #858585;
        font-size: 12px;
        line-height: 1.6;
    }

    .inventory-bar-logout-error {
        max-width: 290px;
        margin: -9px auto 17px;
        color: #b42318;
        font-size: 11px;
        line-height: 1.5;
    }

    .inventory-bar-logout-actions {
        display: grid;
        grid-template-columns: 1fr 1.3fr;
        gap: 9px;
    }

    .inventory-bar-logout-actions button {
        min-height: 41px;
        padding: 0 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        border-radius: 7px;
        font-family: inherit;
        font-size: 11px;
        font-weight: 650;
        cursor: pointer;
        transition:
            background 0.15s ease,
            border-color 0.15s ease;
    }

    .inventory-bar-logout-cancel {
        border: 1px solid #e1e1de;
        background: #fff;
        color: #666;
    }

    .inventory-bar-logout-cancel:hover:not(:disabled) {
        background: #f6f6f4;
        border-color: #d4d4d0;
    }

    .inventory-bar-logout-submit {
        border: 1px solid #e3ac00;
        background: #ffc107;
        color: #292000;
    }

    .inventory-bar-logout-submit:hover:not(:disabled) {
        border-color: #d49f00;
        background: #f2b600;
    }

    .inventory-bar-logout-actions button:disabled,
    .inventory-bar-logout-close:disabled {
        opacity: 0.65;
        cursor: not-allowed;
    }

    .inventory-bar-logout-spinner {
        animation: inventory-logout-spin 0.8s linear infinite;
    }

    @keyframes inventory-logout-overlay-in {
        from {
            opacity: 0;
        }

        to {
            opacity: 1;
        }
    }

    @keyframes inventory-logout-modal-in {
        from {
            opacity: 0;
            transform: translateY(7px) scale(0.99);
        }

        to {
            opacity: 1;
            transform: translateY(0) scale(1);
        }
    }

    @keyframes inventory-logout-spin {
        to {
            transform: rotate(360deg);
        }
    }

    @media (max-width: 420px) {
        .inventory-bar-logout-modal {
            padding: 27px 20px 21px;
        }

        .inventory-bar-logout-actions {
            grid-template-columns: 1fr 1.2fr;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .inventory-bar-logout-overlay,
        .inventory-bar-logout-modal,
        .inventory-bar-logout-spinner {
            animation: none;
            transition: none;
        }
    }
`;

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
    const sidebarRef = useRef(null);

    const [menuOpen, setMenuOpen] = useState(false);
    const [isBarHidden, setIsBarHidden] = useState(false);
    const [sidebarWidth, setSidebarWidth] = useState(250);

    const [isMobileViewport, setIsMobileViewport] = useState(
        () =>
            typeof window !== "undefined" &&
            window.matchMedia("(max-width: 650px)").matches
    );

    const [webpageManagerOpen, setWebpageManagerOpen] = useState(
        () => websiteItems.some((item) => item.label === activePage)
    );

    const [currentUser, setCurrentUser] = useState(providedUser || null);

    const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [logoutError, setLogoutError] = useState("");

    const sidebarSizingStyle = {
        "--inventory-bar-width": `${sidebarWidth}px`
    };

    const sidebarSlotStyle = {
        ...sidebarSizingStyle,
        ...(isMobileViewport
            ? {
                  width: "100%",
                  minWidth: "0",
                  maxWidth: "none",
                  height: "auto",
                  minHeight: "0",
                  flex: "0 0 auto"
              }
            : {})
    };

    useEffect(() => {
        const mediaQuery = window.matchMedia("(max-width: 650px)");

        const handleViewportChange = (event) => {
            setIsMobileViewport(event.matches);

            if (event.matches) {
                setIsBarHidden(false);
                setMenuOpen(false);
            }
        };

        handleViewportChange(mediaQuery);

        if (mediaQuery.addEventListener) {
            mediaQuery.addEventListener("change", handleViewportChange);
        } else {
            mediaQuery.addListener(handleViewportChange);
        }

        return () => {
            if (mediaQuery.removeEventListener) {
                mediaQuery.removeEventListener("change", handleViewportChange);
            } else {
                mediaQuery.removeListener(handleViewportChange);
            }
        };
    }, []);

    useEffect(() => {
        const sidebar = sidebarRef.current;

        if (!sidebar) return;

        const updateSidebarWidth = () => {
            if (window.matchMedia("(max-width: 650px)").matches) return;

            const width = Math.round(
                sidebar.getBoundingClientRect().width
            );

            if (width > 0) {
                setSidebarWidth((current) =>
                    current === width ? current : width
                );
            }
        };

        updateSidebarWidth();

        let observer;

        if (typeof ResizeObserver !== "undefined") {
            observer = new ResizeObserver(updateSidebarWidth);
            observer.observe(sidebar);
        }

        window.addEventListener("resize", updateSidebarWidth);

        return () => {
            observer?.disconnect();
            window.removeEventListener("resize", updateSidebarWidth);
        };
    }, []);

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

    const isWebsitePageActive = websiteItems.some(
        (item) => item.label === activePage
    );

    const toggleSidebar = () => {
        if (isMobileViewport) return;

        setIsBarHidden((current) => !current);
        setMenuOpen(false);
    };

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

    const openLogoutConfirmation = () => {
        if (isLoggingOut) return;

        setLogoutError("");
        setIsLogoutConfirmOpen(true);
        setMenuOpen(false);
    };

    const closeLogoutConfirmation = () => {
        if (isLoggingOut) return;

        setIsLogoutConfirmOpen(false);
        setLogoutError("");
    };

    useEffect(() => {
        if (!isLogoutConfirmOpen || isLoggingOut) return;

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                closeLogoutConfirmation();
            }
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [isLogoutConfirmOpen, isLoggingOut]);

    const handleLogout = async () => {
        if (isLoggingOut) return;

        setIsLoggingOut(true);
        setLogoutError("");

        try {
            if (onLogout) {
                await onLogout();
                setIsLogoutConfirmOpen(false);
                setIsLoggingOut(false);
                return;
            }

            const response = await fetch(`${API_BASE_URL}/api/auth/logout`, {
                method: "POST",
                credentials: "include"
            });

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || "Unable to log out. Please try again."
                );
            }

            window.location.assign("/login");
        } catch (error) {
            setLogoutError(
                error.message || "Logout failed. Please try again."
            );

            setIsLoggingOut(false);
        }
    };

    const renderNavigation = (items, isSubnavigation = false) =>
        items.map((item) => {
            const Icon = item.icon;

            const active =
                item.label === activePage ||
                (item.label === "Stocks" && activePage === "Items");

            const linkClass = isSubnavigation
                ? "inventory-bar-sublink"
                : "inventory-bar-link";

            return (
                <button
                    type="button"
                    key={item.label}
                    className={`${linkClass} ${active ? "active" : ""}`}
                    aria-current={active ? "page" : undefined}
                    onClick={() => handleNavigation(item.label)}
                >
                    <Icon size={isSubnavigation ? 15 : 18} strokeWidth={1.9} />
                    <span>{item.label}</span>
                </button>
            );
        });

    const renderWebsiteNavigation = () => (
        <div className="inventory-bar-webpage-group">
            <button
                type="button"
                className={`inventory-bar-link inventory-bar-webpage-toggle ${
                    isWebsitePageActive ? "active" : ""
                } ${webpageManagerOpen ? "is-open" : ""}`}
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
                    {renderNavigation(websiteItems, true)}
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
        <>
            <style>{inventoryBarCollapseStyles}</style>

            <div
                className={`inventory-bar-slot ${
                    isBarHidden ? "is-hidden" : ""
                }`}
                style={sidebarSlotStyle}
            >
                <aside
                    ref={sidebarRef}
                    className={`inventory-bar ${
                        menuOpen ? "menu-open" : ""
                    } ${isBarHidden ? "is-hidden" : ""}`}
                >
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
                            {menuOpen ? (
                                <X size={21} />
                            ) : (
                                <Menu size={21} />
                            )}
                        </button>
                    </div>

                    <div
                        className="inventory-bar-content"
                        id="inventory-bar-menu"
                    >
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

                        <div className="inventory-bar-bottom">
                            <div className="inventory-bar-divider" />

                            <button
                                type="button"
                                className={`inventory-bar-user ${
                                    activePage === "Account Settings"
                                        ? "active"
                                        : ""
                                }`}
                                aria-label={`Open account settings for ${displayName}`}
                                aria-current={
                                    activePage === "Account Settings"
                                        ? "page"
                                        : undefined
                                }
                                title="Open account settings"
                                onClick={() =>
                                    handleNavigation("Account Settings")
                                }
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

                                <ChevronRight
                                    size={16}
                                    className="inventory-bar-user-chevron"
                                />
                            </button>

                            <button
                                type="button"
                                className="inventory-bar-logout"
                                onClick={openLogoutConfirmation}
                            >
                                <LogOut size={17} strokeWidth={1.9} />
                                <span>Log Out</span>
                            </button>
                        </div>
                    </div>
                </aside>
            </div>

            <button
                type="button"
                className={`inventory-bar-toggle ${
                    isBarHidden ? "is-hidden" : ""
                }`}
                style={sidebarSizingStyle}
                onClick={toggleSidebar}
                aria-label={
                    isBarHidden
                        ? "Show inventory sidebar"
                        : "Hide inventory sidebar"
                }
                aria-expanded={!isBarHidden}
                title={
                    isBarHidden
                        ? "Show sidebar"
                        : "Hide sidebar"
                }
            >
                {isBarHidden ? (
                    <ChevronRight />
                ) : (
                    <ChevronLeft />
                )}
            </button>

            {isLogoutConfirmOpen && createPortal(
                <>
                    <style>{logoutModalStyles}</style>

                    <div
                        className="inventory-bar-logout-overlay"
                        onMouseDown={(event) => {
                            if (event.target === event.currentTarget) {
                                closeLogoutConfirmation();
                            }
                        }}
                    >
                        <section
                            className="inventory-bar-logout-modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="inventory-bar-logout-title"
                            aria-describedby="inventory-bar-logout-description"
                            aria-busy={isLoggingOut}
                        >
                            <button
                                type="button"
                                className="inventory-bar-logout-close"
                                onClick={closeLogoutConfirmation}
                                disabled={isLoggingOut}
                                aria-label="Close confirmation"
                            >
                                <X size={18} />
                            </button>

                            <div className="inventory-bar-logout-icon">
                                <LogOut size={21} strokeWidth={2} />
                            </div>

                            <h2 id="inventory-bar-logout-title">
                                Log out of your account?
                            </h2>

                            <p
                                className="inventory-bar-logout-description"
                                id="inventory-bar-logout-description"
                            >
                                Are you sure you want to log out? You'll need
                                to sign in again to access the inventory system.
                            </p>

                            {logoutError && (
                                <p
                                    className="inventory-bar-logout-error"
                                    role="alert"
                                >
                                    {logoutError}
                                </p>
                            )}

                            <div className="inventory-bar-logout-actions">
                                <button
                                    type="button"
                                    className="inventory-bar-logout-cancel"
                                    onClick={closeLogoutConfirmation}
                                    disabled={isLoggingOut}
                                    autoFocus
                                >
                                    Cancel
                                </button>

                                <button
                                    type="button"
                                    className="inventory-bar-logout-submit"
                                    onClick={handleLogout}
                                    disabled={isLoggingOut}
                                >
                                    {isLoggingOut ? (
                                        <>
                                            <LoaderCircle
                                                size={15}
                                                className="inventory-bar-logout-spinner"
                                            />
                                            Logging out...
                                        </>
                                    ) : (
                                        <>
                                            <LogOut size={15} />
                                            Confirm Logout
                                        </>
                                    )}
                                </button>
                            </div>
                        </section>
                    </div>
                </>,
                document.body
            )}
        </>
    );
};

export default InventoryBar;
