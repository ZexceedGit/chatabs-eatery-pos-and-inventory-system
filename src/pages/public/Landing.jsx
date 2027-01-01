import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import Hero from '../../components/Hero/Hero';
import Features from '../../components/Features/Features';
import Menu from '../../components/Menu/Menu';
import Specialty from '../../components/Specialty/Specialty';
import Gallery from '../../components/Gallery/Gallery';
import Story from '../../components/Story/Story';
import Articles from '../../components/Articles/Articles';
import Reviews from '../../components/Reviews/Reviews';
import Location from '../../components/Location/Location';
import Footer from '../../components/Footer/Footer';
import Navbar from '../../components/Navbar/Navbar';

const Landing = () => {
    const [showScrollTop, setShowScrollTop] = useState(false);

    useEffect(() => {
        const handleScroll = () => {
            setShowScrollTop(window.scrollY > 360);
        };

        handleScroll();
        window.addEventListener('scroll', handleScroll, { passive: true });

        return () => {
            window.removeEventListener('scroll', handleScroll);
        };
    }, []);

    const handleScrollToTop = () => {
        const prefersReducedMotion = window.matchMedia(
            '(prefers-reduced-motion: reduce)'
        ).matches;

        window.scrollTo({
            top: 0,
            behavior: prefersReducedMotion ? 'auto' : 'smooth',
        });
    };

    return (
        <>
            <style>{`
                .landing-scroll-top {
                    position: fixed;
                    right: 28px;
                    bottom: 28px;
                    z-index: 999;
                    width: 48px;
                    height: 48px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border: 1px solid rgba(0, 0, 0, 0.08);
                    border-radius: 50%;
                    background: #ffc107;
                    color: #292929;
                    box-shadow: 0 5px 18px rgba(0, 0, 0, 0.18);
                    cursor: pointer;
                    opacity: 0;
                    visibility: hidden;
                    transform: translateY(10px);
                    transition:
                        opacity 0.2s ease,
                        visibility 0.2s ease,
                        transform 0.2s ease,
                        background 0.2s ease,
                        box-shadow 0.2s ease;
                }

                .landing-scroll-top.is-visible {
                    opacity: 1;
                    visibility: visible;
                    transform: translateY(0);
                }

                .landing-scroll-top:hover {
                    background: #f2b600;
                    box-shadow: 0 7px 22px rgba(0, 0, 0, 0.22);
                    transform: translateY(-3px);
                }

                .landing-scroll-top:active {
                    transform: translateY(0) scale(0.94);
                }

                .landing-scroll-top:focus-visible {
                    outline: 3px solid rgba(255, 193, 7, 0.45);
                    outline-offset: 4px;
                }

                @media (max-width: 600px) {
                    .landing-scroll-top {
                        right: 18px;
                        bottom: 18px;
                        width: 44px;
                        height: 44px;
                    }
                }

                @media (prefers-reduced-motion: reduce) {
                    .landing-scroll-top {
                        transition: none;
                    }
                }
            `}</style>

            <Navbar />
            <div className="container">
                <Hero />
                <Features />
                <Menu />
                <Specialty />
                <Gallery />
                <Story />
                <Articles />
                <Reviews />
                <Location />
            </div>
            <Footer />

            <button
                type="button"
                className={`landing-scroll-top ${showScrollTop ? 'is-visible' : ''}`}
                onClick={handleScrollToTop}
                aria-label="Scroll back to top"
                title="Back to top"
                tabIndex={showScrollTop ? 0 : -1}
            >
                <ArrowUp size={21} strokeWidth={2.4} />
            </button>
        </>
    );
};

export default Landing;
