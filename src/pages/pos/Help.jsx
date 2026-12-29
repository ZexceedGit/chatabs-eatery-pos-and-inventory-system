
import "../../pages-css/Help.css";
import POSBar from "../../components/POSBar/POSBar";
import helpIllustration from "../../assets/images/forgot_illustrations.png";

import {
    ShoppingCart,
    Table2,
    ChefHat,
    History,
    ArrowUpRight,
    Info
} from "lucide-react";

const POS_TOURS = [
    {
        id: "orders",
        label: "Orders",
        path: "/cashier/orders",
        icon: ShoppingCart,
        description: "Create orders, customize menu items, manage the cart, and proceed to checkout."
    },
    {
        id: "tables",
        label: "Tables",
        path: "/cashier/tables",
        icon: Table2,
        description: "Check table availability and monitor dine-in, takeout, and delivery orders."
    },
    {
        id: "kitchen",
        label: "Kitchen",
        path: "/cashier/kitchen",
        icon: ChefHat,
        description: "Review kitchen tickets, item quantities, instructions, and preparation status."
    },
    {
        id: "history",
        label: "History",
        path: "/cashier/history",
        icon: History,
        description: "Find previous transactions, inspect receipts, and review payment records."
    }
];

const Help = () => {
    const startTour = (tour) => {
        const destination = new URL(tour.path, window.location.origin);
        destination.searchParams.set("tour", tour.id);

        window.location.assign(destination.toString());
    };

    return (
        <div className="pos-help-layout">
            <POSBar />

            <main className="pos-help-page">
                <div className="pos-help-content">
                    <header className="pos-help-welcome">
                        <div className="pos-help-welcome-copy">
                            <span className="pos-help-eyebrow">
                                POS HELP CENTER
                            </span>

                            <h1>
                                Learn the POS,
                                <span> one step at a time.</span>
                            </h1>

                            <p>
                                Choose a walkthrough and Chati will guide you
                                through the essentials.
                            </p>
                        </div>

                        <div className="pos-help-welcome-visual">
                            <span className="pos-help-character-message">
                                Hi! I'm Chati.
                            </span>

                            <div className="pos-help-character-art">
                                <img
                                    src={helpIllustration}
                                    alt="Chati, your POS guide"
                                    draggable="false"
                                />
                            </div>
                        </div>
                    </header>

                    <section
                        className="pos-help-tutorials"
                        aria-labelledby="pos-help-tutorials-title"
                    >
                        <div className="pos-help-section-heading">
                            <div>
                                <span className="pos-help-section-eyebrow">
                                    WALKTHROUGHS
                                </span>

                                <h2 id="pos-help-tutorials-title">
                                    Choose a tutorial
                                </h2>
                            </div>
                        </div>

                        <div className="pos-help-tutorial-grid">
                            {POS_TOURS.map((tour, index) => {
                                const Icon = tour.icon;

                                return (
                                    <button
                                        type="button"
                                        className="pos-help-tutorial-card"
                                        key={tour.id}
                                        onClick={() => startTour(tour)}
                                        aria-label={`Start ${tour.label} tutorial`}
                                    >
                                        <span className="pos-help-tutorial-icon">
                                            <Icon
                                                size={23}
                                                strokeWidth={1.8}
                                            />
                                        </span>

                                        <span className="pos-help-tutorial-copy">
                                            <span className="pos-help-tutorial-index">
                                                TUTORIAL {String(index + 1).padStart(2, "0")}
                                            </span>

                                            <span className="pos-help-tutorial-title">
                                                {tour.label}
                                            </span>

                                            <span className="pos-help-tutorial-description">
                                                {tour.description}
                                            </span>
                                        </span>

                                        <span className="pos-help-tutorial-action">
                                            <span>Start tutorial</span>

                                            <span className="pos-help-tutorial-arrow">
                                                <ArrowUpRight
                                                    size={17}
                                                    strokeWidth={2}
                                                />
                                            </span>
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    <div className="pos-help-note">
                        <Info size={16} strokeWidth={1.8} />

                        <p>
                            Walkthroughs only explain the interface. They
                            won't place orders or change your records.
                        </p>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default Help;
