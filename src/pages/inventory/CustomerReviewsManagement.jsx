import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Archive,
    Check,
    ChevronLeft,
    ChevronRight,
    MessageSquare,
    RefreshCw,
    Search,
    Star,
    Trash2,
    X,
    AlertCircle
} from "lucide-react";
import InventoryBar from "../../components/InventoryBar/InventoryBar";
import reviewerImage from "../../assets/images/reviewer.jpg";
import "../../pages-css/CustomerReviewsManagement.css";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const REVIEWS_PER_PAGE = 8;

const filterOptions = [
    "All Reviews",
    "Pending",
    "Published",
    "Archived"
];

const normalizeImprovements = (value) => {
    if (Array.isArray(value)) {
        return value.filter(Boolean).map(String);
    }

    if (typeof value !== "string" || !value.trim()) {
        return [];
    }

    try {
        const parsed = JSON.parse(value);

        if (Array.isArray(parsed)) {
            return parsed.filter(Boolean).map(String);
        }

        return typeof parsed === "string" ? [parsed] : [];
    } catch {
        return value
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean);
    }
};

const normalizeStatus = (status) => {
    const normalized = String(status || "pending").toLowerCase();

    if (normalized === "published") return "Published";
    if (normalized === "hidden" || normalized === "archived") {
        return "Archived";
    }

    return "Pending";
};

const normalizeReview = (review) => {
    const customerName =
        review.customerName ??
        review.customer_name ??
        review.customer ??
        "";

    const improvementValues =
        review.improvements ??
        review.improvementAreas ??
        review.improvement_areas ??
        review.areasToImprove ??
        review.areas_to_improve ??
        review.improvementOptions ??
        review.improvement_options ??
        review.feedback?.improvements ??
        [];

    return {
        id: String(review.id),
        customer:
            String(customerName).trim() &&
            !/^anonymous$/i.test(String(customerName).trim())
                ? String(customerName).trim()
                : "Anonymous customer",
        rating: Math.min(5, Math.max(0, Number(review.rating) || 0)),
        message: review.message ?? review.comments ?? "",
        improvements: normalizeImprovements(improvementValues),
        diningMethod:
            review.diningMethod ??
            review.dining_method ??
            review.diningType ??
            review.dining_type ??
            null,
        submittedAt: String(
            review.submittedAt ??
            review.submitted_at ??
            review.createdAt ??
            review.created_at ??
            ""
        ).slice(0, 10),
        status: normalizeStatus(review.status)
    };
};

const formatDiningMethod = (value) => {
    const methods = {
        dine_in: "Dine in",
        takeout: "Take out",
        delivery: "Delivery"
    };

    return methods[value] || value || "Not provided";
};

const getPaginationItems = (currentPage, totalPages) => {
    if (totalPages <= 5) {
        return Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    if (currentPage <= 3) {
        return [1, 2, 3, 4, "ellipsis", totalPages];
    }

    if (currentPage >= totalPages - 2) {
        return [1, "ellipsis", totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }

    return [
        1,
        "ellipsis-start",
        currentPage - 1,
        currentPage,
        currentPage + 1,
        "ellipsis-end",
        totalPages
    ];
};

const CustomerReviewsManagementStars = ({ rating, size = 16 }) => (
    <div
        className="customer-reviews-management-stars"
        aria-label={`${rating} out of 5 stars`}
    >
        {Array.from({ length: 5 }, (_, index) => (
            <Star
                key={index}
                size={size}
                fill={index < rating ? "currentColor" : "none"}
                strokeWidth={1.8}
            />
        ))}
    </div>
);

const CustomerReviewsManagement = () => {
    const [reviews, setReviews] = useState([]);
    const [activeFilter, setActiveFilter] = useState("All Reviews");
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedReviewId, setSelectedReviewId] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [busyReviewId, setBusyReviewId] = useState(null);

    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const loadReviews = useCallback(async (manual = false) => {
        if (manual) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }

        setError("");

        try {
            const response = await fetch(`${API_BASE_URL}/api/reviews`, {
                credentials: "include"
            });

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || "Unable to load customer reviews."
                );
            }

            const reviewList = Array.isArray(payload.reviews)
                ? payload.reviews
                : Array.isArray(payload.data?.reviews)
                    ? payload.data.reviews
                    : [];

            setReviews(reviewList.map(normalizeReview));
        } catch (err) {
            setError(
                err.message || "Unable to connect to the reviews service."
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        loadReviews();
    }, [loadReviews]);

    useEffect(() => {
        setCurrentPage(1);
    }, [activeFilter, searchTerm]);

    useEffect(() => {
        if (!selectedReviewId) return undefined;

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                setSelectedReviewId(null);
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [selectedReviewId]);

    const selectedReview = reviews.find(
        (review) => review.id === selectedReviewId
    );

    const pendingCount = reviews.filter(
        (review) => review.status === "Pending"
    ).length;

    const filteredReviews = useMemo(() => {
        const search = searchTerm.trim().toLowerCase();

        return reviews
            .filter((review) => {
                const matchesFilter =
                    activeFilter === "All Reviews" ||
                    review.status === activeFilter;

                const matchesSearch =
                    review.customer.toLowerCase().includes(search) ||
                    review.message.toLowerCase().includes(search) ||
                    review.improvements.some((item) =>
                        item.toLowerCase().includes(search)
                    ) ||
                    String(review.diningMethod || "")
                        .toLowerCase()
                        .includes(search);

                return matchesFilter && matchesSearch;
            })
            .sort((first, second) => {
                const firstDate = Date.parse(first.submittedAt) || 0;
                const secondDate = Date.parse(second.submittedAt) || 0;

                return secondDate - firstDate;
            });
    }, [reviews, activeFilter, searchTerm]);

    const ratedReviews = useMemo(
        () => reviews.filter((review) => review.rating > 0),
        [reviews]
    );

    const averageRating = useMemo(() => {
        if (ratedReviews.length === 0) return 0;

        const total = ratedReviews.reduce(
            (sum, review) => sum + review.rating,
            0
        );

        return total / ratedReviews.length;
    }, [ratedReviews]);

    const positiveRatingCount = useMemo(
        () => ratedReviews.filter((review) => review.rating >= 4).length,
        [ratedReviews]
    );

    const positiveRatingRate = ratedReviews.length > 0
        ? Math.round((positiveRatingCount / ratedReviews.length) * 100)
        : 0;

    const ratingBreakdown = useMemo(
        () => [5, 4, 3, 2, 1].map((rating) => {
            const count = ratedReviews.filter(
                (review) => review.rating === rating
            ).length;

            return {
                rating,
                count,
                percentage: ratedReviews.length > 0
                    ? (count / ratedReviews.length) * 100
                    : 0
            };
        }),
        [ratedReviews]
    );

    const totalPages = Math.max(
        1,
        Math.ceil(filteredReviews.length / REVIEWS_PER_PAGE)
    );

    const safeCurrentPage = Math.min(currentPage, totalPages);
    const paginatedReviews = filteredReviews.slice(
        (safeCurrentPage - 1) * REVIEWS_PER_PAGE,
        safeCurrentPage * REVIEWS_PER_PAGE
    );
    const paginationItems = getPaginationItems(safeCurrentPage, totalPages);
    const firstVisibleReview = filteredReviews.length > 0
        ? (safeCurrentPage - 1) * REVIEWS_PER_PAGE + 1
        : 0;
    const lastVisibleReview = Math.min(
        safeCurrentPage * REVIEWS_PER_PAGE,
        filteredReviews.length
    );

    const formatDate = (date) => {
        if (!date) return "Date unavailable";

        const parsed = new Date(`${date}T00:00:00`);

        if (Number.isNaN(parsed.getTime())) {
            return "Date unavailable";
        }

        return parsed.toLocaleDateString("en-PH", {
            month: "long",
            day: "numeric",
            year: "numeric"
        });
    };

    const updateReviewStatus = async (id, status) => {
        setBusyReviewId(id);
        setError("");
        setNotice("");

        try {
            const apiStatus =
                status === "Archived"
                    ? "hidden"
                    : status.toLowerCase();

            const response = await fetch(
                `${API_BASE_URL}/api/reviews/${id}/status`,
                {
                    method: "PATCH",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        status: apiStatus
                    })
                }
            );

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || "Unable to update this review."
                );
            }

            const updatedReview = payload.review
                ? normalizeReview(payload.review)
                : null;

            setReviews((current) =>
                current.map((review) =>
                    review.id === id
                        ? updatedReview || { ...review, status }
                        : review
                )
            );

            setNotice(
                payload.message ||
                (
                    status === "Archived"
                        ? "Review unpublished successfully."
                        : "Review published successfully."
                )
            );
        } catch (err) {
            setError(err.message || "Unable to update this review.");
        } finally {
            setBusyReviewId(null);
        }
    };

    const deleteReview = async (id) => {
        const review = reviews.find((item) => item.id === id);

        const confirmed = window.confirm(
            `Permanently delete this review from ${review?.customer || "this customer"}? This action cannot be undone.`
        );

        if (!confirmed) return;

        setBusyReviewId(id);
        setError("");
        setNotice("");

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/reviews/${id}`,
                {
                    method: "DELETE",
                    credentials: "include"
                }
            );

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || "Unable to delete this review."
                );
            }

            setReviews((current) =>
                current.filter((item) => item.id !== id)
            );

            setSelectedReviewId((current) =>
                current === id ? null : current
            );

            setNotice(
                payload.message || "Review deleted successfully."
            );
        } catch (err) {
            setError(err.message || "Unable to delete this review.");
        } finally {
            setBusyReviewId(null);
        }
    };

    const getStatusActions = (review) => {
        if (review.status === "Published") {
            return (
                <button
                    type="button"
                    className="customer-reviews-management-action archive"
                    onClick={() => updateReviewStatus(review.id, "Archived")}
                    disabled={busyReviewId === review.id}
                >
                    <Archive size={14} />
                    Unpublish
                </button>
            );
        }

        if (review.status === "Archived") {
            return (
                <button
                    type="button"
                    className="customer-reviews-management-action publish"
                    onClick={() => updateReviewStatus(review.id, "Published")}
                    disabled={busyReviewId === review.id}
                >
                    <Check size={15} />
                    Publish
                </button>
            );
        }

        return (
            <>
                <button
                    type="button"
                    className="customer-reviews-management-action publish"
                    onClick={() => updateReviewStatus(review.id, "Published")}
                    disabled={busyReviewId === review.id}
                >
                    <Check size={15} />
                    Publish
                </button>

                <button
                    type="button"
                    className="customer-reviews-management-action archive"
                    onClick={() => updateReviewStatus(review.id, "Archived")}
                    disabled={busyReviewId === review.id}
                >
                    <Archive size={14} />
                    Archive
                </button>
            </>
        );
    };

    const openReview = (id) => {
        setSelectedReviewId(id);
        setError("");
    };

    const closeReview = () => {
        setSelectedReviewId(null);
    };

    return (
        <div className="customer-reviews-management-page">
            <InventoryBar activePage="Reviews" />

            <main className="customer-reviews-management-main">
                <div className="customer-reviews-management-container">
                    <header className="customer-reviews-management-header">
                        <div>
                            <h1>Reviews</h1>
                            <p>
                                Manage feedback and choose what appears on your website.
                            </p>
                        </div>

                        <button
                            type="button"
                            className="customer-reviews-management-refresh"
                            onClick={() => loadReviews(true)}
                            disabled={refreshing || loading}
                        >
                            <RefreshCw
                                size={15}
                                className={refreshing ? "refreshing" : ""}
                            />
                            {refreshing ? "Refreshing" : "Refresh"}
                        </button>
                    </header>

                    {notice && (
                        <div
                            className="customer-reviews-management-notice"
                            role="status"
                        >
                            <Check size={16} />
                            <span>{notice}</span>
                            <button
                                type="button"
                                onClick={() => setNotice("")}
                                aria-label="Dismiss message"
                            >
                                <X size={15} />
                            </button>
                        </div>
                    )}

                    {error && (
                        <div
                            className="customer-reviews-management-error"
                            role="alert"
                        >
                            <AlertCircle size={16} />
                            <span>{error}</span>
                            <button
                                type="button"
                                onClick={() => loadReviews(true)}
                                disabled={refreshing}
                            >
                                Retry
                            </button>
                        </div>
                    )}

                    <section className="customer-reviews-management-overview">
                        <div className="customer-reviews-management-overview-content">
                            <div className="customer-reviews-management-average">
                                <div className="customer-reviews-management-average-top">
                                    <span className="customer-reviews-management-average-label">
                                        Average rating
                                    </span>
                                    <span className="customer-reviews-management-average-count">
                                        {ratedReviews.length} {ratedReviews.length === 1 ? "rating" : "ratings"}
                                    </span>
                                </div>

                                <div className="customer-reviews-management-average-main">
                                    <strong className="customer-reviews-management-average-value">
                                        {ratedReviews.length > 0 ? averageRating.toFixed(1) : "—"}
                                    </strong>
                                    <div className="customer-reviews-management-average-stars">
                                        <CustomerReviewsManagementStars
                                            rating={Math.round(averageRating)}
                                            size={17}
                                        />
                                    </div>
                                </div>

                                <div className="customer-reviews-management-average-supporting">
                                    Based on {ratedReviews.length} submitted {ratedReviews.length === 1 ? "rating" : "ratings"}
                                </div>
                            </div>

                            <div className="customer-reviews-management-breakdown">
                                <div className="customer-reviews-management-breakdown-header">
                                    <span>Rating distribution</span>
                                    <span>{ratedReviews.length} total</span>
                                </div>

                                <div className="customer-reviews-management-breakdown-rows">
                                    {ratingBreakdown.map((item) => (
                                        <div
                                            className="customer-reviews-management-breakdown-row"
                                            key={item.rating}
                                        >
                                            <span className="customer-reviews-management-breakdown-label">
                                                {item.rating} <Star size={11} fill="currentColor" />
                                            </span>
                                            <div className="customer-reviews-management-breakdown-track">
                                                <span
                                                    className="customer-reviews-management-breakdown-fill"
                                                    style={{ width: `${item.percentage}%` }}
                                                />
                                            </div>
                                            <span className="customer-reviews-management-breakdown-count">
                                                {item.count}
                                            </span>
                                        </div>
                                    ))}
                                </div>

                                <div className="customer-reviews-management-positive-rate">
                                    <span>Positive ratings (4–5 stars)</span>
                                    <strong>{ratedReviews.length > 0 ? `${positiveRatingRate}%` : "—"}</strong>
                                </div>
                            </div>
                        </div>

                        <div className="customer-reviews-management-overview-image">
                            <img src={reviewerImage} alt="Customer sharing feedback" />
                            <div className="customer-reviews-management-overview-image-overlay">
                                <span>YOUR FEEDBACK MATTERS</span>
                                <h2>Every review helps us serve you better.</h2>
                                <p>Thank you for sharing your experience with Chatabs.</p>
                            </div>
                        </div>
                    </section>

                    <section className="customer-reviews-management-toolbar">
                        <div className="customer-reviews-management-filters" role="tablist" aria-label="Filter reviews">
                            {filterOptions.map((filter) => (
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={activeFilter === filter}
                                    key={filter}
                                    className={`customer-reviews-management-filter ${activeFilter === filter ? "active" : ""}`}
                                    onClick={() => setActiveFilter(filter)}
                                >
                                    {filter}
                                    {filter === "Pending" && pendingCount > 0 && (
                                        <span className="customer-reviews-management-filter-count">
                                            {pendingCount}
                                        </span>
                                    )}
                                </button>
                            ))}
                        </div>

                        <label className="customer-reviews-management-search">
                            <Search size={17} />
                            <input
                                type="text"
                                placeholder="Search reviews..."
                                value={searchTerm}
                                onChange={(event) => setSearchTerm(event.target.value)}
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm("")}
                                    aria-label="Clear search"
                                >
                                    <X size={14} />
                                </button>
                            )}
                        </label>
                    </section>

                    <section className="customer-reviews-management-list">
                        {loading ? (
                            <div className="customer-reviews-management-empty">
                                <RefreshCw size={23} />
                                <strong>Loading reviews...</strong>
                            </div>
                        ) : paginatedReviews.length > 0 ? (
                            paginatedReviews.map((review) => (
                                <article
                                    className="customer-reviews-management-card"
                                    key={review.id}
                                >
                                    <div
                                        className="customer-reviews-management-card-main"
                                        role="button"
                                        tabIndex={0}
                                        aria-label={`Read full review from ${review.customer}`}
                                        onClick={() => openReview(review.id)}
                                        onKeyDown={(event) => {
                                            if (event.key === "Enter" || event.key === " ") {
                                                event.preventDefault();
                                                openReview(review.id);
                                            }
                                        }}
                                    >
                                        <div className="customer-reviews-management-customer">
                                            <div className="customer-reviews-management-avatar">
                                                <img src={reviewerImage} alt="" aria-hidden="true" />
                                            </div>
                                            <div className="customer-reviews-management-customer-info">
                                                <strong>{review.customer}</strong>
                                                <span>{formatDate(review.submittedAt)}</span>
                                            </div>
                                        </div>

                                        <div className="customer-reviews-management-review">
                                            <div className="customer-reviews-management-review-header">
                                                <CustomerReviewsManagementStars rating={review.rating} size={16} />
                                                <span className={`customer-reviews-management-status ${review.status.toLowerCase()}`}>
                                                    {review.status}
                                                </span>
                                            </div>

                                            <p className="customer-reviews-management-message">
                                                {review.message || "No written comment was provided."}
                                            </p>

                                            <span className="customer-reviews-management-read-hint">
                                                Click to read full review
                                            </span>
                                        </div>
                                    </div>

                                    <div className="customer-reviews-management-card-footer">
                                        <div className="customer-reviews-management-card-tags">
                                            {review.improvements.slice(0, 3).map((item) => (
                                                <span key={item}>{item}</span>
                                            ))}
                                            {review.improvements.length > 3 && (
                                                <span className="customer-reviews-management-card-tag-more">
                                                    +{review.improvements.length - 3}
                                                </span>
                                            )}
                                        </div>

                                        <div className="customer-reviews-management-actions">
                                            {getStatusActions(review)}
                                            <button
                                                type="button"
                                                className="customer-reviews-management-action delete"
                                                onClick={() => deleteReview(review.id)}
                                                disabled={busyReviewId === review.id}
                                            >
                                                <Trash2 size={14} />
                                                Delete
                                            </button>
                                        </div>
                                    </div>
                                </article>
                            ))
                        ) : (
                            <div className="customer-reviews-management-empty">
                                <MessageSquare size={26} />
                                <strong>
                                    {searchTerm ? "No matching reviews" : "No reviews found"}
                                </strong>
                                <p>
                                    {searchTerm
                                        ? "Try another search term or change the selected filter."
                                        : activeFilter === "All Reviews"
                                            ? "Customer reviews will appear here when submitted."
                                            : `There are no ${activeFilter.toLowerCase()} reviews at the moment.`}
                                </p>
                            </div>
                        )}
                    </section>

                    {!loading && filteredReviews.length > 0 && (
                        <div className="customer-reviews-management-pagination">
                            <span className="customer-reviews-management-pagination-summary">
                                Showing <strong>{firstVisibleReview}–{lastVisibleReview}</strong> of <strong>{filteredReviews.length}</strong> reviews
                            </span>

                            {totalPages > 1 && (
                                <nav className="customer-reviews-management-pagination-controls" aria-label="Review pages">
                                    <button
                                        type="button"
                                        className="customer-reviews-management-page-button previous"
                                        onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                                        disabled={safeCurrentPage === 1}
                                        aria-label="Previous page"
                                    >
                                        <ChevronLeft size={16} />
                                    </button>

                                    {paginationItems.map((item, index) => (
                                        typeof item === "number" ? (
                                            <button
                                                type="button"
                                                key={item}
                                                className={`customer-reviews-management-page-button ${safeCurrentPage === item ? "active" : ""}`}
                                                onClick={() => setCurrentPage(item)}
                                                aria-current={safeCurrentPage === item ? "page" : undefined}
                                            >
                                                {item}
                                            </button>
                                        ) : (
                                            <span
                                                className="customer-reviews-management-pagination-ellipsis"
                                                key={`${item}-${index}`}
                                            >
                                                …
                                            </span>
                                        )
                                    ))}

                                    <button
                                        type="button"
                                        className="customer-reviews-management-page-button next"
                                        onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                                        disabled={safeCurrentPage === totalPages}
                                        aria-label="Next page"
                                    >
                                        <ChevronRight size={16} />
                                    </button>
                                </nav>
                            )}
                        </div>
                    )}
                </div>
            </main>

            {selectedReview && (
                <div
                    className="customer-reviews-management-modal-overlay"
                    onClick={(event) => {
                        if (event.target === event.currentTarget) {
                            closeReview();
                        }
                    }}
                >
                    <section
                        className="customer-reviews-management-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="customer-reviews-management-modal-title"
                    >
                        <header className="customer-reviews-management-modal-header">
                            <div>
                                <h2 id="customer-reviews-management-modal-title">Review Details</h2>
                                <p>Customer feedback submission</p>
                            </div>
                            <button
                                type="button"
                                className="customer-reviews-management-modal-close"
                                onClick={closeReview}
                                aria-label="Close review details"
                            >
                                <X size={19} />
                            </button>
                        </header>

                        <div className="customer-reviews-management-modal-body">
                            <div className="customer-reviews-management-detail-customer">
                                <div className="customer-reviews-management-avatar large">
                                    <img src={reviewerImage} alt="" aria-hidden="true" />
                                </div>
                                <div>
                                    <strong>{selectedReview.customer}</strong>
                                    <span>Submitted {formatDate(selectedReview.submittedAt)}</span>
                                </div>
                                <span className={`customer-reviews-management-status ${selectedReview.status.toLowerCase()}`}>
                                    {selectedReview.status}
                                </span>
                            </div>

                            <div className="customer-reviews-management-detail-section">
                                <span className="customer-reviews-management-detail-label">Rating</span>
                                <div className="customer-reviews-management-rating-detail">
                                    <CustomerReviewsManagementStars rating={selectedReview.rating} size={19} />
                                    <strong>{selectedReview.rating} out of 5</strong>
                                </div>
                            </div>

                            <div className="customer-reviews-management-detail-section">
                                <span className="customer-reviews-management-detail-label">Comments</span>
                                <p className="customer-reviews-management-detail-comment">
                                    {selectedReview.message || "No comment was provided."}
                                </p>
                            </div>

                            <div className="customer-reviews-management-detail-section">
                                <span className="customer-reviews-management-detail-label">What could we improve?</span>
                                {selectedReview.improvements.length > 0 ? (
                                    <div className="customer-reviews-management-improvements">
                                        {selectedReview.improvements.map((item) => (
                                            <span key={item}>{item}</span>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="customer-reviews-management-detail-empty">
                                        No improvement areas selected.
                                    </p>
                                )}
                            </div>

                            <div className="customer-reviews-management-detail-section">
                                <span className="customer-reviews-management-detail-label">How did you dine?</span>
                                <p className="customer-reviews-management-detail-value">
                                    {formatDiningMethod(selectedReview.diningMethod)}
                                </p>
                            </div>
                        </div>

                        <footer className="customer-reviews-management-modal-footer">
                            <button
                                type="button"
                                className="customer-reviews-management-action delete"
                                onClick={() => deleteReview(selectedReview.id)}
                                disabled={busyReviewId === selectedReview.id}
                            >
                                <Trash2 size={14} />
                                Delete
                            </button>
                            <div>
                                {getStatusActions(selectedReview)}
                            </div>
                        </footer>
                    </section>
                </div>
            )}
        </div>
    );
};

export default CustomerReviewsManagement;
