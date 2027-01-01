
import { useEffect, useMemo, useState } from "react";
import "../../pages-css/GalleryExpanded.css";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import placeholder from "../../assets/images/ExpandedStory1.png";

const API_BASE_URL = (
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`
).replace(/\/+$/, "");

const ITEMS_PER_PAGE = 10;
const STATIC_YEARS = ["2026", "2025", "2024", "2023", "2022"];

const featuredFallbackImages = [
    { id: "fallback-1", image: placeholder },
    { id: "fallback-2", image: placeholder },
    { id: "fallback-3", image: placeholder },
    { id: "fallback-4", image: placeholder },
    { id: "fallback-5", image: placeholder },
    { id: "fallback-6", image: placeholder },
    { id: "fallback-7", image: placeholder },
    { id: "fallback-8", image: placeholder },
    { id: "fallback-9", image: placeholder },
    { id: "fallback-10", image: placeholder }
];

const formatImageUrl = (path) => {
    if (!path) return "";

    const imagePath = String(path).trim();

    if (
        imagePath.startsWith("http://") ||
        imagePath.startsWith("https://") ||
        imagePath.startsWith("data:") ||
        imagePath.startsWith("blob:")
    ) {
        return imagePath;
    }

    return `${API_BASE_URL}/${imagePath.replace(/^\/+/, "")}`;
};

const getValidDate = (value) => {
    if (!value) return null;

    const date = new Date(String(value).replace(" ", "T"));

    return Number.isNaN(date.getTime()) ? null : date;
};

const getImageYear = (value) => {
    const date = getValidDate(value);

    return date ? String(date.getFullYear()) : "";
};

const normalizePost = (post) => {
    const images = Array.isArray(post.images) ? post.images : [];

    return {
        id: post.id,
        caption: post.caption || "",
        authorName:
            post.authorName ??
            post.author_name ??
            post.ownerName ??
            post.createdByName ??
            "Chatabs",
        createdAt:
            post.createdAt ??
            post.created_at ??
            post.date ??
            null,
        images: images
            .map((image, index) => {
                const imagePath =
                    image.imagePath ??
                    image.image_path ??
                    image.path ??
                    image.url ??
                    "";

                return {
                    id: image.id ?? `${post.id}-${index}`,
                    image: formatImageUrl(imagePath),
                    sortOrder: Number(
                        image.sortOrder ??
                        image.sort_order ??
                        index
                    )
                };
            })
            .filter((image) => image.image)
            .sort((first, second) => first.sortOrder - second.sortOrder)
    };
};

const getPaginationItems = (currentPage, totalPages) => {
    if (totalPages <= 5) {
        return Array.from(
            { length: totalPages },
            (_, index) => index + 1
        );
    }

    if (currentPage <= 3) {
        return [1, 2, 3, 4, "...", totalPages];
    }

    if (currentPage >= totalPages - 2) {
        return [
            1,
            "...",
            totalPages - 3,
            totalPages - 2,
            totalPages - 1,
            totalPages
        ];
    }

    return [
        1,
        "...",
        currentPage - 1,
        currentPage,
        currentPage + 1,
        "...",
        totalPages
    ];
};

const GalleryExpanded = () => {
    const [galleryImages, setGalleryImages] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const [selectedYear, setSelectedYear] = useState("All");
    const [currentPage, setCurrentPage] = useState(1);
    const [selectedIndex, setSelectedIndex] = useState(null);

    useEffect(() => {
        const controller = new AbortController();

        const loadGallery = async () => {
            setIsLoading(true);
            setLoadError("");

            try {
                const response = await fetch(
                    `${API_BASE_URL}/api/gallery/public`,
                    {
                        method: "GET",
                        cache: "no-store",
                        signal: controller.signal
                    }
                );

                const payload = await response.json().catch(() => ({}));

                if (!response.ok || payload.success === false) {
                    throw new Error(
                        payload.message || "Unable to load gallery photos."
                    );
                }

                const posts = Array.isArray(payload.posts)
                    ? payload.posts
                    : [];

                const photos = posts
                    .map(normalizePost)
                    .flatMap((post) =>
                        post.images.map((image) => ({
                            ...image,
                            postId: post.id,
                            caption: post.caption,
                            authorName: post.authorName,
                            createdAt: post.createdAt,
                            year: getImageYear(post.createdAt)
                        }))
                    )
                    .sort((first, second) => {
                        const firstDate =
                            getValidDate(first.createdAt)?.getTime() || 0;

                        const secondDate =
                            getValidDate(second.createdAt)?.getTime() || 0;

                        return secondDate - firstDate;
                    });

                if (!controller.signal.aborted) {
                    setGalleryImages(photos);
                }
            } catch (error) {
                if (
                    error.name !== "AbortError" &&
                    !controller.signal.aborted
                ) {
                    setLoadError(
                        error.message || "Unable to connect to the gallery."
                    );
                    setGalleryImages([]);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }
            }
        };

        loadGallery();

        return () => controller.abort();
    }, []);

    const availableYears = useMemo(() => {
        const uploadedYears = galleryImages
            .map((image) => image.year)
            .filter(Boolean);

        return [
            "All",
            ...new Set([
                ...uploadedYears,
                ...STATIC_YEARS
            ])
        ].sort((first, second) => {
            if (first === "All") return -1;
            if (second === "All") return 1;

            return Number(second) - Number(first);
        });
    }, [galleryImages]);

    const filteredImages = useMemo(() => {
        if (selectedYear === "All") {
            return galleryImages;
        }

        return galleryImages.filter(
            (image) => image.year === selectedYear
        );
    }, [galleryImages, selectedYear]);

    const totalPages = Math.max(
        1,
        Math.ceil(filteredImages.length / ITEMS_PER_PAGE)
    );

    const displayedPage = Math.min(currentPage, totalPages);

    const paginatedImages = useMemo(() => {
        const startIndex = (displayedPage - 1) * ITEMS_PER_PAGE;

        return filteredImages.slice(
            startIndex,
            startIndex + ITEMS_PER_PAGE
        );
    }, [filteredImages, displayedPage]);

    const lightboxImages = useMemo(() => {
        const uploadedImages = filteredImages.map((image) => ({
            ...image,
            isFallback: false
        }));

        if (filteredImages.length >= ITEMS_PER_PAGE) {
            return uploadedImages;
        }

        const remainingSlots = ITEMS_PER_PAGE - filteredImages.length;

        const fallbackImages = featuredFallbackImages
            .slice(0, remainingSlots)
            .map((image) => ({
                ...image,
                isFallback: true,
                postId: null,
                caption: "",
                authorName: "",
                createdAt: null,
                year: ""
            }));

        return [...uploadedImages, ...fallbackImages];
    }, [filteredImages]);

    const displayedImages = useMemo(() => {
        if (displayedPage === 1) {
            return lightboxImages.slice(0, ITEMS_PER_PAGE);
        }

        return paginatedImages.map((image) => ({
            ...image,
            isFallback: false
        }));
    }, [displayedPage, lightboxImages, paginatedImages]);

    const paginationItems = getPaginationItems(
        displayedPage,
        totalPages
    );

    const firstDisplayedImage = filteredImages.length > 0
        ? (displayedPage - 1) * ITEMS_PER_PAGE + 1
        : 0;

    const lastDisplayedImage = Math.min(
        displayedPage * ITEMS_PER_PAGE,
        filteredImages.length
    );

    const selectedImage =
        selectedIndex !== null
            ? lightboxImages[selectedIndex]
            : null;

    const isFeaturedLayout =
        displayedPage === 1 ||
        paginatedImages.length === ITEMS_PER_PAGE;

    useEffect(() => {
        setCurrentPage(1);
        setSelectedIndex(null);
    }, [selectedYear]);

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    useEffect(() => {
        if (
            selectedIndex !== null &&
            selectedIndex >= lightboxImages.length
        ) {
            setSelectedIndex(null);
        }
    }, [selectedIndex, lightboxImages.length]);

    useEffect(() => {
        if (selectedIndex === null) return undefined;

        const previousOverflow = document.body.style.overflow;

        document.body.style.overflow = "hidden";

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                setSelectedIndex(null);
                return;
            }

            if (
                event.key === "ArrowRight" ||
                event.key === "ArrowLeft"
            ) {
                const direction =
                    event.key === "ArrowRight" ? 1 : -1;

                const nextIndex =
                    (
                        selectedIndex +
                        direction +
                        lightboxImages.length
                    ) % lightboxImages.length;

                setSelectedIndex(nextIndex);

                setCurrentPage(
                    nextIndex < filteredImages.length
                        ? Math.floor(nextIndex / ITEMS_PER_PAGE) + 1
                        : 1
                );
            }
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [
        selectedIndex,
        lightboxImages.length,
        filteredImages.length
    ]);

    const openLightbox = (image) => {
        const imageIndex = lightboxImages.findIndex(
            (item) =>
                item.id === image.id &&
                item.isFallback === image.isFallback &&
                (
                    image.isFallback ||
                    String(item.postId) === String(image.postId)
                )
        );

        if (imageIndex !== -1) {
            setSelectedIndex(imageIndex);
        }
    };

    const closeLightbox = () => {
        setSelectedIndex(null);
    };

    const navigateLightbox = (direction) => {
        if (selectedIndex === null || lightboxImages.length === 0) {
            return;
        }

        const nextIndex =
            (
                selectedIndex +
                direction +
                lightboxImages.length
            ) % lightboxImages.length;

        setSelectedIndex(nextIndex);

        setCurrentPage(
            nextIndex < filteredImages.length
                ? Math.floor(nextIndex / ITEMS_PER_PAGE) + 1
                : 1
        );
    };

    const changePage = (page) => {
        if (
            page === "..." ||
            page < 1 ||
            page > totalPages ||
            page === displayedPage
        ) {
            return;
        }

        setCurrentPage(page);
    };

    const changeYear = (year) => {
        setSelectedYear(year);
        setCurrentPage(1);
        closeLightbox();
    };

    return (
        <>
            <Navbar />

            <main className="chatabs-gallery-page">
                <div className="chatabs-gallery-container">
                    <header className="chatabs-gallery-header">
                        <div className="chatabs-gallery-heading">
                            <span className="chatabs-gallery-eyebrow">
                                THE CHATABS EXPERIENCE
                            </span>

                            <h1>From our gallery</h1>

                            <p>
                                A collection of moments, meals, and memories
                                shared at Chatabs.
                            </p>
                        </div>
                    </header>

                    <section className="chatabs-gallery-content">
                        <div className="chatabs-gallery-filter-bar">
                            <span className="chatabs-gallery-filter-label">
                                FILTER BY YEAR
                            </span>

                            <div className="chatabs-gallery-years">
                                {availableYears.map((year) => (
                                    <button
                                        type="button"
                                        key={year}
                                        className={`chatabs-gallery-year ${
                                            selectedYear === year
                                                ? "active"
                                                : ""
                                        }`}
                                        onClick={() => changeYear(year)}
                                    >
                                        {year}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {isLoading ? (
                            <div className="chatabs-gallery-empty">
                                <h2>Loading gallery...</h2>
                                <p>
                                    Please wait while we load our photos.
                                </p>
                            </div>
                        ) : (
                            <>
                                <section
                                    className={`chatabs-gallery-grid ${
                                        isFeaturedLayout
                                            ? "chatabs-gallery-grid-featured"
                                            : "chatabs-gallery-grid-standard"
                                    }`}
                                >
                                    {displayedImages.map((image, index) => (
                                        <button
                                            type="button"
                                            className={`chatabs-gallery-item chatabs-gallery-item-${index + 1}`}
                                            key={
                                                image.isFallback
                                                    ? image.id
                                                    : `${image.postId}-${image.id}`
                                            }
                                            onClick={() => openLightbox(image)}
                                            aria-label="View gallery photo"
                                        >
                                            <img
                                                src={image.image}
                                                alt="Chatabs gallery photo"
                                                loading="lazy"
                                            />

                                            <span className="chatabs-gallery-image-overlay">
                                                <span className="chatabs-gallery-view-icon">
                                                    <svg
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth="1.7"
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        aria-hidden="true"
                                                    >
                                                        <circle
                                                            cx="10.8"
                                                            cy="10.8"
                                                            r="6.8"
                                                        />
                                                        <path d="m16 16 5 5" />
                                                    </svg>
                                                </span>

                                                <span className="chatabs-gallery-image-label">
                                                    VIEW PHOTO
                                                </span>
                                            </span>
                                        </button>
                                    ))}
                                </section>

                                {filteredImages.length > 0 && (
                                    <div className="chatabs-gallery-pagination">
                                        <button
                                            type="button"
                                            className="chatabs-gallery-pagination-arrow"
                                            onClick={() =>
                                                changePage(displayedPage - 1)
                                            }
                                            disabled={displayedPage === 1}
                                            aria-label="Previous page"
                                        >
                                            ‹
                                        </button>

                                        {paginationItems.map(
                                            (page, index) =>
                                                page === "..." ? (
                                                    <span
                                                        className="chatabs-gallery-pagination-dots"
                                                        key={`dots-${index}`}
                                                    >
                                                        ...
                                                    </span>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        key={page}
                                                        className={`chatabs-gallery-pagination-number ${
                                                            displayedPage === page
                                                                ? "active"
                                                                : ""
                                                        }`}
                                                        onClick={() =>
                                                            changePage(page)
                                                        }
                                                    >
                                                        {page}
                                                    </button>
                                                )
                                        )}

                                        <button
                                            type="button"
                                            className="chatabs-gallery-pagination-arrow"
                                            onClick={() =>
                                                changePage(displayedPage + 1)
                                            }
                                            disabled={
                                                displayedPage === totalPages
                                            }
                                            aria-label="Next page"
                                        >
                                            ›
                                        </button>
                                    </div>
                                )}

                                <div className="chatabs-gallery-bottom">
                                    <span>
                                        {loadError
                                            ? "SHOWING FEATURED PHOTOS · CONNECTION UNAVAILABLE"
                                            : filteredImages.length > 0
                                                ? `SHOWING ${firstDisplayedImage}–${lastDisplayedImage} OF ${filteredImages.length} PHOTOS`
                                                : "FEATURED CHATABS MOMENTS"}
                                    </span>

                                    <span>
                                        {selectedYear === "All"
                                            ? "ALL YEARS"
                                            : selectedYear}
                                    </span>
                                </div>
                            </>
                        )}
                    </section>
                </div>
            </main>

            {selectedImage && (
                <div
                    className="chatabs-gallery-lightbox"
                    role="presentation"
                    onClick={(event) => {
                        if (event.target === event.currentTarget) {
                            closeLightbox();
                        }
                    }}
                >
                    <div
                        className="chatabs-gallery-lightbox-content"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Gallery photo preview"
                    >
                        <button
                            type="button"
                            className="chatabs-gallery-lightbox-close"
                            onClick={closeLightbox}
                            aria-label="Close image preview"
                        >
                            ×
                        </button>

                        {lightboxImages.length > 1 && (
                            <>
                                <button
                                    type="button"
                                    className="chatabs-gallery-lightbox-arrow chatabs-gallery-lightbox-prev"
                                    onClick={() => navigateLightbox(-1)}
                                    aria-label="Previous photo"
                                >
                                    ‹
                                </button>

                                <button
                                    type="button"
                                    className="chatabs-gallery-lightbox-arrow chatabs-gallery-lightbox-next"
                                    onClick={() => navigateLightbox(1)}
                                    aria-label="Next photo"
                                >
                                    ›
                                </button>
                            </>
                        )}

                        <div className="chatabs-gallery-lightbox-image-wrap">
                            <img
                                src={selectedImage.image}
                                alt="Chatabs gallery photo"
                            />
                        </div>
                    </div>
                </div>
            )}

            <Footer />
        </>
    );
};

export default GalleryExpanded;

/*
STATIC GALLERY BACKUP

import placeholder from "../../assets/images/ExpandedStory1.png";

const galleryImages = [
    { image: placeholder, year: "2026" },
    { image: placeholder, year: "2026" },
    { image: placeholder, year: "2026" },
    { image: placeholder, year: "2026" },
    { image: placeholder, year: "2026" },
    { image: placeholder, year: "2026" },
    { image: placeholder, year: "2026" },
    { image: placeholder, year: "2026" },
    { image: placeholder, year: "2026" },
    { image: placeholder, year: "2026" }
];
*/
