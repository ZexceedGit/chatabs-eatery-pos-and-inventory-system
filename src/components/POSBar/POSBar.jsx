
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import "./POSBar.css";
import Logo from "../../assets/images/logo.png";

import {
    ShoppingCart,
    Table2,
    ChefHat,
    History,
    CircleHelp,
    LogOut,
    LoaderCircle,
    ChevronLeft,
    ChevronRight,
    Menu,
    X
} from "lucide-react";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const primaryNavigation = [
    {
        name: "Orders",
        icon: ShoppingCart,
        path: "/cashier/orders"
    },
    {
        name: "Tables",
        icon: Table2,
        path: "/cashier/tables"
    },
    {
        name: "Kitchen",
        icon: ChefHat,
        path: "/cashier/kitchen"
    }
];

const secondaryNavigation = [
    {
        name: "History",
        icon: History,
        path: "/cashier/history"
    },
    {
        name: "Help",
        icon: CircleHelp,
        path: "/cashier/help"
    }
];

const logoutModalStyles = `
    .pos-bar-logout-confirm-overlay {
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
        animation: pos-bar-logout-overlay-in 0.18s ease;
    }

    .pos-bar-logout-confirm-modal {
        position: relative;
        width: 100%;
        max-width: 390px;
        padding: 30px;
        background: #fff;
        border: 1px solid #e8e8e5;
        border-radius: 13px;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.16);
        text-align: center;
        animation: pos-bar-logout-modal-in 0.2s ease;
        box-sizing: border-box;
    }

    .pos-bar-logout-confirm-close {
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
        transition: background 0.15s ease, color 0.15s ease;
    }

    .pos-bar-logout-confirm-close:hover:not(:disabled) {
        background: #f5f5f3;
        color: #292929;
    }

    .pos-bar-logout-confirm-icon {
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

    .pos-bar-logout-confirm-modal h2 {
        margin: 0;
        color: #292929;
        font-size: 17px;
        font-weight: 700;
        letter-spacing: -0.3px;
        line-height: 1.4;
    }

    .pos-bar-logout-confirm-description {
        max-width: 290px;
        margin: 9px auto 22px;
        color: #858585;
        font-size: 12px;
        line-height: 1.6;
    }

    .pos-bar-logout-confirm-error {
        max-width: 290px;
        margin: -9px auto 17px;
        color: #b42318;
        font-size: 11px;
        line-height: 1.5;
    }

    .pos-bar-logout-confirm-actions {
        display: grid;
        grid-template-columns: 1fr 1.3fr;
        gap: 9px;
    }

    .pos-bar-logout-confirm-actions button {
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

    .pos-bar-logout-confirm-cancel {
        border: 1px solid #e1e1de;
        background: #fff;
        color: #666;
    }

    .pos-bar-logout-confirm-cancel:hover:not(:disabled) {
        background: #f6f6f4;
        border-color: #d4d4d0;
    }

    .pos-bar-logout-confirm-submit {
        border: 1px solid #e3ac00;
        background: #ffc107;
        color: #292000;
    }

    .pos-bar-logout-confirm-submit:hover:not(:disabled) {
        border-color: #d49f00;
        background: #f2b600;
    }

    .pos-bar-logout-confirm-actions button:disabled,
    .pos-bar-logout-confirm-close:disabled {
        opacity: 0.65;
        cursor: not-allowed;
    }

    .pos-bar-logout-confirm-spinner {
        animation: pos-bar-logout-spin 0.8s linear infinite;
    }

    @keyframes pos-bar-logout-overlay-in {
        from {
            opacity: 0;
        }

        to {
            opacity: 1;
        }
    }

    @keyframes pos-bar-logout-modal-in {
        from {
            opacity: 0;
            transform: translateY(7px) scale(0.99);
        }

        to {
            opacity: 1;
            transform: translateY(0) scale(1);
        }
    }

    @keyframes pos-bar-logout-spin {
        to {
            transform: rotate(360deg);
        }
    }

    @media (max-width: 420px) {
        .pos-bar-logout-confirm-modal {
            padding: 27px 20px 21px;
        }

        .pos-bar-logout-confirm-actions {
            grid-template-columns: 1fr 1.2fr;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .pos-bar-logout-confirm-overlay,
        .pos-bar-logout-confirm-modal,
        .pos-bar-logout-confirm-spinner {
            animation: none;
            transition: none;
        }
    }
`;

const POSBar = () => {
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
    const [logoutError, setLogoutError] = useState("");
    const [menuOpen, setMenuOpen] = useState(false);

    const [isMobileViewport, setIsMobileViewport] = useState(
        () => window.matchMedia("(max-width: 650px)").matches
    );

    const [isHidden, setIsHidden] = useState(() => {
        try {
            return window.localStorage.getItem("chatabs-posbar-hidden") === "true";
        } catch {
            return false;
        }
    });

    const sidebarIsHidden = !isMobileViewport && isHidden;

    const currentPath =
        window.location.pathname.replace(/\/+$/, "") || "/";

    useEffect(() => {
        const mediaQuery = window.matchMedia("(max-width: 650px)");

        const handleViewportChange = (event) => {
            setIsMobileViewport(event.matches);
            setMenuOpen(false);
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

    const handleToggle = () => {
        if (isMobileViewport) return;

        const nextState = !isHidden;

        setIsHidden(nextState);

        try {
            window.localStorage.setItem(
                "chatabs-posbar-hidden",
                String(nextState)
            );
        } catch {
        }
    };

    const handleNavigation = (event, path) => {
        if (
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
        ) {
            return;
        }

        event.preventDefault();
        setMenuOpen(false);

        if (currentPath === path) {
            return;
        }

        window.history.pushState({}, "", path);
        window.dispatchEvent(new PopStateEvent("popstate"));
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
            const response = await fetch(
                `${API_BASE_URL}/api/auth/logout`,
                {
                    method: "POST",
                    credentials: "include"
                }
            );

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || "Unable to log out. Please try again."
                );
            }

            window.location.assign("/cashier");
        } catch (error) {
            setLogoutError(
                error.message || "Logout failed. Please try again."
            );

            setIsLoggingOut(false);
        }
    };

    const renderNavigation = (items) => {
        return items.map((item) => {
            const Icon = item.icon;
            const isActive = currentPath === item.path;

            return (
                <a
                    href={item.path}
                    className={`pos-bar-link ${
                        isActive ? "active" : ""
                    }`}
                    key={item.name}
                    aria-label={item.name}
                    aria-current={isActive ? "page" : undefined}
                    title={item.name}
                    tabIndex={sidebarIsHidden ? -1 : 0}
                    onClick={(event) =>
                        handleNavigation(event, item.path)
                    }
                >
                    <Icon
                        className="pos-bar-icon"
                        strokeWidth={2}
                    />

                    <span className="pos-bar-label">
                        {item.name}
                    </span>
                </a>
            );
        });
    };

    return (
        <>
            <div
                className={`pos-bar-slot ${
                    sidebarIsHidden ? "is-hidden" : ""
                }`}
            >
                <aside
                    id="pos-bar-navigation"
                    className={`pos-bar ${
                        sidebarIsHidden ? "is-hidden" : ""
                    } ${menuOpen ? "menu-open" : ""}`}
                    aria-hidden={sidebarIsHidden}
                >
                    <div className="pos-bar-header">
                        <div className="pos-bar-logo">
                            <img src={Logo} alt="Chatabs" />
                        </div>

                        <button
                            type="button"
                            className="pos-bar-menu-toggle"
                            onClick={() =>
                                setMenuOpen((current) => !current)
                            }
                            aria-label={
                                menuOpen
                                    ? "Close POS navigation"
                                    : "Open POS navigation"
                            }
                            aria-expanded={menuOpen}
                            aria-controls="pos-bar-menu"
                        >
                            {menuOpen ? (
                                <X size={21} />
                            ) : (
                                <Menu size={21} />
                            )}
                        </button>
                    </div>

                    <div
                        className="pos-bar-content"
                        id="pos-bar-menu"
                        aria-hidden={isMobileViewport && !menuOpen}
                    >
                        <nav
                            className="pos-bar-nav pos-bar-nav-primary"
                            aria-label="Main POS navigation"
                        >
                            {renderNavigation(primaryNavigation)}
                        </nav>

                        <div className="pos-bar-divider" />

                        <nav
                            className="pos-bar-nav pos-bar-nav-secondary"
                            aria-label="Records and support"
                        >
                            {renderNavigation(secondaryNavigation)}
                        </nav>

                        <div className="pos-bar-bottom">
                            <div className="pos-bar-divider" />

                            <button
                                type="button"
                                className="pos-bar-logout"
                                onClick={openLogoutConfirmation}
                                disabled={isLoggingOut}
                                title="Log out of cashier account"
                                aria-label="Log out of cashier account"
                                tabIndex={sidebarIsHidden ? -1 : 0}
                            >
                                <LogOut className="pos-bar-logout-icon" />

                                <span>Log Out</span>
                            </button>

                            {logoutError && (
                                <p className="pos-bar-logout-error" role="alert">
                                    {logoutError}
                                </p>
                            )}
                        </div>
                    </div>
                </aside>

                <button
                    type="button"
                    className={`pos-bar-toggle ${
                        sidebarIsHidden ? "is-hidden" : ""
                    }`}
                    onClick={handleToggle}
                    aria-label={
                        sidebarIsHidden
                            ? "Show POS navigation"
                            : "Hide POS navigation"
                    }
                    aria-controls="pos-bar-navigation"
                    aria-expanded={!sidebarIsHidden}
                    title={
                        sidebarIsHidden
                            ? "Show navigation"
                            : "Hide navigation"
                    }
                >
                    {sidebarIsHidden ? (
                        <ChevronRight size={21} strokeWidth={2.5} />
                    ) : (
                        <ChevronLeft size={21} strokeWidth={2.5} />
                    )}
                </button>
            </div>

            {isLogoutConfirmOpen && createPortal(
                <>
                    <style>{logoutModalStyles}</style>

                    <div
                        className="pos-bar-logout-confirm-overlay"
                        onMouseDown={(event) => {
                            if (event.target === event.currentTarget) {
                                closeLogoutConfirmation();
                            }
                        }}
                    >
                        <section
                            className="pos-bar-logout-confirm-modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="pos-bar-logout-confirm-title"
                            aria-describedby="pos-bar-logout-confirm-description"
                            aria-busy={isLoggingOut}
                        >
                            <button
                                type="button"
                                className="pos-bar-logout-confirm-close"
                                onClick={closeLogoutConfirmation}
                                disabled={isLoggingOut}
                                aria-label="Close confirmation"
                            >
                                <X size={18} />
                            </button>

                            <div className="pos-bar-logout-confirm-icon">
                                <LogOut size={21} strokeWidth={2} />
                            </div>

                            <h2 id="pos-bar-logout-confirm-title">
                                Log out of cashier account?
                            </h2>

                            <p
                                className="pos-bar-logout-confirm-description"
                                id="pos-bar-logout-confirm-description"
                            >
                                Are you sure you want to log out? You'll need to
                                sign in again to access the cashier system.
                            </p>

                            {logoutError && (
                                <p
                                    className="pos-bar-logout-confirm-error"
                                    role="alert"
                                >
                                    {logoutError}
                                </p>
                            )}

                            <div className="pos-bar-logout-confirm-actions">
                                <button
                                    type="button"
                                    className="pos-bar-logout-confirm-cancel"
                                    onClick={closeLogoutConfirmation}
                                    disabled={isLoggingOut}
                                    autoFocus
                                >
                                    Cancel
                                </button>

                                <button
                                    type="button"
                                    className="pos-bar-logout-confirm-submit"
                                    onClick={handleLogout}
                                    disabled={isLoggingOut}
                                >
                                    {isLoggingOut ? (
                                        <>
                                            <LoaderCircle
                                                size={15}
                                                className="pos-bar-logout-confirm-spinner"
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

export default POSBar;
