import "./Features.css";

const featureItems = [
    {
        title: "Friendly Ambiance",
        description:
            "A warm welcoming space to enjoy good food and share moments together.",
        path: "/features/friendly-ambiance"
    },
    {
        title: "Perfect place for celebrations",
        description:
            "A cozy place to gather, celebrate, and make lasting memories over good food.",
        path: "/features/celebrations"
    },
    {
        title: "Food Ingredients Overload",
        description:
            "Loaded with fresh ingredients, generous portions, and bold Filipino flavors in every satisfying bite.",
        path: "/features/food"
    }
];

const Features = () => {
    const openFeature = (path) => {
        window.location.assign(path);
    };

    return (
        <div className="features">
            <div className="header">
                <h1>
                    Why Choose <span className="ignited1">Chatabs?</span>
                </h1>

                <p>
                    Chatabs Eatery is a local business in Malinta, Los Baños,
                    serving students and the community.
                </p>
            </div>

            <div className="features-grid">
                {featureItems.map((feature) => (
                    <div className="features-card" key={feature.path}>
                        <button
                            type="button"
                            className="card-link"
                            onClick={() => openFeature(feature.path)}
                            aria-label={`Read more about ${feature.title}`}
                        >
                            <i>&rarr;</i>
                        </button>

                        <div className="card-content">
                            <h2>{feature.title}</h2>
                            <p>{feature.description}</p>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default Features;