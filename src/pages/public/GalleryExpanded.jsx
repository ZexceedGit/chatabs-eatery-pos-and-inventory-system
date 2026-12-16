
import { useEffect, useMemo, useState } from 'react';
import '../../pages-css/GalleryExpanded.css';
import Navbar from '../../components/Navbar/Navbar';
import Footer from '../../components/Footer/Footer';
import placeholder from '../../assets/images/ExpandedStory1.png';

const ITEMS_PER_PAGE = 10;

const years = ['All', '2026', '2025', '2024', '2023', '2022'];

const galleryImages = [
    { image: placeholder, year: '2026' },
    { image: placeholder, year: '2026' },
    { image: placeholder, year: '2026' },
    { image: placeholder, year: '2026' },
    { image: placeholder, year: '2026' },
    { image: placeholder, year: '2026' },
    { image: placeholder, year: '2026' },
    { image: placeholder, year: '2026' },
    { image: placeholder, year: '2026' },
    { image: placeholder, year: '2026' }
];

const getPaginationItems = (totalPages, currentPage) => {
    if (totalPages <= 5) {
        return Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    const pages = [1];

    if (currentPage > 3) {
        pages.push('left-ellipsis');
    }

    const startPage = Math.max(2, currentPage - 1);
    const endPage = Math.min(totalPages - 1, currentPage + 1);

    for (let page = startPage; page <= endPage; page++) {
        pages.push(page);
    }

    if (currentPage < totalPages - 2) {
        pages.push('right-ellipsis');
    }

    pages.push(totalPages);

    return pages;
};

const GalleryExpanded = () => {
    const [activeYear, setActiveYear] = useState('All');
    const [currentPage, setCurrentPage] = useState(1);
    const [selectedIndex, setSelectedIndex] = useState(null);

    const filteredImages = useMemo(() => {
        if (activeYear === 'All') {
            return galleryImages;
        }

        return galleryImages.filter((item) => item.year === activeYear);
    }, [activeYear]);

    const totalPages = Math.ceil(filteredImages.length / ITEMS_PER_PAGE);
    const pageStart = (currentPage - 1) * ITEMS_PER_PAGE;

    const paginatedImages = filteredImages.slice(
        pageStart,
        pageStart + ITEMS_PER_PAGE
    );

    const paginationItems = getPaginationItems(totalPages, currentPage);

    const isLightboxOpen = selectedIndex !== null;
    const selectedImage = isLightboxOpen
        ? filteredImages[selectedIndex]
        : null;

    useEffect(() => {
        if (!isLightboxOpen) return;

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [isLightboxOpen]);

    useEffect(() => {
        if (!isLightboxOpen) return;

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setSelectedIndex(null);
            }

            if (event.key === 'ArrowLeft' && filteredImages.length > 1) {
                event.preventDefault();

                const nextIndex =
                    (selectedIndex - 1 + filteredImages.length) %
                    filteredImages.length;

                setSelectedIndex(nextIndex);
                setCurrentPage(Math.floor(nextIndex / ITEMS_PER_PAGE) + 1);
            }

            if (event.key === 'ArrowRight' && filteredImages.length > 1) {
                event.preventDefault();

                const nextIndex = (selectedIndex + 1) % filteredImages.length;

                setSelectedIndex(nextIndex);
                setCurrentPage(Math.floor(nextIndex / ITEMS_PER_PAGE) + 1);
            }
        };

        window.addEventListener('keydown', handleKeyDown);

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isLightboxOpen, selectedIndex, filteredImages.length]);

    const handleYearChange = (year) => {
        setActiveYear(year);
        setCurrentPage(1);
        setSelectedIndex(null);
    };

    const handlePageChange = (page) => {
        if (page < 1 || page > totalPages || page === currentPage) {
            return;
        }

        setCurrentPage(page);
        setSelectedIndex(null);
    };

    const handlePreviousImage = () => {
        if (selectedIndex === null || filteredImages.length <= 1) return;

        const nextIndex =
            (selectedIndex - 1 + filteredImages.length) %
            filteredImages.length;

        setSelectedIndex(nextIndex);
        setCurrentPage(Math.floor(nextIndex / ITEMS_PER_PAGE) + 1);
    };

    const handleNextImage = () => {
        if (selectedIndex === null || filteredImages.length <= 1) return;

        const nextIndex = (selectedIndex + 1) % filteredImages.length;

        setSelectedIndex(nextIndex);
        setCurrentPage(Math.floor(nextIndex / ITEMS_PER_PAGE) + 1);
    };

    return (
        <>
            <Navbar />

            <main className="chatabs-gallery-page">
                <section className="chatabs-gallery-container">
                    <header className="chatabs-gallery-header">
                        <div className="chatabs-gallery-heading">
                            <span className="chatabs-gallery-eyebrow">
                                THE CHATABS EXPERIENCE
                            </span>

                            <h1>
                                From Our Gallery<span>.</span>
                            </h1>

                            <p>
                                Good food, familiar faces, and moments worth
                                coming back for.
                            </p>
                        </div>

                        <div className="chatabs-gallery-photo-count">
                            <strong>{filteredImages.length}</strong>
                            <span>PHOTOS</span>
                        </div>
                    </header>

                    <div className="chatabs-gallery-filter-bar">
                        <span className="chatabs-gallery-filter-label">
                            BROWSE BY YEAR
                        </span>

                        <div
                            className="chatabs-gallery-years"
                            aria-label="Filter gallery by year"
                        >
                            {years.map((year) => (
                                <button
                                    type="button"
                                    className={`chatabs-gallery-year ${
                                        activeYear === year ? 'active' : ''
                                    }`}
                                    key={year}
                                    onClick={() => handleYearChange(year)}
                                    aria-pressed={activeYear === year}
                                >
                                    {year}
                                </button>
                            ))}
                        </div>
                    </div>

                    {paginatedImages.length > 0 ? (
                        <section
                            className={`chatabs-gallery-grid ${
                                paginatedImages.length === ITEMS_PER_PAGE
                                    ? 'chatabs-gallery-grid-featured'
                                    : 'chatabs-gallery-grid-standard'
                            }`}
                            aria-label="Chatabs photo gallery"
                        >
                            {paginatedImages.map((item, index) => (
                                <button
                                    type="button"
                                    className={`chatabs-gallery-item chatabs-gallery-item-${index + 1}`}
                                    key={`${item.year}-${pageStart + index}`}
                                    onClick={() =>
                                        setSelectedIndex(pageStart + index)
                                    }
                                    aria-label={`View gallery photo ${pageStart + index + 1}, ${item.year}`}
                                >
                                    <img
                                        src={item.image}
                                        alt={`Chatabs gallery photo ${pageStart + index + 1}`}
                                        loading="lazy"
                                        draggable="false"
                                    />

                                    <span className="chatabs-gallery-image-overlay">
                                        <span className="chatabs-gallery-view-icon">
                                            <svg
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                aria-hidden="true"
                                            >
                                                <path
                                                    d="M12 5V19M5 12H19"
                                                    stroke="currentColor"
                                                    strokeWidth="1.7"
                                                    strokeLinecap="round"
                                                />
                                            </svg>
                                        </span>

                                        <span className="chatabs-gallery-image-label">
                                            VIEW PHOTO
                                        </span>
                                    </span>
                                </button>
                            ))}
                        </section>
                    ) : (
                        <div className="chatabs-gallery-empty">
                            <span className="chatabs-gallery-empty-icon">
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    aria-hidden="true"
                                >
                                    <rect
                                        x="3"
                                        y="3"
                                        width="18"
                                        height="18"
                                        rx="2"
                                        stroke="currentColor"
                                        strokeWidth="1.5"
                                    />
                                    <circle
                                        cx="8.5"
                                        cy="8.5"
                                        r="1.5"
                                        stroke="currentColor"
                                        strokeWidth="1.5"
                                    />
                                    <path
                                        d="M21 15L16 10L5 21"
                                        stroke="currentColor"
                                        strokeWidth="1.5"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                            </span>

                            <h2>No photos for {activeYear} yet.</h2>

                            <p>
                                There are currently no gallery photos from
                                this year.
                            </p>

                            <button
                                type="button"
                                onClick={() => handleYearChange('All')}
                            >
                                View all photos
                            </button>
                        </div>
                    )}

                    {totalPages > 1 && (
                        <nav
                            className="chatabs-gallery-pagination"
                            aria-label="Gallery pagination"
                        >
                            <button
                                type="button"
                                className="chatabs-gallery-pagination-arrow"
                                onClick={() => handlePageChange(currentPage - 1)}
                                disabled={currentPage === 1}
                                aria-label="Previous page"
                            >
                                &larr;
                            </button>

                            {paginationItems.map((page) => {
                                if (typeof page === 'string') {
                                    return (
                                        <span
                                            className="chatabs-gallery-pagination-dots"
                                            key={page}
                                        >
                                            ...
                                        </span>
                                    );
                                }

                                return (
                                    <button
                                        type="button"
                                        className={`chatabs-gallery-pagination-number ${
                                            currentPage === page ? 'active' : ''
                                        }`}
                                        key={page}
                                        onClick={() => handlePageChange(page)}
                                        aria-label={`Go to page ${page}`}
                                        aria-current={
                                            currentPage === page
                                                ? 'page'
                                                : undefined
                                        }
                                    >
                                        {page}
                                    </button>
                                );
                            })}

                            <button
                                type="button"
                                className="chatabs-gallery-pagination-arrow"
                                onClick={() => handlePageChange(currentPage + 1)}
                                disabled={currentPage === totalPages}
                                aria-label="Next page"
                            >
                                &rarr;
                            </button>
                        </nav>
                    )}

                    <div className="chatabs-gallery-bottom">
                        <span>
                            SHOWING {filteredImages.length > 0 ? pageStart + 1 : 0}
                            {' – '}
                            {Math.min(
                                pageStart + ITEMS_PER_PAGE,
                                filteredImages.length
                            )}
                            {' OF '}
                            {filteredImages.length} PHOTOS
                        </span>

                        <span>Select a photo to view it larger</span>
                    </div>
                </section>
            </main>

            {isLightboxOpen && selectedImage && (
                <div
                    className="chatabs-gallery-lightbox"
                    onClick={() => setSelectedIndex(null)}
                    role="presentation"
                >
                    <div
                        className="chatabs-gallery-lightbox-content"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Expanded gallery photo"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <button
                            type="button"
                            className="chatabs-gallery-lightbox-close"
                            onClick={() => setSelectedIndex(null)}
                            aria-label="Close image preview"
                        >
                            &times;
                        </button>

                        {filteredImages.length > 1 && (
                            <button
                                type="button"
                                className="chatabs-gallery-lightbox-arrow chatabs-gallery-lightbox-prev"
                                onClick={handlePreviousImage}
                                aria-label="Previous photo"
                            >
                                &larr;
                            </button>
                        )}

                        <div className="chatabs-gallery-lightbox-image-wrap">
                            <img
                                src={selectedImage.image}
                                alt={`Chatabs gallery photo ${selectedIndex + 1}`}
                            />
                        </div>

                        {filteredImages.length > 1 && (
                            <button
                                type="button"
                                className="chatabs-gallery-lightbox-arrow chatabs-gallery-lightbox-next"
                                onClick={handleNextImage}
                                aria-label="Next photo"
                            >
                                &rarr;
                            </button>
                        )}

                        <div className="chatabs-gallery-lightbox-caption">
                            <span>CHATABS GALLERY</span>

                            <span>
                                {String(selectedIndex + 1).padStart(2, '0')}
                                {' / '}
                                {String(filteredImages.length).padStart(2, '0')}
                            </span>
                        </div>
                    </div>
                </div>
            )}

            <Footer />
        </>
    );
};

export default GalleryExpanded;
