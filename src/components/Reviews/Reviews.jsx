
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import "./Reviews.css";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const normalizeReview = (review) => ({
    id: String(review.id ?? ""),
    customer: String(
        review.customer ??
        review.customerName ??
        review.customer_name ??
        "Anonymous"
    ),
    rating: Math.min(5, Math.max(0, Number(review.rating) || 0)),
    message: String(review.message || "").trim(),
    submittedAt: String(
        review.submittedAt ??
        review.submitted_at ??
        ""
    ).slice(0, 10),
});

const formatReviewDate = (value) => {
    if (!value) return "";

    const date = new Date(`${value}T00:00:00`);

    if (Number.isNaN(date.getTime())) return "";

    return new Intl.DateTimeFormat("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
    }).format(date);
};

const getInitials = (name) => {
    return (
        name
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0])
            .join("")
            .toUpperCase() || "C"
    );
};

const Reviews = () => {
    const [reviews, setReviews] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [reloadKey, setReloadKey] = useState(0);

    const [canScrollPrevious, setCanScrollPrevious] = useState(false);
    const [canScrollNext, setCanScrollNext] = useState(false);

    const carouselRef = useRef(null);

    const loadReviews = useCallback(async (signal) => {
        try {
            const response = await fetch(
                `${API_BASE_URL}/api/reviews/public`,
                {
                    method: "GET",
                    credentials: "include",
                    signal,
                }
            );

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || "Unable to retrieve customer reviews."
                );
            }

            const publishedReviews = Array.isArray(payload.reviews)
                ? payload.reviews
                    .filter(
                        (review) =>
                            String(review.status || "published").toLowerCase() ===
                            "published"
                    )
                    .map(normalizeReview)
                : [];

            setReviews(publishedReviews);
            setError("");
        } catch (err) {
            if (err.name !== "AbortError") {
                setError(
                    err.message || "Unable to connect to the reviews service."
                );
            }
        } finally {
            if (!signal.aborted) {
                setLoading(false);
            }
        }
    }, []);

    useEffect(() => {
        const controller = new AbortController();

        setLoading(true);
        setError("");

        loadReviews(controller.signal);

        return () => controller.abort();
    }, [loadReviews, reloadKey]);

    const updateCarouselButtons = useCallback(() => {
        const carousel = carouselRef.current;

        if (!carousel) return;

        const maxScroll = carousel.scrollWidth - carousel.clientWidth;

        setCanScrollPrevious(carousel.scrollLeft > 2);
        setCanScrollNext(maxScroll - carousel.scrollLeft > 2);
    }, []);

    useEffect(() => {
        updateCarouselButtons();

        window.addEventListener("resize", updateCarouselButtons);

        return () => {
            window.removeEventListener("resize", updateCarouselButtons);
        };
    }, [reviews, loading, error, updateCarouselButtons]);

    const scrollCarousel = (direction) => {
        const carousel = carouselRef.current;

        if (!carousel) return;

        const firstCard = carousel.querySelector(".review-card");

        if (!firstCard) return;

        const styles = window.getComputedStyle(carousel);
        const gap =
            Number.parseFloat(styles.columnGap) ||
            Number.parseFloat(styles.gap) ||
            0;

        const scrollAmount =
            firstCard.getBoundingClientRect().width + gap;

        carousel.scrollBy({
            left: direction * scrollAmount,
            behavior: "smooth",
        });
    };

    const openReviewForm = () => {
        window.location.assign("/review");
    };

    const handleRetry = () => {
        setReloadKey((current) => current + 1);
    };

    return (
        <div className="reviews">
            <div className="reviews-header">
                <div>
                    <h1>
                        <span className="ignited1">Stories</span> From Our Table
                    </h1>

                    <p>
                        Every meal tells a story. Discover what our customers
                        love about dining with us.
                    </p>
                </div>

                <div className="reviews-header-actions">
                    <button
                        type="button"
                        className="reviews-leave-button"
                        onClick={openReviewForm}
                    >
                        Leave a Review
                    </button>

                    <div className="arrow-container">
                        <button
                            type="button"
                            className="arrow"
                            onClick={() => scrollCarousel(-1)}
                            disabled={!canScrollPrevious || loading}
                            aria-label="Previous reviews"
                        >
                            <ChevronLeft size={21} strokeWidth={2} />
                        </button>

                        <button
                            type="button"
                            className="arrow"
                            onClick={() => scrollCarousel(1)}
                            disabled={!canScrollNext || loading}
                            aria-label="Next reviews"
                        >
                            <ChevronRight size={21} strokeWidth={2} />
                        </button>
                    </div>
                </div>
            </div>

            <div
                className="review-carousel"
                ref={carouselRef}
                onScroll={updateCarouselButtons}
                aria-label="Published customer reviews"
            >
                {loading ? (
                    <div className="review-carousel-message" role="status">
                        Loading customer reviews...
                    </div>
                ) : error ? (
                    <div className="review-carousel-message" role="alert">
                        <p>{error}</p>

                        <button
                            type="button"
                            onClick={handleRetry}
                        >
                            Try Again
                        </button>
                    </div>
                ) : reviews.length === 0 ? (
                    <div className="review-carousel-message">
                        No published reviews yet. Be the first to share
                        your experience!
                    </div>
                ) : (
                    reviews.map((review) => {
                        const reviewDate = formatReviewDate(
                            review.submittedAt
                        );

                        return (
                            <div className="review-card" key={review.id}>
                                <div className="review-card-header">
                                    <div>
                                        <div className="profile">
                                            {getInitials(review.customer)}
                                        </div>

                                        <div className="profile-details">
                                            <h2>{review.customer}</h2>

                                            <p>
                                                Customer
                                                {reviewDate && ` · ${reviewDate}`}
                                            </p>
                                        </div>
                                    </div>

                                    <span>“</span>
                                </div>

                                <div className="review-text">
                                    <p>
                                        {review.message ||
                                            "This customer shared a rating without a written comment."}
                                    </p>
                                </div>

                                <div
                                    className="review-rating"
                                    aria-label={`${review.rating} out of 5 stars`}
                                >
                                    {Array.from(
                                        { length: 5 },
                                        (_, index) => (
                                            <Star
                                                key={index}
                                                size={15}
                                                fill={
                                                    index < review.rating
                                                        ? "currentColor"
                                                        : "none"
                                                }
                                                strokeWidth={1.8}
                                            />
                                        )
                                    )}
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
};

export default Reviews;
