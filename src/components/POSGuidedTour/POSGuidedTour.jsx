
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
        [".pos-order-panel", "Current Order", "This panel contains the current customer's order. Review the selected products, quantities, add-ons, instructions, and total.", "left"],
        [".pos-order-type", "Choose the order type", "Select Dine In or Takeout. Dine-in orders require a table assignment, while takeout orders do not.", "left"],
        [".pos-customer-name-field", "Customer name (optional)", "Enter the customer's name when one is provided. This field is optional. Leave it empty for a walk-in customer; the system will identify the transaction as Walk-in Customer.", "left"],
        [".pos-table-selection", "Table selection", "For Dine In orders, use this button to open the table selection window. Choose an available table before proceeding. Reserved or unavailable tables cannot be assigned.", "left"],
        [".pos-cart-items", "Review cart items", "Each cart entry displays its product, quantity, selected extras, and instructions. Use the available controls to edit or remove an item.", "left"],
        [".pos-cart-summary", "Order total", "Review the displayed total before proceeding. It reflects the current items and their selected add-ons.", "left"],
        [".pos-checkout-button", "Proceed to Payment", "Select this button when you are ready to save the order and open the payment window. You can then record Cash, GCash, or supported split payments. Opening checkout does not automatically mean the customer has paid.", "top"],
        [".pos-send-kitchen", "Send to Kitchen", "This saves the order and sends it to the kitchen without immediately opening checkout. Payment can be handled separately.", "top"],
        [".pos-clear-order", "Clear Order", "This removes the items from the current unsaved cart. Make sure you no longer need the cart contents before clearing it.", "top"]
    ],

    tables: [
        [".pos-serve-header", "To Serve workspace", "This page displays orders that have already been marked Ready by the kitchen and are waiting to be handed to customers.", "bottom"],
        [".pos-serve-refresh", "Refresh orders", "Use Refresh to retrieve the latest ready orders from the system.", "left"],
        [".pos-serve-filter-toolbar", "Order type filter", "This section lets you focus on a particular service type when checking orders waiting to be served.", "bottom"],
        [".pos-serve-tabs", "Order categories", "Switch between All, Dine In, and Take Out. The numbers indicate how many ready orders belong to each category.", "bottom"],
        [".pos-serve-order-panel", "Ready order list", "Each card represents an order that has finished kitchen preparation and is waiting for customer handoff.", "top"],
        [".pos-serve-destination", "Order destination and customer", "Check whether the order is Dine-In or Off-Site. The destination identifies its table or pickup channel, while the customer name helps identify who should receive it.", "right"],
        [".pos-serve-items", "Order items", "Review the products and their quantities. Make sure the items listed match the order being handed to the customer.", "right"],
        [".pos-serve-meta", "Ready time and payment status", "The Ready At field shows when the order was marked ready. The payment indicator displays the recorded payment status. A ready order is not necessarily paid.", "right"],
        [".pos-serve-total", "Order total", "Check the total amount recorded for the order when reviewing the transaction before handoff.", "right"],
        [".pos-serve-mark-button", "Mark as Served", "Use this button after the order has actually been handed to the customer. It opens a confirmation window. Select Confirm Served only after verifying that the handoff is complete. This action removes the order from the waiting-to-be-served list.", "top"]
    ],

    kitchen: [
        [".pos-kitchen-header", "Kitchen workspace", "This page displays incoming orders that need preparation. Review the active queue before starting work.", "bottom"],
        [".pos-kitchen-refresh", "Refresh the queue", "The kitchen queue checks for incoming orders automatically. Use Refresh to retrieve the latest orders immediately.", "left"],
        [".pos-kitchen-filter-toolbar", "Filter the queue", "Use the available order filters to focus on the orders you need to prepare.", "bottom"],
        [".pos-kitchen-tabs", "Order tabs", "Switch between All, Dine In, and Take Out. Each tab displays the corresponding number of incoming orders.", "bottom"],
        [".pos-kitchen-ticket-label", "Kitchen ticket heading", "Each card represents one customer order that needs preparation. Always check the individual ticket before preparing its items.", "top"],
        [".pos-kitchen-ticket-source", "Order destination", "This identifies the order's service type or destination, such as Dine In or Take Out. Use this information to prepare the order for the correct destination.", "bottom"],
        [".pos-kitchen-ticket-customer", "Customer name", "This identifies the customer associated with the order. It helps distinguish orders, especially when several tickets are displayed together.", "bottom"],
        [".pos-kitchen-ticket-elapsed", "Waiting time", "This displays how long the order has been waiting. Use it to monitor preparation delays and prioritize older orders when appropriate.", "bottom"],
        [".pos-kitchen-ticket-divider", "Order items section", "The ITEMS heading separates the order information from the actual products that need to be prepared.", "bottom"],
        [".pos-kitchen-ticket-items", "List of products", "This area contains every product included in the order. Review all listed items before marking the order as complete.", "top"],
        [".pos-kitchen-ticket-item-row", "Item quantity and name", "Each row identifies a product and its required quantity. Select the row's preparation control to mark an individual item as prepared. You can undo that selection when necessary.", "right"],
        [".pos-kitchen-ticket-instructions", "Extras and special instructions", "This section may contain selected extras, kitchen notes, and special instructions. Follow the instructions attached to the appropriate menu item. Not every item will have additional instructions.", "right"],
        [".pos-kitchen-ticket-bottom", "Ticket completion area", "After reviewing and preparing every item on the ticket, use the completion control at the bottom of the ticket.", "top"],
        [".pos-kitchen-done", "DONE button", "Press DONE only when the entire order has been prepared. The order is marked Ready and leaves the active kitchen preparation queue. It will then appear in the To Serve page.", "top"]
    ],

    history: [
        [".pos-history-header", "Transaction history", "History contains saved transactions. Use this page to look up previous orders and review their recorded payment information.", "bottom"],
        [".pos-history-toolbar", "Search and filters", "Use the toolbar to narrow the transaction list. Clear your search or filters when an expected order is missing.", "bottom"],
        [".pos-history-search", "Search transactions", "Search using an order ID, item name, or customer information supported by the page.", "bottom"],
        [".pos-history-filter-options", "Quick filters", "Use the order-type filters to narrow the transaction list to the group you need.", "bottom"],
        [".pos-history-advanced-filters", "Additional filters", "Use the available payment method, payment status, date range, and sorting controls to narrow the records.", "bottom"],
        [".pos-history-table-wrapper", "Transaction records", "The table displays saved transactions. Each row contains important information such as the order ID, destination, items, total, date, payment method, and payment status.", "top"],
        [".pos-history-table tbody tr", "Open a transaction", "Select any transaction row to open its Order Details drawer. The guided walkthrough will automatically continue when the selected record opens. You can use a suitable transaction for this demonstration.", "top"]
    ]
};

const HISTORY_DETAIL_STEPS = [
    [".pos-history-drawer-header", "Order Details", "This drawer presents the complete information for the transaction you selected. Review the details here without leaving the History page.", "left"],
    [".pos-history-receipt-brand", "Transaction receipt", "This section identifies the restaurant and indicates that the displayed information belongs to an order receipt.", "left"],
    [".pos-history-receipt-order", "Order identification", "Check the order ID and its payment status. Use these details to make sure you are reviewing the correct transaction.", "left"],
    [".pos-history-receipt-meta", "Order information", "This section contains the transaction date, time, order type, and table or channel. Use these details to verify when and where the order was placed.", "left"],
    [".pos-history-receipt-items", "Purchased items", "Review each purchased product, its quantity, individual price, and selected extras. Check that the receipt matches the original order.", "left"],
    [".pos-history-receipt-summary", "Transaction totals", "This section presents the subtotal, applicable discount, and final total. Verify the amounts before addressing a transaction concern.", "left"],
    [".pos-history-receipt-payment", "Payment information", "Review the recorded payment method and payment status. The status shows whether the transaction has been paid or refunded.", "left"]
];

const PATH_TO_TOUR = {
    "/cashier/orders": "orders",
    "/cashier/tables": "tables",
    "/cashier/kitchen": "kitchen",
    "/cashier/history": "history"
};

const createTourSteps = (definitions) => {
    return definitions.map(
        ([selector, title, description, side]) => ({
            element: document.querySelector(selector)
                ? selector
                : undefined,
            popover: {
                title,
                description,
                side,
                align: "start"
            }
        })
    );
};

const createDriver = (definitions) => {
    return driver({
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
        steps: createTourSteps(definitions)
    });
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

        let tourInstance = null;
        let detailTourInstance = null;
        let historyRowClickHandler = null;
        let historyDetailsStarted = false;
        let detailTimer = null;

        const timer = window.setTimeout(() => {
            const currentParams = new URLSearchParams(
                window.location.search
            );

            if (currentParams.get("tour") !== requestedTour) {
                return;
            }

            tourInstance = createDriver(TOUR_STEPS[requestedTour]);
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

            if (requestedTour === "history") {
                historyRowClickHandler = (event) => {
                    if (
                        historyDetailsStarted ||
                        !tourInstance?.isActive()
                    ) {
                        return;
                    }

                    const target =
                        event.target instanceof Element
                            ? event.target
                            : null;

                    const clickedRow = target?.closest(
                        ".pos-history-table tbody tr"
                    );

                    if (!clickedRow) {
                        return;
                    }

                    window.setTimeout(() => {
                        const drawer = document.querySelector(
                            ".pos-history-drawer"
                        );

                        if (!drawer || historyDetailsStarted) {
                            return;
                        }

                        historyDetailsStarted = true;

                        tourInstance?.destroy();

                        detailTimer = window.setTimeout(() => {
                            if (
                                !document.querySelector(
                                    ".pos-history-drawer"
                                )
                            ) {
                                return;
                            }

                            detailTourInstance = createDriver(
                                HISTORY_DETAIL_STEPS
                            );

                            detailTourInstance.drive();
                        }, 300);
                    }, 120);
                };

                document.addEventListener(
                    "click",
                    historyRowClickHandler,
                    true
                );
            }
        }, 700);

        return () => {
            window.clearTimeout(timer);

            if (detailTimer) {
                window.clearTimeout(detailTimer);
            }

            if (historyRowClickHandler) {
                document.removeEventListener(
                    "click",
                    historyRowClickHandler,
                    true
                );
            }

            tourInstance?.destroy();
            detailTourInstance?.destroy();
        };
    }, []);

    return null;
};

export default PosGuidedTour;
