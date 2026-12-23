
import { useState } from "react";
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
    ChevronRight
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

const POSBar = () => {
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [logoutError, setLogoutError] = useState("");

    const [isHidden, setIsHidden] = useState(() => {
        try {
            return window.localStorage.getItem("chatabs-posbar-hidden") === "true";
        } catch {
            return false;
        }
    });

    const currentPath =
        window.location.pathname.replace(/\/+$/, "") || "/";

    const handleToggle = () => {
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

        if (currentPath === path) {
            return;
        }

        window.history.pushState({}, "", path);
        window.dispatchEvent(new PopStateEvent("popstate"));
    };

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
                    tabIndex={isHidden ? -1 : 0}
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
        <div
            className={`pos-bar-slot ${
                isHidden ? "is-hidden" : ""
            }`}
        >
            <aside
                id="pos-bar-navigation"
                className={`pos-bar ${
                    isHidden ? "is-hidden" : ""
                }`}
                aria-hidden={isHidden}
            >
                <div className="pos-bar-logo">
                    <img src={Logo} alt="Chatabs" />
                </div>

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
                        onClick={handleLogout}
                        disabled={isLoggingOut}
                        title="Log out of cashier account"
                        aria-label="Log out of cashier account"
                        tabIndex={isHidden ? -1 : 0}
                    >
                        {isLoggingOut ? (
                            <LoaderCircle
                                className="pos-bar-logout-icon spinning"
                            />
                        ) : (
                            <LogOut
                                className="pos-bar-logout-icon"
                            />
                        )}

                        <span>
                            {isLoggingOut ? "Logging out" : "Log Out"}
                        </span>
                    </button>

                    {logoutError && (
                        <span
                            className="pos-bar-logout-error"
                            role="alert"
                        >
                            {logoutError}
                        </span>
                    )}
                </div>
            </aside>

            <button
                type="button"
                className={`pos-bar-toggle ${
                    isHidden ? "is-hidden" : ""
                }`}
                onClick={handleToggle}
                aria-label={
                    isHidden
                        ? "Show POS navigation"
                        : "Hide POS navigation"
                }
                aria-controls="pos-bar-navigation"
                aria-expanded={!isHidden}
                title={
                    isHidden
                        ? "Show navigation"
                        : "Hide navigation"
                }
            >
                {isHidden ? (
                    <ChevronRight size={21} strokeWidth={2.5} />
                ) : (
                    <ChevronLeft size={21} strokeWidth={2.5} />
                )}
            </button>
        </div>
    );
};

export default POSBar;
