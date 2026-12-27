
import "../../pages-css/Help.css";
import POSBar from "../../components/POSBar/POSBar";
import helpIllustration from "../../assets/images/forgot_illustrations.png";

import {
    ShoppingCart,
    Table2,
    ChefHat,
    History,
    ArrowRight,
    ArrowDown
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
                <header className="pos-help-header">
                    <h1>Help & Guides</h1>
                </header>

                <section className="pos-help-hero">
                    <div className="pos-help-hero-visual">
                        <div className="pos-help-hero-glow" />
                        <img
                            className="pos-help-illustration"
                            src={helpIllustration}
                            alt="Chati help illustration"
                            draggable="false"
                        />
                    </div>

                    <div className="pos-help-hero-copy">
                        <span className="pos-help-hero-accent" />

                        <h2>
                            Hi, I'm <span>Chati!</span>
                        </h2>

                        <p>
                            Pick a page and I'll show you around.
                        </p>
                    </div>
                </section>

                <div className="pos-help-flow-connector" aria-hidden="true">
                    <span className="pos-help-flow-line" />
                    <span className="pos-help-flow-marker">
                        <ArrowDown size={16} />
                    </span>
                    <span className="pos-help-flow-line" />
                </div>

                <section className="pos-help-tours">
                    <div className="pos-help-tours-heading">
                        <h2>Choose a page to explore</h2>
                    </div>

                    <div className="pos-help-tour-grid">
                        {POS_TOURS.map((tour, index) => {
                            const Icon = tour.icon;

                            return (
                                <article
                                    className="pos-help-tour-card"
                                    key={tour.id}
                                >
                                    <div className="pos-help-tour-card-top">
                                        <span className="pos-help-tour-number">
                                            {String(index + 1).padStart(2, "0")}
                                            <span> / 04</span>
                                        </span>

                                        <div className="pos-help-tour-icon">
                                            <Icon size={25} strokeWidth={1.9} />
                                        </div>
                                    </div>

                                    <div className="pos-help-tour-card-content">
                                        <h3>{tour.label}</h3>
                                        <p>{tour.description}</p>
                                    </div>

                                    <div className="pos-help-tour-perforation">
                                        <span />
                                    </div>

                                    <button
                                        type="button"
                                        className="pos-help-tour-start"
                                        onClick={() => startTour(tour)}
                                    >
                                        <span>Start walkthrough</span>
                                        <ArrowRight size={17} />
                                    </button>
                                </article>
                            );
                        })}
                    </div>
                </section>
            </main>
        </div>
    );
};

export default Help;
