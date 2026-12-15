import { useEffect, useState } from "react";

import Login from "./pages/auth/Login";
import CashierPin from "./pages/auth/CashierPin";

import Landing from "./pages/public/Landing";
import MenuPage from "./pages/public/Menu";
import GalleryExpanded from "./pages/public/GalleryExpanded";
import ReviewForm from "./pages/public/ReviewForm";
import StoryExpanded from "./pages/public/StoryExpanded";
import ArticlesExpanded from "./pages/public/ArticlesExpanded";
import FeatureArticle from "./pages/public/FeatureArticle";

import Dashboard from "./pages/inventory/Dashboard";
import Stocks from "./pages/inventory/Stocks";
import Categories from "./pages/inventory/Categories";
import MarketList from "./pages/inventory/MarketList";
import Content from "./pages/inventory/Content";
import CustomerReviewsManagement from "./pages/inventory/CustomerReviewsManagement";
import ActivityLog from "./pages/inventory/ActivityLog";

import Order from "./pages/pos/Order";
import Tables from "./pages/pos/Table";
import Kitchen from "./pages/pos/Kitchen";
import History from "./pages/pos/History";
import Help from "./pages/pos/Help";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const normalizePath = (path) => {
    return path.replace(/\/+$/, "") || "/";
};

const publicPages = {
    "/": Landing,
    "/menu": MenuPage,
    "/gallery": GalleryExpanded,
    "/review": ReviewForm,
    "/story": StoryExpanded,
    "/articles": ArticlesExpanded,
    "/features/friendly-ambiance": FeatureArticle,
    "/features/celebrations": FeatureArticle,
    "/features/food": FeatureArticle
};

const inventoryPages = {
    "/inventory/dashboard": Dashboard,
    "/inventory/items": Stocks,
    "/inventory/categories": Categories,
    "/inventory/market-list": MarketList,
    "/inventory/content": Content,
    "/inventory/reviews": CustomerReviewsManagement,
    "/inventory/activity-log": ActivityLog
};

const cashierPages = {
    "/cashier/orders": Order,
    "/cashier/tables": Tables,
    "/cashier/kitchen": Kitchen,
    "/cashier/history": History,
    "/cashier/help": Help
};

const App = () => {
    const [currentPath, setCurrentPath] = useState(
        normalizePath(window.location.pathname)
    );

    const [authStatus, setAuthStatus] = useState("checking");
    const [user, setUser] = useState(null);

    useEffect(() => {
        const handlePopState = () => {
            setCurrentPath(
                normalizePath(window.location.pathname)
            );
        };

        window.addEventListener("popstate", handlePopState);

        return () => {
            window.removeEventListener("popstate", handlePopState);
        };
    }, []);

    useEffect(() => {
        let isMounted = true;

        const checkSession = async () => {
            const path = normalizePath(window.location.pathname);

            if (publicPages[path]) {
                setAuthStatus("public");
                return;
            }

            try {
                const response = await fetch(
                    `${API_BASE_URL}/api/auth/me`,
                    {
                        method: "GET",
                        credentials: "include"
                    }
                );

                if (!response.ok) {
                    if (isMounted) {
                        setUser(null);
                        setAuthStatus("unauthenticated");
                    }

                    return;
                }

                const data = await response.json();
                const authenticatedUser = data.user;

                if (
                    !authenticatedUser ||
                    !["owner", "admin", "cashier"].includes(
                        authenticatedUser.role
                    )
                ) {
                    throw new Error("Invalid account role.");
                }

                let targetPath = path;

                if (authenticatedUser.role === "cashier") {
                    if (
                        path === "/cashier" ||
                        !cashierPages[path]
                    ) {
                        targetPath = "/cashier/orders";
                    }
                } else if (
                    path === "/" ||
                    path.startsWith("/cashier") ||
                    !inventoryPages[path]
                ) {
                    targetPath = "/inventory/dashboard";
                }

                if (targetPath !== path) {
                    window.history.replaceState(
                        {},
                        "",
                        targetPath
                    );
                }

                if (isMounted) {
                    setUser(authenticatedUser);
                    setCurrentPath(targetPath);
                    setAuthStatus("authenticated");
                }
            } catch (error) {
                console.error(
                    "Session verification failed:",
                    error
                );

                if (isMounted) {
                    setUser(null);
                    setAuthStatus("unauthenticated");
                }
            }
        };

        checkSession();

        return () => {
            isMounted = false;
        };
    }, []);

    const handleLoginSuccess = (authenticatedUser) => {
        setUser(authenticatedUser);

        const targetPath =
            authenticatedUser.role === "cashier"
                ? "/cashier/orders"
                : "/inventory/dashboard";

        window.history.replaceState(
            {},
            "",
            targetPath
        );

        setCurrentPath(targetPath);
        setAuthStatus("authenticated");
    };

    const PublicPageComponent = publicPages[currentPath];

    if (PublicPageComponent) {
        return <PublicPageComponent />;
    }

    if (authStatus === "checking") {
        return <div>Checking your session...</div>;
    }

    if (authStatus === "unauthenticated") {
        if (
            currentPath === "/cashier" ||
            currentPath.startsWith("/cashier/")
        ) {
            return (
                <CashierPin
                    onLoginSuccess={handleLoginSuccess}
                />
            );
        }

        return (
            <Login
                onLoginSuccess={handleLoginSuccess}
            />
        );
    }

    if (authStatus === "authenticated") {
        if (user?.role === "cashier") {
            const PageComponent =
                cashierPages[currentPath] || Order;

            return <PageComponent />;
        }

        if (
            user?.role === "owner" ||
            user?.role === "admin"
        ) {
            const PageComponent =
                inventoryPages[currentPath] || Dashboard;

            return <PageComponent />;
        }
    }

    return (
        <div>
            Unable to determine your account access.
        </div>
    );
};

export default App;