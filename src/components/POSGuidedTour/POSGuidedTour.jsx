
import { useEffect } from "react";
import { driver } from "driver.js";
import "driver.js/dist/driver.css";
import "./PosGuidedTour.css";

const TOUR_STEPS = {
    orders: [
        [".pos-order-page", "Orders workspace", "This is the order-entry page. The menu is used to choose products, while the order panel is used to build and review the customer's cart.", "bottom"],
        [".pos-menu-toolbar", "Find menu items", "Use the search field and menu controls to narrow the products shown. This helps you find an item without browsing every category.", "bottom"],
        [".pos-menu-categories", "Menu categories", "Choose a category to filter the menu. The product area updates to show items from the selected category.", "bottom"],
        [".pos-products-grid", "Available products", "Select an available product to open its customization window. Unavailable items cannot be added to the cart.", "right"],
        [".pos-order-panel", "Current Order", "Review the cart here. It contains the selected items, quantities, add-ons, customer name, and order total.", "left"],
        [".pos-order-type", "Choose the order type", "Select Dine In or Takeout. Dine-in orders need a table assignment; takeout orders do not.", "left"],
        [".pos-cart-items", "Review cart items", "Check item names, quantities, extras, and instructions before saving. Use the available edit or remove controls when a change is needed.", "left"],
        [".pos-cart-actions", "Save or send the order", "Use the available order actions after checking the cart. Proceed to Payment opens checkout, while Send to Kitchen saves the order without opening checkout.", "top"]
    ],

    tables: [
        [".pos-tables-page", "Tables workspace", "Use this page to monitor table availability and active orders. Start new customer orders from the Orders page.", "bottom"],
        [".pos-tables-header, .pos-serve-header", "Page overview", "The page heading identifies the current order-monitoring view. Use its refresh control to retrieve the latest information.", "bottom"],
        [".pos-tables-header-actions, .pos-serve-header-actions", "Refresh information", "Refresh the page when you need to retrieve the latest table or active-order information.", "left"],
        [".pos-serve-filter-toolbar", "Filter the order list", "Use the order-type filter to focus on the group you need to review.", "bottom"],
        [".pos-serve-tabs", "Order views", "Switch between All, Dine In, and Take Out to narrow the ready orders displayed on this page.", "bottom"],
        [".pos-serve-order-panel, .pos-serve-queue", "Active order details", "Review each order's destination, items, readiness, payment information, and total before coordinating the handoff.", "top"]
    ],

    kitchen: [
        [".pos-kitchen-header", "Kitchen workspace", "This page shows orders that need preparation. Check the header and refresh control when you need to reload the current queue.", "bottom"],
        [".pos-kitchen-refresh", "Refresh the queue", "The kitchen queue updates automatically. Use Refresh to check for new orders immediately.", "left"],
        [".pos-kitchen-filter-toolbar", "Filter the queue", "Use the available queue filters to focus on the order group you need to prepare.", "bottom"],
        [".pos-kitchen-tabs", "Order tabs", "Switch between All, Dine In, and Take Out to narrow the tickets displayed in the preparation queue.", "bottom"],
        [".pos-kitchen-ticket-rail", "Kitchen tickets", "Each ticket contains the order destination, waiting time, item quantities, extras, and special instructions. Review every item before preparation.", "top"],
        [".pos-kitchen-done", "Mark an order as ready", "Press DONE only after the items on that ticket have been fully prepared. This marks the order Ready and removes it from the active preparation queue.", "top"]
    ],

    history: [
        [".pos-history-header", "Transaction history", "History contains saved transactions. Use it to look up previous orders and review recorded payment information.", "bottom"],
        [".pos-history-toolbar", "Search and filters", "Use the toolbar to narrow the transaction list. Clear your search or filters when an expected order is missing.", "bottom"],
        [".pos-history-search", "Search transactions", "Search using an order ID, item, or customer information supported by the page.", "bottom"],
        [".pos-history-filter-options", "Quick filters", "Use the order-type filters to narrow the transaction list to the group you need.", "bottom"],
        [".pos-history-advanced-filters", "Additional filters", "Use the available payment, status, date, and sorting controls to narrow the records further.", "bottom"],
        [".pos-history-table-wrapper", "Transaction records", "Select a transaction row to open its details. Review the order identity, items, totals, and payment information before taking any follow-up action.", "top"],
        [".pos-history-drawer", "Order details and receipt", "The detail drawer presents the selected transaction's receipt information. Refund actions, when available, should only be confirmed after the actual money has been returned to the customer.", "left"]
    ]
};

const PATH_TO_TOUR = {
    "/cashier/orders": "orders",
    "/cashier/tables": "tables",
    "/cashier/kitchen": "kitchen",
    "/cashier/history": "history"
};

const PosGuidedTour = () => {
    useEffect(() => {
        const currentPath =
            window.location.pathname.replace(/\/+$/, "") || "/";

        const params = new URLSearchParams(window.location.search);
        const requestedTour = params.get("tour");

        if (
            !requestedTour ||
            PATH_TO_TOUR[currentPath] !== requestedTour ||
            !TOUR_STEPS[requestedTour]
        ) {
            return undefined;
        }

        let tourInstance;

        const timer = window.setTimeout(() => {
            const currentParams = new URLSearchParams(
                window.location.search
            );

            if (currentParams.get("tour") !== requestedTour) {
                return;
            }

            const steps = TOUR_STEPS[requestedTour].map(
                ([selector, title, description, side]) => ({
                    element: selector,
                    popover: {
                        title,
                        description,
                        side,
                        align: "start"
                    }
                })
            );

            tourInstance = driver({
                showProgress: true,
                progressText: "{{current}} of {{total}}",
                nextBtnText: "Next",
                prevBtnText: "Back",
                doneBtnText: "Finish",
                closeBtnLabel: "Close guided tour",
                overlayOpacity: 0.48,
                stagePadding: 8,
                stageRadius: 8,
                popoverClass: "chatabs-driver-popover",
                steps
            });

            tourInstance.drive();

            currentParams.delete("tour");

            const remainingQuery = currentParams.toString();

            const cleanUrl = `${window.location.pathname}${
                remainingQuery ? `?${remainingQuery}` : ""
            }${window.location.hash}`;

            window.history.replaceState(
                window.history.state,
                "",
                cleanUrl
            );
        }, 700);

        return () => {
            window.clearTimeout(timer);
            tourInstance?.destroy();
        };
    }, []);

    return null;
};

export default PosGuidedTour;
