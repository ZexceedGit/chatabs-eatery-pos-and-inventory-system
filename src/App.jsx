import { useEffect, useState } from "react";

import Login from "./pages/auth/Login";
import CashierPin from "./pages/auth/CashierPin";

import Dashboard from "./pages/inventory/Dashboard";
import Stocks from "./pages/inventory/Stocks";
import Categories from "./pages/inventory/Categories";
import MarketList from "./pages/inventory/MarketList";
import Content from "./pages/inventory/Content";
import CustomerReviewsManagement from "./pages/inventory/CustomerReviewsManagement";
import ActivityLog from "./pages/inventory/ActivityLog";

import Order from "./pages/pos/Order";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:3000`;

const normalizePath = (path) => {
  return path.replace(/\/+$/, "") || "/";
};

const inventoryPages = {
  "/inventory/dashboard": {
    component: Dashboard,
  },
  "/inventory/items": {
    component: Stocks,
  },
  "/inventory/categories": {
    component: Categories,
  },
  "/inventory/market-list": {
    component: MarketList,
  },
  "/inventory/content": {
    component: Content,
  },
  "/inventory/reviews": {
    component: CustomerReviewsManagement,
  },
  "/inventory/activity-log": {
    component: ActivityLog,
  },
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
          credentials: "include",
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
          authenticatedUser.role !== "owner" &&
          authenticatedUser.role !== "admin" &&
          authenticatedUser.role !== "cashier"
        ) {
          throw new Error("Invalid account role.");
        }

        let targetPath = path;

        if (authenticatedUser.role === "cashier") {
          targetPath = "/cashier";
        } else if (
          path === "/" ||
          path === "/cashier" ||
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
        ? "/cashier"
        : "/inventory/dashboard";

    window.history.replaceState({}, "", targetPath);
    setCurrentPath(targetPath);
    setAuthStatus("authenticated");
  };

  if (authStatus === "checking") {
    return <div>Checking your session...</div>;
  }

  if (authStatus === "unauthenticated") {
    if (currentPath === "/cashier") {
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
      return <Order />;
    }

    if (user?.role === "owner" || user?.role === "admin") {
      const currentPage =
        inventoryPages[currentPath] ||
        inventoryPages["/inventory/dashboard"];

      const PageComponent = currentPage.component;

      return <PageComponent />;
    }
  }

  return <div>Unable to determine your account access.</div>;
};

export default App;