import "./Menu.css";

const Menu = () => {
    return (
        <div className="explore" id="menu">
            <div className="explore-header">
                <div>
                    <h1>
                        Explore our <span className="ignited2">Menu</span>
                    </h1>

                    <p>
                        Signature dishes for every taste - from classic
                        Filipino food recipes to bold original Ilocano dishes.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => window.location.assign("/menu")}
                >
                    View Full Menu
                </button>
            </div>

            <div className="explore-grid">
                <div className="explore-card">
                    <h2>Soy Garlic Chicken</h2>
                </div>

                <div className="explore-card">
                    <h2>Special Ilocano Silog</h2>
                </div>

                <div className="explore-card">
                    <h2>Cheesy Fries</h2>
                </div>

                <div className="explore-card">
                    <h2>Bagnet Silog</h2>
                </div>
            </div>
        </div>
    );
};

export default Menu;