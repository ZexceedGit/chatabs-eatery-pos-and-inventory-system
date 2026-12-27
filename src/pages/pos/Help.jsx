
import { useMemo, useState } from "react";
import "../../pages-css/Help.css";
import POSBar from "../../components/POSBar/POSBar";

import {
    Search,
    X,
    BookOpen,
    ShoppingCart,
    CreditCard,
    ChefHat,
    Table2,
    History,
    Wrench,
    CircleHelp,
    ArrowRight,
    Play,
    Lightbulb,
    AlertTriangle,
    ClipboardList,
    ShieldCheck
} from "lucide-react";

const HELP_GUIDES = [
    {
        id: "overview",
        label: "Start here",
        kicker: "POS WORKFLOW",
        title: "Understanding the cashier workflow",
        description:
            "A practical overview of how orders move through the Chatabs POS, from order creation to preparation and transaction review.",
        icon: BookOpen,
        blocks: [
            {
                type: "flow",
                title: "How a normal order moves through the system",
                description:
                    "Each page has a specific role. Follow this sequence during normal operations.",
                items: [
                    {
                        title: "Orders",
                        text:
                            "Choose menu items, customize them, select the order type, and save the order."
                    },
                    {
                        title: "Kitchen",
                        text:
                            "The kitchen checks the ticket, prepares the items, and marks the order as DONE when preparation is complete."
                    },
                    {
                        title: "Tables",
                        text:
                            "Monitor occupied tables, active dine-in orders, and takeout or delivery orders."
                    },
                    {
                        title: "History",
                        text:
                            "Find completed or previous transactions and review their receipt and payment details."
                    }
                ]
            },
            {
                type: "reference",
                title: "Two things to check separately",
                description:
                    "An order's preparation progress and its payment progress are different.",
                items: [
                    {
                        title: "Order status",
                        text:
                            "Shows where the order is in the preparation process: New, Preparing, Ready, Completed, or Cancelled."
                    },
                    {
                        title: "Payment status",
                        text:
                            "Shows whether the customer has paid: Unpaid, Partially Paid, Paid, or Refunded."
                    }
                ]
            },
            {
                type: "steps",
                title: "Navigating the POS",
                description:
                    "Use the main navigation on the left side of the application.",
                items: [
                    {
                        title: "Orders",
                        text:
                            "Start a new customer order and manage its items before saving."
                    },
                    {
                        title: "Tables",
                        text:
                            "Check table availability and monitor active dine-in and off-site orders."
                    },
                    {
                        title: "Kitchen",
                        text:
                            "Check incoming preparation tickets and mark prepared orders as ready."
                    },
                    {
                        title: "History",
                        text:
                            "Review previous transactions, receipts, payment records, and eligible refunds."
                    },
                    {
                        title: "Help",
                        text:
                            "Return to this guide whenever you need instructions."
                    }
                ]
            },
            {
                type: "note",
                tone: "important",
                title: "Remember: Ready does not mean Paid",
                text:
                    "An order can already be marked Ready by the kitchen while its payment is still Unpaid or Partially Paid. Always verify the payment status separately before treating a transaction as settled."
            },
            {
                type: "note",
                tone: "tip",
                title: "Hide or show the main navigation",
                text:
                    "Use the small handle attached to the left edge of the screen to hide or reopen the POS navigation. Hiding it gives the current page more working space."
            }
        ]
    },
    {
        id: "orders",
        label: "Orders",
        kicker: "ORDER ENTRY",
        title: "Creating and managing an order",
        description:
            "The Orders page is where a cashier builds a customer's order, selects its destination, customizes items, and sends the order to the kitchen.",
        icon: ShoppingCart,
        blocks: [
            {
                type: "steps",
                title: "Create a new order",
                description:
                    "Follow these steps before saving an order.",
                items: [
                    {
                        title: "Find a menu item",
                        text:
                            "Browse the menu categories or use the search field to find a product by name. Select a category to narrow the menu."
                    },
                    {
                        title: "Check availability",
                        text:
                            "Menu cards show whether an item is Available or Unavailable. Use the Hide Unavailable option to remove unavailable items from the menu grid while browsing."
                    },
                    {
                        title: "Customize the item",
                        text:
                            "Select an available menu item to open its customization window. Choose from the available shared add-ons and enter item-specific instructions when needed."
                    },
                    {
                        title: "Add it to the cart",
                        text:
                            "Confirm the customization to add the item to Current Order. Repeat these steps for the other products the customer wants."
                    },
                    {
                        title: "Review the cart",
                        text:
                            "Check item names, quantities, selected add-ons, notes, and the displayed total. Use the edit control to change an item's customization, or the remove control to delete that cart line."
                    },
                    {
                        title: "Choose the order type",
                        text:
                            "Select Dine In or Takeout. Dine-in orders require a table selection. Takeout orders do not need a table."
                    },
                    {
                        title: "Enter the customer name",
                        text:
                            "The Customer Name field is optional. Enter a name when provided. Leave it blank for a walk-in customer."
                    },
                    {
                        title: "Save the order",
                        text:
                            "Choose Proceed to Payment or Send to Kitchen, depending on whether you are ready to record payment."
                    }
                ]
            },
            {
                type: "reference",
                title: "The two order actions",
                description:
                    "Both actions save the order and send it to the kitchen queue. The difference is whether checkout opens immediately.",
                items: [
                    {
                        title: "Proceed to Payment",
                        text:
                            "Saves the order and opens the payment window. The order is not considered fully paid until the required payments have been recorded."
                    },
                    {
                        title: "Send to Kitchen",
                        text:
                            "Saves the order and sends it to the kitchen without opening checkout. Payment can be handled separately."
                    },
                    {
                        title: "Clear Order",
                        text:
                            "Removes the items from the current unsaved cart. Review the cart before clearing it."
                    }
                ]
            },
            {
                type: "reference",
                title: "Understanding menu availability",
                description:
                    "An item may be unavailable for more than one reason.",
                items: [
                    {
                        title: "Menu item unavailable",
                        text:
                            "The menu item may have been disabled or marked unavailable by the owner or manager."
                    },
                    {
                        title: "Insufficient ingredients",
                        text:
                            "One or more ingredients required by the item's recipe may not have enough stock. The unavailable-item window can show the affected ingredients and stock details."
                    },
                    {
                        title: "Selected add-on unavailable",
                        text:
                            "An add-on may also require ingredients. Its ingredient requirements are checked along with the menu item's recipe."
                    }
                ]
            },
            {
                type: "note",
                tone: "important",
                title: "About add-ons and extras",
                text:
                    "The POS uses a shared list of add-ons. The available choices are maintained in the system's Add-ons management page rather than being separately configured for every menu item. The add-ons you select are attached to the specific item in the current order."
            },
            {
                type: "note",
                tone: "tip",
                title: "Before sending an order",
                text:
                    "Check the table assignment for dine-in orders, review all item customizations, and make sure the displayed total matches what the customer requested. If the system reports insufficient stock, do not assume the item can still be prepared."
            }
        ]
    },
    {
        id: "payments",
        label: "Payments",
        kicker: "CHECKOUT",
        title: "Recording customer payments",
        description:
            "The payment window records the money received for an order. It supports Cash, GCash, and split payments between multiple guests.",
        icon: CreditCard,
        blocks: [
            {
                type: "reference",
                title: "Available payment methods",
                items: [
                    {
                        title: "Cash",
                        text:
                            "Enter the amount received from the customer. The system calculates the change. Use Exact Amount to fill in the amount due automatically."
                    },
                    {
                        title: "GCash",
                        text:
                            "Select GCash and confirm that the transfer has actually been received before selecting Mark Paid. A reference number may be entered, but it is optional."
                    }
                ]
            },
            {
                type: "steps",
                title: "Record a regular payment",
                items: [
                    {
                        title: "Review the amount due",
                        text:
                            "Check the amount displayed for the customer or guest before recording payment."
                    },
                    {
                        title: "Choose the payment method",
                        text:
                            "Select Cash or GCash, depending on the actual payment received."
                    },
                    {
                        title: "Enter the payment details",
                        text:
                            "For Cash, enter the amount received and check the calculated change. For GCash, verify the transfer and optionally enter its reference number."
                    },
                    {
                        title: "Select Mark Paid",
                        text:
                            "Use this only after confirming that the required amount has been received. The payment is recorded in the order's payment history."
                    },
                    {
                        title: "Check the remaining balance",
                        text:
                            "When other guests or balances remain unpaid, continue recording their payments until the entire order amount has been settled."
                    }
                ]
            },
            {
                type: "steps",
                title: "Split payment between guests",
                description:
                    "Use split payment when multiple guests are sharing one order but paying separately.",
                items: [
                    {
                        title: "Open Split Payment",
                        text:
                            "Expand the split-payment area in the payment window."
                    },
                    {
                        title: "Add guests",
                        text:
                            "Use Add Guest to create another guest payment record."
                    },
                    {
                        title: "Assign the items",
                        text:
                            "Choose the quantities of each order item assigned to the active guest. Make sure all items are assigned before completing the payment."
                    },
                    {
                        title: "Record each guest's payment",
                        text:
                            "Select the guest, choose Cash or GCash, enter the required details, and mark that guest as paid. Repeat for the remaining guests."
                    },
                    {
                        title: "Confirm completion",
                        text:
                            "The order becomes fully paid only after all required guest payments have been recorded and the full order amount has been covered."
                    }
                ]
            },
            {
                type: "reference",
                title: "Payment status meanings",
                items: [
                    {
                        title: "Unpaid",
                        text:
                            "No payment has been recorded for the order."
                    },
                    {
                        title: "Partially Paid",
                        text:
                            "Some payment has been recorded, but an outstanding balance remains."
                    },
                    {
                        title: "Paid",
                        text:
                            "The full order amount has been recorded as paid."
                    },
                    {
                        title: "Refunded",
                        text:
                            "A refund has been recorded for the order."
                    }
                ]
            },
            {
                type: "note",
                tone: "important",
                title: "Never mark an unreceived payment as paid",
                text:
                    "For Cash, verify the amount physically received. For GCash, verify the actual transfer in the receiving account or device. A reference number alone is not proof that money was received."
            }
        ]
    },
    {
        id: "kitchen",
        label: "Kitchen",
        kicker: "PREPARATION QUEUE",
        title: "Using the Kitchen page",
        description:
            "The Kitchen page displays active orders that still need preparation. It helps the kitchen staff check each ticket and move it to Ready when the items are prepared.",
        icon: ChefHat,
        blocks: [
            {
                type: "steps",
                title: "Work with a kitchen ticket",
                items: [
                    {
                        title: "Open the Kitchen page",
                        text:
                            "New orders sent from the Orders page appear in the kitchen queue while they still need preparation."
                    },
                    {
                        title: "Identify the order",
                        text:
                            "Check the order number, order time, order type, and table or destination information shown on the ticket."
                    },
                    {
                        title: "Review every item",
                        text:
                            "Check the item names and quantities. Read the displayed extras and special instructions before preparing the food."
                    },
                    {
                        title: "Prepare the order",
                        text:
                            "Follow the ticket carefully. Make sure the requested add-ons and item-specific instructions are handled correctly."
                    },
                    {
                        title: "Press DONE",
                        text:
                            "After the order is prepared, select DONE. The order is marked Ready and leaves the active preparation queue."
                    }
                ]
            },
            {
                type: "reference",
                title: "What the kitchen ticket tells you",
                items: [
                    {
                        title: "Order information",
                        text:
                            "The ticket identifies which order needs preparation and its destination."
                    },
                    {
                        title: "Item quantities",
                        text:
                            "The quantity indicates how many portions of each menu item must be prepared."
                    },
                    {
                        title: "Extras",
                        text:
                            "Selected add-ons are displayed with the item they belong to."
                    },
                    {
                        title: "Special instructions",
                        text:
                            "Read the notes attached to the relevant item before starting preparation."
                    }
                ]
            },
            {
                type: "note",
                tone: "tip",
                title: "Automatic refresh",
                text:
                    "The Kitchen page checks for new orders automatically about every 12 seconds. Use the Refresh control when you need to check the queue immediately."
            },
            {
                type: "note",
                tone: "important",
                title: "Only press DONE when preparation is complete",
                text:
                    "DONE moves the order to Ready. Do not use it just to remove a ticket from the screen. Once ready, the front-of-house staff can check the order in the active-order monitoring page and coordinate the handoff."
            }
        ]
    },
    {
        id: "tables",
        label: "Tables",
        kicker: "ORDER MONITORING",
        title: "Monitoring tables and off-site orders",
        description:
            "The Tables page gives the cashier an overview of restaurant table availability and active dine-in, takeout, and delivery orders.",
        icon: Table2,
        blocks: [
            {
                type: "reference",
                title: "Understanding table availability",
                items: [
                    {
                        title: "Available",
                        text:
                            "The table is available for a new dine-in order."
                    },
                    {
                        title: "Occupied",
                        text:
                            "The table currently has an active order."
                    },
                    {
                        title: "Reserved",
                        text:
                            "The table is reserved and cannot be assigned to a new order."
                    }
                ]
            },
            {
                type: "steps",
                title: "Review dine-in tables",
                items: [
                    {
                        title: "Check the table overview",
                        text:
                            "The overview summarizes the number of available, occupied, and reserved tables."
                    },
                    {
                        title: "Find the table",
                        text:
                            "Locate the table card you need to review. Its current status and active order information are displayed on the card."
                    },
                    {
                        title: "Review the order",
                        text:
                            "Check the order number, customer and item details, order status, payment status, and total."
                    },
                    {
                        title: "Expand the order list",
                        text:
                            "When a table has several active orders, use View all to reveal the remaining orders. Use Show fewer orders to collapse the list again."
                    }
                ]
            },
            {
                type: "steps",
                title: "Review takeout and delivery orders",
                items: [
                    {
                        title: "Go to Takeout & Delivery",
                        text:
                            "The off-site section displays active orders that are not assigned to a restaurant table."
                    },
                    {
                        title: "Check the destination",
                        text:
                            "Takeout orders are identified for customer pickup. Delivery orders may include delivery details or notes."
                    },
                    {
                        title: "Review the order details",
                        text:
                            "Check the order number, time, items, order status, payment status, and total."
                    }
                ]
            },
            {
                type: "reference",
                title: "Do not confuse these statuses",
                items: [
                    {
                        title: "Table status",
                        text:
                            "Describes the availability of the restaurant table."
                    },
                    {
                        title: "Order status",
                        text:
                            "Describes the order's progress, such as New, Preparing, or Ready."
                    },
                    {
                        title: "Payment status",
                        text:
                            "Shows whether the order has been paid, partially paid, or refunded."
                    }
                ]
            },
            {
                type: "note",
                tone: "tip",
                title: "Refresh when checking recent changes",
                text:
                    "Use the Refresh button to reload the table and active-order information. Check again after an order has been sent to the kitchen or its status has changed."
            },
            {
                type: "note",
                tone: "important",
                title: "Where to create new orders",
                text:
                    "The Tables page is for monitoring. Create new customer orders from the Orders page. The current cashier navigation does not have a separate To Serve page."
            }
        ]
    },
    {
        id: "history",
        label: "History",
        kicker: "TRANSACTION RECORDS",
        title: "Finding and reviewing previous orders",
        description:
            "The History page is the place to look up saved transactions, inspect receipt details, check recorded payments, and process eligible refunds.",
        icon: History,
        blocks: [
            {
                type: "steps",
                title: "Find a transaction",
                items: [
                    {
                        title: "Open History",
                        text:
                            "Select History from the POS navigation to view previous order records."
                    },
                    {
                        title: "Search for the order",
                        text:
                            "Search using the order number, customer name, or other available order details."
                    },
                    {
                        title: "Apply filters",
                        text:
                            "Narrow the records using order type, payment method, payment status, or date range."
                    },
                    {
                        title: "Change the sort order",
                        text:
                            "Use the sorting control to arrange transactions from newest to oldest or oldest to newest."
                    },
                    {
                        title: "Open the order details",
                        text:
                            "Select a transaction row to open its detail drawer and review the receipt information."
                    }
                ]
            },
            {
                type: "reference",
                title: "What to verify in Order Details",
                items: [
                    {
                        title: "Order identity",
                        text:
                            "Confirm the order number, customer name, date, time, order type, and table or channel."
                    },
                    {
                        title: "Order items",
                        text:
                            "Review item names, quantities, prices, selected add-ons, and special instructions where available."
                    },
                    {
                        title: "Totals",
                        text:
                            "Check the subtotal, discount if applicable, and final order total."
                    },
                    {
                        title: "Payments",
                        text:
                            "Review the payment methods and recorded amounts. For split payments, check the individual payment records."
                    }
                ]
            },
            {
                type: "steps",
                title: "Processing a refund",
                items: [
                    {
                        title: "Find and open the paid order",
                        text:
                            "Locate the transaction in History and open its Order Details. Only eligible paid orders can be refunded."
                    },
                    {
                        title: "Confirm the refund",
                        text:
                            "Review the order and refund amount carefully. The current workflow records a full refund rather than a partial refund."
                    },
                    {
                        title: "Provide a reason",
                        text:
                            "Enter a clear refund reason when requested, then review the confirmation before proceeding."
                    },
                    {
                        title: "Verify the updated record",
                        text:
                            "After a successful refund, check that the payment status is Refunded and that the refund details are recorded."
                    }
                ]
            },
            {
                type: "note",
                tone: "important",
                title: "The POS does not automatically return the money",
                text:
                    "Recording a refund updates the transaction records in Chatabs. It does not automatically transfer money through GCash or physically return cash. Make sure the actual money has been returned to the customer before confirming the refund in the system. Avoid submitting a refund more than once."
            }
        ]
    },
    {
        id: "troubleshooting",
        label: "Troubleshooting",
        kicker: "COMMON ISSUES",
        title: "What to do when something goes wrong",
        description:
            "Use these checks before repeating an action or asking the owner or manager for assistance.",
        icon: Wrench,
        blocks: [
            {
                type: "reference",
                title: "Common problems",
                items: [
                    {
                        title: "A menu item is unavailable",
                        text:
                            "Open the unavailable-item message and check the reason. If an ingredient is insufficient, ask the owner or manager to review inventory. Select another available item when appropriate."
                    },
                    {
                        title: "A table cannot be selected",
                        text:
                            "The table may be reserved, inactive, or otherwise unavailable. Refresh the table list and select another available table."
                    },
                    {
                        title: "An order is missing from Kitchen",
                        text:
                            "Check whether the order was saved successfully. Refresh the Kitchen page and confirm that the order has not already been marked Ready or cancelled."
                    },
                    {
                        title: "An order is not visible in Tables",
                        text:
                            "Use Refresh to reload the table and active-order information. Check the order type and current order status."
                    },
                    {
                        title: "A payment cannot be recorded",
                        text:
                            "Check the amount due, cash received, GCash confirmation, and guest item allocations. Read the validation message before trying again."
                    },
                    {
                        title: "A transaction is missing from History",
                        text:
                            "Clear the search and filters, check the selected date range, and try searching by the order number."
                    }
                ]
            },
            {
                type: "steps",
                title: "When an action returns an error",
                items: [
                    {
                        title: "Read the full error message",
                        text:
                            "Check which order, table, item, or payment the message refers to."
                    },
                    {
                        title: "Refresh the relevant page",
                        text:
                            "The record may have changed since the page was opened. Reload its latest status before continuing."
                    },
                    {
                        title: "Check whether the action succeeded",
                        text:
                            "Look for the updated order or payment status before trying the same action again. Avoid duplicate submissions."
                    },
                    {
                        title: "Report the details",
                        text:
                            "If the problem continues, tell the owner or manager the order number, what you were trying to do, and the exact error message."
                    }
                ]
            },
            {
                type: "note",
                tone: "important",
                title: "If the POS cannot connect",
                text:
                    "Check that the cashier device is connected to the restaurant network. Refresh the page after the connection is restored. If the problem continues, ask the owner or manager to check the POS service. Do not repeatedly submit the same order while the connection is uncertain."
            },
            {
                type: "note",
                tone: "tip",
                title: "Protect your cashier account",
                text:
                    "Keep your cashier PIN private. Do not share it with other staff or customers. If you cannot access the cashier pages, ask the owner or manager to verify your account."
            }
        ]
    }
];

const POS_TOURS = [
    {
        id: "orders",
        label: "Orders",
        path: "/cashier/orders",
        icon: ShoppingCart,
        description: "Explore the menu, customize items, build the cart, and choose how an order is sent to the kitchen."
    },
    {
        id: "tables",
        label: "Tables",
        path: "/cashier/tables",
        icon: Table2,
        description: "Understand table availability and review active dine-in, takeout, and delivery orders."
    },
    {
        id: "kitchen",
        label: "Kitchen",
        path: "/cashier/kitchen",
        icon: ChefHat,
        description: "Learn how to review incoming tickets, read item instructions, and mark prepared orders as ready."
    },
    {
        id: "history",
        label: "History",
        path: "/cashier/history",
        icon: History,
        description: "Find previous transactions, use filters, inspect receipts, and understand refund records."
    }
];

const getGuideSearchText = (guide) => {
    const blockText = guide.blocks.map((block) => {
        const itemText = (block.items || [])
            .map((item) => `${item.title} ${item.text}`)
            .join(" ");

        return [
            block.title,
            block.description,
            block.text,
            itemText
        ].filter(Boolean).join(" ");
    }).join(" ");

    return [
        guide.label,
        guide.kicker,
        guide.title,
        guide.description,
        blockText
    ].join(" ").toLowerCase();
};

const Help = () => {
    const [activeGuide, setActiveGuide] = useState("overview");
    const [searchQuery, setSearchQuery] = useState("");

    const selectedGuide =
        HELP_GUIDES.find((guide) => guide.id === activeGuide) ||
        HELP_GUIDES[0];

    const searchResults = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        if (!query) return [];

        return HELP_GUIDES.flatMap((guide) => {
            const results = [];

            const guideIntro = [
                guide.label,
                guide.title,
                guide.description
            ].join(" ").toLowerCase();

            if (guideIntro.includes(query)) {
                results.push({
                    id: `${guide.id}-intro`,
                    guideId: guide.id,
                    guideLabel: guide.label,
                    title: guide.title,
                    text: guide.description
                });
            }

            guide.blocks.forEach((block, blockIndex) => {
                const blockText = [
                    block.title,
                    block.description,
                    block.text
                ].filter(Boolean).join(" ").toLowerCase();

                if (blockText.includes(query)) {
                    results.push({
                        id: `${guide.id}-block-${blockIndex}`,
                        guideId: guide.id,
                        guideLabel: guide.label,
                        title: block.title,
                        text: block.description || block.text || guide.description
                    });
                }

                (block.items || []).forEach((item, itemIndex) => {
                    const itemText = [
                        item.title,
                        item.text
                    ].join(" ").toLowerCase();

                    if (itemText.includes(query)) {
                        results.push({
                            id: `${guide.id}-item-${blockIndex}-${itemIndex}`,
                            guideId: guide.id,
                            guideLabel: guide.label,
                            title: item.title,
                            text: item.text
                        });
                    }
                });
            });

            return results;
        }).slice(0, 20);
    }, [searchQuery]);

    const handleSearchChange = (value) => {
        setSearchQuery(value);
    };

    const openGuide = (guideId) => {
        setActiveGuide(guideId);
        setSearchQuery("");
    };

    const startTour = (tour) => {
        const destination = new URL(tour.path, window.location.origin);
        destination.searchParams.set("tour", tour.id);
        window.location.assign(destination.toString());
    };

    const renderBlock = (block, index) => {
        if (block.type === "note") {
            const NoteIcon =
                block.tone === "important" ? AlertTriangle : Lightbulb;

            return (
                <div
                    className={`pos-help-note pos-help-note-${block.tone || "tip"}`}
                    key={`${block.title}-${index}`}
                >
                    <div className="pos-help-note-icon">
                        <NoteIcon size={17} />
                    </div>

                    <div>
                        <strong>{block.title}</strong>
                        <p>{block.text}</p>
                    </div>
                </div>
            );
        }

        if (block.type === "flow") {
            return (
                <section
                    className="pos-help-guide-section"
                    key={`${block.title}-${index}`}
                >
                    <div className="pos-help-section-heading">
                        <div>
                            <h3>{block.title}</h3>
                            {block.description && <p>{block.description}</p>}
                        </div>
                    </div>

                    <div className="pos-help-flow-grid">
                        {block.items.map((item, itemIndex) => (
                            <article
                                className="pos-help-flow-card"
                                key={item.title}
                            >
                                <span className="pos-help-step-number">
                                    0{itemIndex + 1}
                                </span>

                                <h4>{item.title}</h4>
                                <p>{item.text}</p>

                                {itemIndex < block.items.length - 1 && (
                                    <ArrowRight
                                        className="pos-help-flow-arrow"
                                        size={16}
                                    />
                                )}
                            </article>
                        ))}
                    </div>
                </section>
            );
        }

        if (block.type === "steps") {
            return (
                <section
                    className="pos-help-guide-section"
                    key={`${block.title}-${index}`}
                >
                    <div className="pos-help-section-heading">
                        <div>
                            <h3>{block.title}</h3>
                            {block.description && <p>{block.description}</p>}
                        </div>
                    </div>

                    <div className="pos-help-steps-list">
                        {block.items.map((item, itemIndex) => (
                            <article
                                className="pos-help-step"
                                key={item.title}
                            >
                                <span className="pos-help-step-number">
                                    {String(itemIndex + 1).padStart(2, "0")}
                                </span>

                                <div>
                                    <h4>{item.title}</h4>
                                    <p>{item.text}</p>
                                </div>
                            </article>
                        ))}
                    </div>
                </section>
            );
        }

        return (
            <section
                className="pos-help-guide-section"
                key={`${block.title}-${index}`}
            >
                <div className="pos-help-section-heading">
                    <div>
                        <h3>{block.title}</h3>
                        {block.description && <p>{block.description}</p>}
                    </div>
                </div>

                <div className="pos-help-reference-grid">
                    {block.items.map((item) => (
                        <article
                            className="pos-help-reference-item"
                            key={item.title}
                        >
                            <h4>{item.title}</h4>
                            <p>{item.text}</p>
                        </article>
                    ))}
                </div>
            </section>
        );
    };

    const GuideIcon = selectedGuide.icon;

    return (
        <div className="pos-help-layout">
            <POSBar />

            <main className="pos-help-page">
                <header className="pos-help-header">
                    <div className="pos-help-heading">
                        <span className="pos-help-eyebrow">
                            CHATABS POS · STAFF GUIDE
                        </span>

                        <h1>Help & Guides</h1>

                        <p>
                            Learn how to use each cashier page and handle
                            everyday POS tasks.
                        </p>
                    </div>

                    <label className="pos-help-search">
                        <Search size={17} />

                        <input
                            type="search"
                            value={searchQuery}
                            onChange={(event) =>
                                handleSearchChange(event.target.value)
                            }
                            placeholder="Search the user guide..."
                            aria-label="Search the user guide"
                        />

                        {searchQuery && (
                            <button
                                type="button"
                                className="pos-help-clear-search"
                                onClick={() => handleSearchChange("")}
                                aria-label="Clear search"
                            >
                                <X size={16} />
                            </button>
                        )}
                    </label>
                </header>

                {!searchQuery.trim() && (
                    <section className="pos-help-tour-library">
                        <div className="pos-help-tour-heading">
                            <div>
                                <span className="pos-help-content-kicker">
                                    INTERACTIVE WALKTHROUGHS
                                </span>
                                <h2>Explore the POS, step by step</h2>
                                <p>
                                    Choose a page to see its main controls and how each part is used.
                                </p>
                            </div>

                            <span className="pos-help-tour-count">4 PAGE TOURS</span>
                        </div>

                        <div className="pos-help-tour-grid">
                            {POS_TOURS.map((tour) => {
                                const Icon = tour.icon;

                                return (
                                    <article className="pos-help-tour-card" key={tour.id}>
                                        <div className="pos-help-tour-card-top">
                                            <div className="pos-help-tour-icon">
                                                <Icon size={18} />
                                            </div>
                                            <span>POS PAGE</span>
                                        </div>

                                        <h3>{tour.label}</h3>
                                        <p>{tour.description}</p>

                                        <button
                                            type="button"
                                            className="pos-help-tour-start"
                                            onClick={() => startTour(tour)}
                                        >
                                            <Play size={13} fill="currentColor" />
                                            Start tour
                                            <ArrowRight size={14} />
                                        </button>
                                    </article>
                                );
                            })}
                        </div>

                        <div className="pos-help-tour-footnote">
                            <Lightbulb size={15} />
                            <span>
                                Tours only highlight and explain the interface. They do not create orders or change transaction records.
                            </span>
                        </div>
                    </section>
                )}

                <div className="pos-help-workspace">
                    <aside className="pos-help-sidebar">
                        <div className="pos-help-sidebar-heading">
                            <span>GUIDE CONTENT</span>
                        </div>

                        <nav
                            className="pos-help-topic-list"
                            aria-label="Help guide sections"
                        >
                            {HELP_GUIDES.map((guide) => {
                                const Icon = guide.icon;
                                const isActive =
                                    activeGuide === guide.id &&
                                    !searchQuery.trim();

                                return (
                                    <button
                                        type="button"
                                        key={guide.id}
                                        className={`pos-help-topic ${
                                            isActive ? "active" : ""
                                        }`}
                                        onClick={() => openGuide(guide.id)}
                                        aria-current={
                                            isActive ? "page" : undefined
                                        }
                                    >
                                        <Icon size={17} />

                                        <span>{guide.label}</span>

                                        <ArrowRight
                                            className="pos-help-topic-arrow"
                                            size={14}
                                        />
                                    </button>
                                );
                            })}
                        </nav>

                        <div className="pos-help-sidebar-note">
                            <ShieldCheck size={18} />

                            <div>
                                <strong>Cashier reminder</strong>
                                <p>
                                    Verify order details and actual payments
                                    before confirming important actions.
                                </p>
                            </div>
                        </div>
                    </aside>

                    <section className="pos-help-main">
                        {searchQuery.trim() ? (
                            <div className="pos-help-search-view">
                                <div className="pos-help-results-header">
                                    <div>
                                        <span className="pos-help-content-kicker">
                                            GUIDE SEARCH
                                        </span>

                                        <h2>Search results</h2>

                                        <p>
                                            Results for "{searchQuery.trim()}"
                                        </p>
                                    </div>

                                    <span className="pos-help-results-count">
                                        {searchResults.length}{" "}
                                        {searchResults.length === 1
                                            ? "MATCH"
                                            : "MATCHES"}
                                    </span>
                                </div>

                                {searchResults.length > 0 ? (
                                    <div className="pos-help-search-results">
                                        {searchResults.map((result) => (
                                            <button
                                                type="button"
                                                className="pos-help-search-result"
                                                key={result.id}
                                                onClick={() =>
                                                    openGuide(result.guideId)
                                                }
                                            >
                                                <span className="pos-help-result-category">
                                                    {result.guideLabel}
                                                </span>

                                                <strong>{result.title}</strong>

                                                <p>{result.text}</p>

                                                <span className="pos-help-result-action">
                                                    Open guide
                                                    <ArrowRight size={14} />
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="pos-help-empty">
                                        <div className="pos-help-empty-icon">
                                            <Search size={22} />
                                        </div>

                                        <h3>No matching guide found</h3>

                                        <p>
                                            Try another keyword or browse the
                                            guide sections on the left.
                                        </p>

                                        <button
                                            type="button"
                                            onClick={() => handleSearchChange("")}
                                        >
                                            Browse all guides
                                        </button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <article className="pos-help-guide">
                                <header className="pos-help-guide-header">
                                    <div className="pos-help-guide-icon">
                                        <GuideIcon size={22} />
                                    </div>

                                    <div>
                                        <span className="pos-help-content-kicker">
                                            {selectedGuide.kicker}
                                        </span>

                                        <h2>{selectedGuide.title}</h2>

                                        <p>{selectedGuide.description}</p>
                                    </div>
                                </header>

                                <div className="pos-help-guide-content">
                                    {selectedGuide.blocks.map(renderBlock)}
                                </div>

                                <footer className="pos-help-guide-footer">
                                    <ClipboardList size={16} />

                                    <span>
                                        Need another instruction? Choose
                                        another guide section or search above.
                                    </span>
                                </footer>
                            </article>
                        )}
                    </section>
                </div>
            </main>
        </div>
    );
};

export default Help;
