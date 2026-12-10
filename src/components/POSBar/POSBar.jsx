
import "./POSBar.css";
import Logo from "../../assets/images/logo.png";

import {
    ShoppingCart,
    Table2,
    ChefHat,
    History,
    CircleHelp
} from "lucide-react";

const POSBar = () => {
    const navigation = [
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
        },
        {
            name: "History",
            icon: History,
            path: "/cashier/history"
        },
        {
            name: "Help",
            icon: CircleHelp,
            path: null
        }
    ];

    const currentPath = window.location.pathname.replace(/\/+$/, "") || "/";

    const handleNavigation = (event, path) => {
        if (
            !path ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
        ) {
            if (!path) {
                event.preventDefault();
            }

            return;
        }

        event.preventDefault();

        if (currentPath === path) {
            return;
        }

        window.history.pushState({}, "", path);
        window.dispatchEvent(new PopStateEvent("popstate"));
    };

    return (
        <aside className="pos-bar">
            <div className="pos-bar-logo">
                <img src={Logo} alt="Chatabs" />
            </div>

            <nav className="pos-bar-nav">
                {navigation.map((item) => {
                    const Icon = item.icon;
                    const isActive = currentPath === item.path;

                    return (
                        <a
                            href={item.path || "#"}
                            className={`pos-bar-link ${
                                isActive ? "active" : ""
                            } ${!item.path ? "disabled" : ""}`}
                            key={item.name}
                            aria-current={isActive ? "page" : undefined}
                            aria-disabled={!item.path}
                            title={
                                item.path
                                    ? item.name
                                    : "Help page is not connected yet"
                            }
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
                })}
            </nav>
        </aside>
    );
};

export default POSBar;
