import { useMemo, useState } from "react";
import "../../pages-css/Help.css";
import POSBar from "../../components/POSBar/POSBar";

import {
    Search,
    ChevronDown,
    ClipboardList,
    CreditCard,
    ChefHat,
    Utensils,
    ReceiptText,
    Wrench,
    ShieldCheck,
    CircleHelp
} from "lucide-react";

const HELP_SECTIONS = [
    {
        id: "getting-started",
        label: "Getting started",
        description: "Learn the basics of using the Chatabs POS.",
        icon: ClipboardList,
        questions: [
            {
                id: "start-order",
                question: "How do I create a new order?",
                answer: "Open the Orders page and add the customer's selected menu items. Review the quantities and available extras for each item, choose the order type, and check the order details before proceeding. For dine-in orders, assign a table. Takeout and delivery orders do not need a table assignment."
            },
            {
                id: "item-extras",
                question: "Can different menu items have different extras?",
                answer: "Yes. Extras are configured for individual menu items. When adding an item to an order, choose from the extras available for that particular item. Some menu items may not have extras."
            },
            {
                id: "order-types",
                question: "What are the available order types?",
                answer: "The POS supports dine-in, takeout, and delivery orders. Dine-in orders are associated with a restaurant table, while takeout and delivery orders are handled as off-site orders."
            }
        ]
    },
    {
        id: "payments",
        label: "Payments",
        description: "Understand payment records and payment statuses.",
        icon: CreditCard,
        questions: [
            {
                id: "payment-status",
                question: "What do the payment statuses mean?",
                answer: "Paid means the full order amount has been recorded. Partially paid means a payment has been recorded but a remaining balance is still due. Unpaid means no payment has been recorded for the order."
            },
            {
                id: "payment-methods",
                question: "Which payment methods are supported?",
                answer: "The system supports Cash, GCash, Card, and Other as payment method records. Make sure the selected method matches the payment received from the customer."
            },
            {
                id: "partial-payment",
                question: "What should I do when a customer pays only part of the total?",
                answer: "Record the amount actually received using the payment workflow. The order should remain partially paid while a balance is outstanding. Do not treat the order as fully paid until the entire amount has been recorded."
            }
        ]
    },
    {
        id: "kitchen",
        label: "Kitchen",
        description: "Understand how orders move through kitchen preparation.",
        icon: ChefHat,
        questions: [
            {
                id: "kitchen-orders",
                question: "Which orders appear on the Kitchen page?",
                answer: "The Kitchen page displays orders that still need kitchen attention. New orders are waiting to be prepared, while orders being worked on remain visible until they are marked ready."
            },
            {
                id: "kitchen-done",
                question: "What happens when the kitchen presses DONE?",
                answer: "The order is marked as ready for front-of-house staff. It then becomes available in the To Serve list so the server can identify its destination and deliver it."
            },
            {
                id: "kitchen-notes",
                question: "Where can I see item extras and kitchen notes?",
                answer: "Check the individual order items on the Kitchen page. Configured extras and kitchen instructions are shown with the item they belong to."
            }
        ]
    },
    {
        id: "serving",
        label: "Tables & serving",
        description: "Find ready orders and keep the serving queue organized.",
        icon: Utensils,
        questions: [
            {
                id: "to-serve-list",
                question: "What appears on the To Serve page?",
                answer: "The To Serve page lists orders marked ready by the kitchen. It includes dine-in destinations such as table numbers, as well as takeout and delivery orders. You can check the items, ready time, payment status, and order total before serving."
            },
            {
                id: "mark-served",
                question: "When should I press the Served button?",
                answer: "Press Served only after the order has actually been handed to the customer or delivered to its destination. This records the served state and removes the order from your current To Serve queue."
            },
            {
                id: "destination",
                question: "How do I know where an order should go?",
                answer: "Check the destination displayed at the beginning of the order row. Dine-in orders show the assigned table, while off-site orders are labeled Takeout or Delivery."
            }
        ]
    },
    {
        id: "history",
        label: "History",
        description: "Review previously recorded orders.",
        icon: ReceiptText,
        questions: [
            {
                id: "find-history",
                question: "Where can I review previous orders?",
                answer: "Open the History page from the POS navigation. Use the available order records to locate an order and review its recorded details."
            },
            {
                id: "receipt-details",
                question: "What should I check when reviewing an order?",
                answer: "Verify the order number, items, quantities, recorded total, and payment information. Use the available order details or receipt view when checking a transaction."
            }
        ]
    },
    {
        id: "troubleshooting",
        label: "Troubleshooting",
        description: "Common issues and what to do next.",
        icon: Wrench,
        questions: [
            {
                id: "refresh-orders",
                question: "Why is an order not appearing in a list?",
                answer: "First, use the Refresh control when available. Check that the order has reached the correct status for that page. For example, orders only appear in To Serve after the kitchen marks them ready."
            },
            {
                id: "action-error",
                question: "What should I do if an action returns an error?",
                answer: "Read the error message and refresh the relevant page before trying the action again. Check the order's current status to avoid repeating an action that may already have succeeded. If the problem continues, report the order number and error message to the owner or manager."
            },
            {
                id: "connection",
                question: "What should I do if the POS cannot connect?",
                answer: "Check whether the device is connected to the restaurant network. Refresh the page after the connection is restored. If the problem persists, ask the owner or manager to check the POS service."
            },
            {
                id: "account",
                question: "What should I do if I cannot access the cashier pages?",
                answer: "Check that you are using the correct cashier login or PIN. If access is still unavailable, ask the owner or manager to verify your account. Never share your cashier PIN with other people."
            }
        ]
    }
];

const Help = () => {
    const [activeTopic, setActiveTopic] = useState("all");
    const [searchQuery, setSearchQuery] = useState("");
    const [openQuestion, setOpenQuestion] = useState("");

    const visibleSections = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        return HELP_SECTIONS
            .filter((section) => {
                return (
                    activeTopic === "all" ||
                    section.id === activeTopic
                );
            })
            .map((section) => ({
                ...section,
                questions: section.questions.filter((item) => {
                    if (!query) return true;

                    return (
                        item.question.toLowerCase().includes(query) ||
                        item.answer.toLowerCase().includes(query) ||
                        section.label.toLowerCase().includes(query)
                    );
                })
            }))
            .filter((section) => section.questions.length > 0);
    }, [activeTopic, searchQuery]);

    const totalResults = visibleSections.reduce(
        (total, section) => total + section.questions.length,
        0
    );

    const handleSearchChange = (value) => {
        setSearchQuery(value);
        setOpenQuestion("");

        if (value.trim()) {
            setActiveTopic("all");
        }
    };

    const toggleQuestion = (questionId) => {
        setOpenQuestion((current) =>
            current === questionId ? "" : questionId
        );
    };

    return (
        <div className="pos-help-layout">
            <POSBar />

            <main className="pos-help-page">
                <header className="pos-help-header">
                    <div className="pos-help-heading">
                        <span className="pos-help-eyebrow">
                            CHATABS POS
                        </span>

                        <h1>Help Center</h1>

                        <p>
                            Find answers and learn how to use the POS system.
                        </p>
                    </div>

                    <div className="pos-help-search">
                        <Search size={17} />

                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(event) =>
                                handleSearchChange(event.target.value)
                            }
                            placeholder="Search for help..."
                            aria-label="Search help topics"
                        />

                        {searchQuery && (
                            <button
                                type="button"
                                className="pos-help-clear-search"
                                onClick={() => handleSearchChange("")}
                                aria-label="Clear search"
                            >
                                Clear
                            </button>
                        )}
                    </div>
                </header>

                <div className="pos-help-layout-content">
                    <aside className="pos-help-sidebar">
                        <div className="pos-help-sidebar-heading">
                            <span>HELP TOPICS</span>
                        </div>

                        <button
                            type="button"
                            className={`pos-help-topic ${
                                activeTopic === "all" ? "active" : ""
                            }`}
                            onClick={() => {
                                setActiveTopic("all");
                                setOpenQuestion("");
                            }}
                        >
                            <CircleHelp size={17} />
                            <span>All topics</span>
                            <span className="pos-help-topic-count">
                                {HELP_SECTIONS.reduce(
                                    (total, section) =>
                                        total + section.questions.length,
                                    0
                                )}
                            </span>
                        </button>

                        <div className="pos-help-topic-list">
                            {HELP_SECTIONS.map((section) => {
                                const Icon = section.icon;
                                const isActive =
                                    activeTopic === section.id;

                                return (
                                    <button
                                        type="button"
                                        className={`pos-help-topic ${
                                            isActive ? "active" : ""
                                        }`}
                                        key={section.id}
                                        onClick={() => {
                                            setActiveTopic(section.id);
                                            setSearchQuery("");
                                            setOpenQuestion("");
                                        }}
                                    >
                                        <Icon size={17} />

                                        <span>{section.label}</span>

                                        <span className="pos-help-topic-count">
                                            {section.questions.length}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="pos-help-sidebar-note">
                            <ShieldCheck size={18} />

                            <div>
                                <strong>Staff reminder</strong>
                                <p>
                                    Keep your cashier PIN private and verify
                                    order details before confirming actions.
                                </p>
                            </div>
                        </div>
                    </aside>

                    <section className="pos-help-main">
                        <div className="pos-help-results-header">
                            <div>
                                <h2>
                                    {searchQuery.trim()
                                        ? "Search results"
                                        : activeTopic === "all"
                                            ? "Browse help topics"
                                            : HELP_SECTIONS.find(
                                                (section) =>
                                                    section.id === activeTopic
                                            )?.label}
                                </h2>

                                <p>
                                    {searchQuery.trim()
                                        ? `Found ${totalResults} ${
                                            totalResults === 1
                                                ? "answer"
                                                : "answers"
                                        } matching "${searchQuery.trim()}".`
                                        : activeTopic === "all"
                                            ? "Select a question to see its answer."
                                            : HELP_SECTIONS.find(
                                                (section) =>
                                                    section.id === activeTopic
                                            )?.description}
                                </p>
                            </div>

                            <span className="pos-help-results-count">
                                {totalResults}{" "}
                                {totalResults === 1 ? "RESULT" : "RESULTS"}
                            </span>
                        </div>

                        {visibleSections.length > 0 ? (
                            <div className="pos-help-sections">
                                {visibleSections.map((section) => {
                                    const Icon = section.icon;

                                    return (
                                        <section
                                            className="pos-help-section"
                                            key={section.id}
                                        >
                                            {activeTopic === "all" &&
                                                !searchQuery.trim() && (
                                                    <div className="pos-help-section-heading">
                                                        <div className="pos-help-section-icon">
                                                            <Icon size={17} />
                                                        </div>

                                                        <div>
                                                            <h3>
                                                                {section.label}
                                                            </h3>

                                                            <p>
                                                                {section.description}
                                                            </p>
                                                        </div>
                                                    </div>
                                                )}

                                            <div className="pos-help-faq-list">
                                                {section.questions.map(
                                                    (item) => {
                                                        const isOpen =
                                                            openQuestion ===
                                                            item.id;

                                                        return (
                                                            <article
                                                                className={`pos-help-faq ${
                                                                    isOpen
                                                                        ? "open"
                                                                        : ""
                                                                }`}
                                                                key={item.id}
                                                            >
                                                                <button
                                                                    type="button"
                                                                    className="pos-help-question"
                                                                    onClick={() =>
                                                                        toggleQuestion(
                                                                            item.id
                                                                        )
                                                                    }
                                                                    aria-expanded={
                                                                        isOpen
                                                                    }
                                                                    aria-controls={`pos-help-answer-${item.id}`}
                                                                >
                                                                    <span>
                                                                        {item.question}
                                                                    </span>

                                                                    <ChevronDown
                                                                        size={17}
                                                                        className="pos-help-chevron"
                                                                    />
                                                                </button>

                                                                {isOpen && (
                                                                    <div
                                                                        className="pos-help-answer"
                                                                        id={`pos-help-answer-${item.id}`}
                                                                    >
                                                                        <p>
                                                                            {item.answer}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                            </article>
                                                        );
                                                    }
                                                )}
                                            </div>
                                        </section>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="pos-help-no-results">
                                <div className="pos-help-no-results-icon">
                                    <Search size={22} />
                                </div>

                                <h3>No matching answers</h3>

                                <p>
                                    Try another keyword or browse the help
                                    topics to find what you need.
                                </p>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearchQuery("");
                                        setActiveTopic("all");
                                    }}
                                >
                                    Browse all topics
                                </button>
                            </div>
                        )}

                        <div className="pos-help-support">
                            <div className="pos-help-support-icon">
                                <ShieldCheck size={19} />
                            </div>

                            <div>
                                <strong>Still need assistance?</strong>

                                <p>
                                    Ask the owner or manager for help. Include
                                    the order number and the error message
                                    whenever possible.
                                </p>
                            </div>
                        </div>
                    </section>
                </div>
            </main>
        </div>
    );
};

export default Help;