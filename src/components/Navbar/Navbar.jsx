import "./Navbar.css";
import { useEffect, useState } from "react";

const navigationLinks = [
    { label: "Home", href: "/" },
    { label: "Features", href: "/#features", target: "features" },
    { label: "Menu", href: "/#menu", target: "menu" },
    { label: "Our Story", href: "/#story", target: "story" },
    { label: "About us", href: "/#about", target: "about" },
    { label: "Contact", href: "/#contact", target: "contact" },
];

const sectionSelectors = {
    features: ["#features", ".features-section", ".features"],
    menu: ["#menu", ".menu-section", ".menu"],
    story: ["#story", ".story-section", ".story"],
    about: ["#about", ".about-section", ".about"],
    contact: ["#contact", ".contact-section", ".contact"],
};

const scrollToSection = (target) => {
    if (!target) return;

    const selectors = sectionSelectors[target] || [`#${target}`];

    for (const selector of selectors) {
        const element = document.querySelector(selector);

        if (element) {
            element.scrollIntoView({
                behavior: "smooth",
                block: "start",
            });

            return;
        }
    }
};

const Navbar = () => {
    const [menuOpen, setMenuOpen] = useState(false);

    const closeMenu = () => {
        setMenuOpen(false);
    };

    useEffect(() => {
        const handleHashNavigation = () => {
            const target = window.location.hash.replace("#", "");

            if (!target) return;

            requestAnimationFrame(() => {
                scrollToSection(target);
            });
        };

        handleHashNavigation();

        window.addEventListener("hashchange", handleHashNavigation);

        return () => {
            window.removeEventListener("hashchange", handleHashNavigation);
        };
    }, []);

    const handleNavigation = (event, target) => {
        closeMenu();

        if (!target) return;

        if (window.location.pathname === "/") {
            event.preventDefault();

            window.history.pushState({}, "", `/#${target}`);
            scrollToSection(target);
        }
    };

    return (
        <nav className="public-navbar">
            <div className={`nav-left ${menuOpen ? "active" : ""}`}>
                {navigationLinks.slice(0, 3).map((link) => (
                    <a
                        key={link.label}
                        href={link.href}
                        onClick={(event) =>
                            handleNavigation(event, link.target)
                        }
                    >
                        {link.label}
                    </a>
                ))}
            </div>

            <a
                href="/"
                className="name-logo"
                onClick={closeMenu}
                aria-label="Chatabs home"
                style={{
                    color: "inherit",
                    textDecoration: "none",
                    cursor: "pointer",
                }}
            >
                Chatabs
            </a>

            <div className={`nav-right ${menuOpen ? "active" : ""}`}>
                {navigationLinks.slice(3).map((link) => (
                    <a
                        key={link.label}
                        href={link.href}
                        onClick={(event) =>
                            handleNavigation(event, link.target)
                        }
                    >
                        {link.label}
                    </a>
                ))}
            </div>

            <button
                type="button"
                className="menu-toggle"
                onClick={() => setMenuOpen((current) => !current)}
                aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
                aria-expanded={menuOpen}
            >
                {menuOpen ? "✕" : "☰"}
            </button>
        </nav>
    );
};

export default Navbar;