import { useEffect, useState } from "react";

import Login from "./pages/auth/Login";
import CashierPin from "./pages/auth/CashierPin";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";

import Landing from "./pages/public/Landing";
import ReviewForm from "./pages/public/ReviewForm";
import GalleryExpanded from "./pages/public/GalleryExpanded";
import PublicMenu from "./pages/public/Menu";
import StoryExpanded from "./pages/public/StoryExpanded";
import FeatureArticle from "./pages/public/FeatureArticle";
import ArticlesExpanded from "./pages/public/ArticlesExpanded";

import Dashboard from "./pages/inventory/Dashboard";
import Stocks from "./pages/inventory/Stocks";
import Categories from "./pages/inventory/Categories";
import AddOns from "./pages/inventory/AddOns";
import TablesManagement from "./pages/inventory/TablesManagement";
import MarketList from "./pages/inventory/MarketList";
import Content from "./pages/inventory/Content";
import CustomerReviewsManagement from "./pages/inventory/CustomerReviewsManagement";
import GalleryManagerPage from "./pages/inventory/GalleryManagerPage";
import AccountSettings from "./pages/inventory/AccountSettings";

import Order from "./pages/pos/Order";
import Tables from "./pages/pos/Table";
import Kitchen from "./pages/pos/Kitchen";
import History from "./pages/pos/History";
import Help from "./pages/pos/Help";

import PosGuidedTour from "./components/POSGuidedTour/POSGuidedTour";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const normalizePath = (path) => {
    return path.replace(/\/+$/, "") || "/";
};

const publicPages = {
    "/": Landing,
    "/review": ReviewForm,
    "/menu": PublicMenu,
    "/gallery": GalleryExpanded,
    "/story": StoryExpanded,
    "/article": ArticlesExpanded,
    "/articles": ArticlesExpanded,
    "/features/friendly-ambiance": FeatureArticle,
    "/features/celebrations": FeatureArticle,
    "/features/food": FeatureArticle,
    "/forgot-password": ForgotPassword,
    "/reset-password": ResetPassword
};

const inventoryPages = {
    "/inventory/dashboard": Dashboard,
    "/inventory/items": Stocks,
    "/inventory/categories": Categories,
    "/inventory/add-ons": AddOns,
    "/inventory/tables": TablesManagement,
    "/inventory/market-list": MarketList,
    "/inventory/content": Content,
    "/inventory/reviews": CustomerReviewsManagement,
    "/inventory/gallery": GalleryManagerPage,
    "/inventory/account-settings": AccountSettings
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
            setCurrentPath(normalizePath(window.location.pathname));
        };

        window.addEventListener("popstate", handlePopState);

        return () => {
            window.removeEventListener("popstate", handlePopState);
        };
    }, []);

    useEffect(() => {
        let isMounted = true;

        const checkSession = async () => {
            try {
                const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
                    method: "GET",
                    credentials: "include"
                });

                if (!response.ok) {
                    if (isMounted) {
                        setUser(null);
                        setAuthStatus("unauthenticated");
                    }

                    return;
                }

                const data = await response.json();
                const authenticatedUser = data.user;
                const path = normalizePath(window.location.pathname);

                if (
                    !authenticatedUser ||
                    !["owner", "admin", "cashier"].includes(authenticatedUser.role)
                ) {
                    throw new Error("Invalid account role.");
                }

                let targetPath = path;

                if (publicPages[path]) {
                    targetPath = path;
                } else if (authenticatedUser.role === "cashier") {
                    if (path === "/cashier" || !cashierPages[path]) {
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
                    window.history.replaceState({}, "", targetPath);
                }

                if (isMounted) {
                    setUser(authenticatedUser);
                    setCurrentPath(targetPath);
                    setAuthStatus("authenticated");
                }
            } catch (error) {
                console.error("Session verification failed:", error);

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

        window.history.replaceState({}, "", targetPath);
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
                <CashierPin onLoginSuccess={handleLoginSuccess} />
            );
        }

        return (
            <Login onLoginSuccess={handleLoginSuccess} />
        );
    }

    if (authStatus === "authenticated") {
        if (user?.role === "cashier") {
            const PageComponent =
                cashierPages[currentPath] || Order;

            return (
                <>
                    <PageComponent />
                    <PosGuidedTour />
                </>
            );
        }

        if (user?.role === "owner" || user?.role === "admin") {
            const PageComponent =
                inventoryPages[currentPath] || Dashboard;

            if (currentPath === "/inventory/account-settings") {
                return <PageComponent user={user} />;
            }

            return <PageComponent />;
        }
    }

    return <div>Unable to determine your account access.</div>;
};

export default App;