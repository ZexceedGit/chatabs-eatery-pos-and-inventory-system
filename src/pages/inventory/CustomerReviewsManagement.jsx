import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Eye,
  EyeOff,
  MessageSquare,
  Search,
  Star,
  Trash2,
  X,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import InventoryBar from "../../components/InventoryBar/InventoryBar";
import "../../pages-css/CustomerReviewsManagement.css";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:3000`;

const filterOptions = ["All Reviews", "Pending", "Published", "Hidden"];

const normalizeImprovements = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string" || !value.trim()) return [];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const normalizeReview = (review) => ({
  id: String(review.id),
  customer: review.customer ?? review.customerName ?? review.customer_name ?? "Anonymous",
  rating: Number(review.rating) || 0,
  message: review.message || "",
  improvements: normalizeImprovements(review.improvements),
  diningMethod: review.diningMethod ?? review.dining_method ?? null,
  submittedAt: String(review.submittedAt ?? review.submitted_at ?? "").slice(0, 10),
  status: String(review.status || "pending").charAt(0).toUpperCase() + String(review.status || "pending").slice(1),
});

const formatDiningMethod = (value) => ({
  dine_in: "Dine in",
  takeout: "Take out",
  delivery: "Delivery",
}[value] || "—");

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
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyReviewId, setBusyReviewId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadReviews = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/reviews`, {
        credentials: "include",
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok || payload.success === false) {
        throw new Error(payload.message || "Unable to load customer reviews.");
      }

      setReviews(Array.isArray(payload.reviews) ? payload.reviews.map(normalizeReview) : []);
    } catch (err) {
      setError(err.message || "Unable to connect to the reviews service.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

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
          activeFilter === "All Reviews" || review.status === activeFilter;
        const matchesSearch =
          review.customer.toLowerCase().includes(search) ||
          review.message.toLowerCase().includes(search);
        return matchesFilter && matchesSearch;
      })
      .sort(
        (first, second) =>
          new Date(`${second.submittedAt}T00:00:00`) -
          new Date(`${first.submittedAt}T00:00:00`)
      );
  }, [reviews, activeFilter, searchTerm]);

  const formatDate = (date) => {
    if (!date) return "—";
    const parsed = new Date(`${date}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return "—";
    return parsed.toLocaleDateString("en-PH", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const getInitials = (name) =>
    name
      .split(" ")
      .map((part) => part.replace(".", "")[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

  const updateReviewStatus = async (id, status) => {
    setBusyReviewId(id);
    setError("");
    setNotice("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/reviews/${id}/status`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: status.toLowerCase() }),
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok || payload.success === false) {
        throw new Error(payload.message || "Unable to update this review.");
      }

      const updatedReview = payload.review ? normalizeReview(payload.review) : null;
      setReviews((current) =>
        current.map((review) =>
          review.id === id
            ? updatedReview || { ...review, status }
            : review
        )
      );
      setNotice(payload.message || `Review ${status.toLowerCase()} successfully.`);
    } catch (err) {
      setError(err.message || "Unable to update this review.");
    } finally {
      setBusyReviewId(null);
    }
  };

  const deleteReview = async (id) => {
    const review = reviews.find((item) => item.id === id);
    const confirmed = window.confirm(
      `Are you sure you want to delete the review from ${review?.customer || "this customer"}?`
    );
    if (!confirmed) return;

    setBusyReviewId(id);
    setError("");
    setNotice("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/reviews/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok || payload.success === false) {
        throw new Error(payload.message || "Unable to delete this review.");
      }

      setReviews((current) => current.filter((item) => item.id !== id));
      setSelectedReviewId(null);
      setNotice(payload.message || "Review deleted successfully.");
    } catch (err) {
      setError(err.message || "Unable to delete this review.");
    } finally {
      setBusyReviewId(null);
    }
  };

  return (
    <div className="customer-reviews-management-page">
      <InventoryBar activePage="Reviews" />

      <main className="customer-reviews-management-main">
        <div className="customer-reviews-management-container">
          <header className="customer-reviews-management-header">
            <div>
              <span className="customer-reviews-management-eyebrow">
                WEBSITE CONTENT
              </span>
              <h1>Customer Reviews</h1>
              <p>
                Manage customer feedback and choose which reviews appear on
                the promotional website.
              </p>
            </div>
            <button
              type="button"
              onClick={() => loadReviews(true)}
              disabled={refreshing || loading}
              className="customer-reviews-management-view-button"
            >
              <RefreshCw size={15} />
              <span>{refreshing ? "Refreshing" : "Refresh"}</span>
            </button>
          </header>

          {notice && (
            <div className="customer-reviews-management-notice" role="status">
              <Check size={15} />
              <span>{notice}</span>
              <button type="button" onClick={() => setNotice("")} aria-label="Dismiss message">
                <X size={15} />
              </button>
            </div>
          )}

          {error && (
            <div className="customer-reviews-management-error" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
              <button type="button" onClick={() => loadReviews(true)}>Retry</button>
            </div>
          )}

          <section className="customer-reviews-management-content">
            <div className="customer-reviews-management-content-header">
              <div>
                <h2>Submitted Reviews</h2>
                <p>Browse, read, and manage customer feedback.</p>
              </div>

              <div className="customer-reviews-management-search">
                <Search size={17} />
                <input
                  type="text"
                  placeholder="Search customer or review..."
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                />
              </div>
            </div>

            <div className="customer-reviews-management-filters">
              {filterOptions.map((filter) => (
                <button
                  type="button"
                  key={filter}
                  className={`customer-reviews-management-filter-button ${activeFilter === filter ? "active" : ""}`}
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

            <div className="customer-reviews-management-table-wrapper">
              <table className="customer-reviews-management-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Review</th>
                    <th>Rating</th>
                    <th>Date Submitted</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan="6">
                        <div className="customer-reviews-management-empty">
                          <RefreshCw size={22} />
                          <h3>Loading reviews...</h3>
                        </div>
                      </td>
                    </tr>
                  ) : filteredReviews.length > 0 ? (
                    filteredReviews.map((review) => (
                      <tr key={review.id}>
                        <td>
                          <div className="customer-reviews-management-customer">
                            <div className="customer-reviews-management-avatar">
                              {getInitials(review.customer)}
                            </div>
                            <strong>{review.customer}</strong>
                          </div>
                        </td>
                        <td>
                          <p className="customer-reviews-management-message-preview">
                            {review.message}
                          </p>
                        </td>
                        <td>
                          <CustomerReviewsManagementStars rating={review.rating} size={14} />
                        </td>
                        <td className="customer-reviews-management-date">
                          {formatDate(review.submittedAt)}
                        </td>
                        <td>
                          <span className={`customer-reviews-management-status ${review.status.toLowerCase()}`}>
                            {review.status}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="customer-reviews-management-view-button"
                            onClick={() => setSelectedReviewId(review.id)}
                          >
                            <Eye size={15} />
                            <span>Read</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="6">
                        <div className="customer-reviews-management-empty">
                          <MessageSquare size={25} />
                          <h3>No reviews found</h3>
                          <p>
                            {searchTerm
                              ? "Try another search term or change the selected filter."
                              : "There are no reviews under this category yet."}
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="customer-reviews-management-table-footer">
              <span>Showing {filteredReviews.length} of {reviews.length} reviews</span>
            </div>
          </section>
        </div>
      </main>

      {selectedReview && (
        <div
          className="customer-reviews-management-modal-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) setSelectedReviewId(null);
          }}
        >
          <section
            className="customer-reviews-management-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-reviews-management-modal-title"
          >
            <div className="customer-reviews-management-modal-header">
              <div>
                <span className="customer-reviews-management-eyebrow">CUSTOMER FEEDBACK</span>
                <h2 id="customer-reviews-management-modal-title">Review Details</h2>
              </div>
              <button
                type="button"
                className="customer-reviews-management-modal-close"
                onClick={() => setSelectedReviewId(null)}
                aria-label="Close review details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="customer-reviews-management-modal-body">
              <div className="customer-reviews-management-detail-customer">
                <div className="customer-reviews-management-avatar large">
                  {getInitials(selectedReview.customer)}
                </div>
                <div>
                  <strong>{selectedReview.customer}</strong>
                  <span>Customer</span>
                </div>
              </div>

              <div className="customer-reviews-management-detail-meta">
                <div>
                  <span>Rating</span>
                  <CustomerReviewsManagementStars rating={selectedReview.rating} size={18} />
                </div>
                <div>
                  <span>Date Submitted</span>
                  <strong>{formatDate(selectedReview.submittedAt)}</strong>
                </div>
                <div>
                  <span>Current Status</span>
                  <span className={`customer-reviews-management-status ${selectedReview.status.toLowerCase()}`}>
                    {selectedReview.status}
                  </span>
                </div>
              </div>

              <div className="customer-reviews-management-detail-message">
                <span>Customer's Review</span>
                <p>{selectedReview.message || "No written comment provided."}</p>
              </div>

              {selectedReview.improvements.length > 0 && (
                <div className="customer-reviews-management-detail-message">
                  <span>Areas to Improve</span>
                  <p>{selectedReview.improvements.join(", ")}</p>
                </div>
              )}

              {selectedReview.diningMethod && (
                <div className="customer-reviews-management-detail-message">
                  <span>Dining Method</span>
                  <p>{formatDiningMethod(selectedReview.diningMethod)}</p>
                </div>
              )}
            </div>

            <div className="customer-reviews-management-modal-footer">
              <button
                type="button"
                className="customer-reviews-management-delete-button"
                onClick={() => deleteReview(selectedReview.id)}
                disabled={busyReviewId === selectedReview.id}
              >
                <Trash2 size={16} />
                Delete
              </button>

              {selectedReview.status === "Published" ? (
                <button
                  type="button"
                  className="customer-reviews-management-hide-button"
                  onClick={() => updateReviewStatus(selectedReview.id, "Hidden")}
                  disabled={busyReviewId === selectedReview.id}
                >
                  <EyeOff size={16} />
                  Hide from Website
                </button>
              ) : (
                <button
                  type="button"
                  className="customer-reviews-management-publish-button"
                  onClick={() => updateReviewStatus(selectedReview.id, "Published")}
                  disabled={busyReviewId === selectedReview.id}
                >
                  <Check size={17} />
                  Publish on Website
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

export default CustomerReviewsManagement;
