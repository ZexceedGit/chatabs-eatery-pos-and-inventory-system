
import { useEffect, useState } from "react";
import "../../pages-css/ReviewForm.css";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import Logo from "../../assets/images/Logo.png";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const improvementOptions = [
    "Food quality",
    "Slow service",
    "Cleanliness",
    "Order accuracy",
    "Portion size",
    "Other",
];

const ratingLabels = {
    0: "Select a rating",
    1: "Poor",
    2: "Fair",
    3: "Good",
    4: "Very good",
    5: "Excellent",
};

const ReviewForm = () => {
    const [rating, setRating] = useState(0);
    const [improvements, setImprovements] = useState([]);
    const [diningMethod, setDiningMethod] = useState("");
    const [comments, setComments] = useState("");
    const [name, setName] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");

    useEffect(() => {
        if (!successMessage) return;

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                setSuccessMessage("");
            }
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [successMessage]);

    const toggleImprovement = (value) => {
        setImprovements((current) =>
            current.includes(value)
                ? current.filter((item) => item !== value)
                : [...current, value]
        );
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        setError("");

        if (!rating) {
            setError("Please select a star rating before submitting.");
            return;
        }

        setIsSubmitting(true);

        try {
            const response = await fetch(`${API_BASE_URL}/api/reviews`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    customerName: name.trim(),
                    rating,
                    message: comments.trim(),
                    improvements,
                    diningMethod: diningMethod || null,
                }),
            });

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || payload.success === false) {
                throw new Error(
                    payload.message || "Unable to submit your review."
                );
            }

            setSuccessMessage(
                payload.message ||
                "Thank you! Your review has been submitted for approval."
            );

            setRating(0);
            setImprovements([]);
            setDiningMethod("");
            setComments("");
            setName("");
        } catch (submitError) {
            setError(
                submitError.message ||
                "Unable to submit your review. Please try again."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <>
            <Navbar />

            <main className="review-page">
                <div className="review-container">
                    <div className="review-header">
                        <div className="review-logo">
                            <img src={Logo} alt="Chatabs Logo" />
                        </div>

                        <div className="text-header">
                            <h1>Review Form</h1>
                            <p>What's your experience?</p>
                        </div>
                    </div>

                    <div className="review-grid">
                        <section className="review-info">
                            <div className="review-top">
                                <h2>Your voice shapes our kitchen</h2>
                                <p>
                                    Tell us about your visit. It only takes a
                                    minute.
                                </p>
                            </div>

                            <div className="review-middle">
                                <h2>What we're listening for</h2>

                                <div className="review-lists">
                                    <div className="review-list">
                                        <div className="profile-placeholder">
                                            🍽
                                        </div>

                                        <div className="text-content">
                                            <h2>Food</h2>
                                            <p>
                                                Taste, freshness and
                                                presentation.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="review-list">
                                        <div className="profile-placeholder">
                                            ♡
                                        </div>

                                        <div className="text-content">
                                            <h2>Service</h2>
                                            <p>
                                                Friendliness, speed and
                                                attentiveness.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="review-list">
                                        <div className="profile-placeholder">
                                            ★
                                        </div>

                                        <div className="text-content">
                                            <h2>Experience</h2>
                                            <p>
                                                Comfort, cleanliness and
                                                atmosphere.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="review-list">
                                        <div className="profile-placeholder">
                                            +
                                        </div>

                                        <div className="text-content">
                                            <h2>Suggestions</h2>
                                            <p>
                                                Anything you'd like us to
                                                improve.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="review-bottom">
                                <div className="review-box">
                                    <h2>Need help with an order?</h2>

                                    <p>
                                        Please contact us directly so we can
                                        put it right.
                                    </p>

                                    <div className="review-contact">
                                        <i>↓</i>
                                        <h3>(0000) 0000 - 0000</h3>
                                    </div>

                                    <div className="review-contact">
                                        <i>↓</i>
                                        <h3>chatabs@gmail.com</h3>
                                    </div>
                                </div>
                            </div>

                            <div className="visit-us">
                                <h2>Visit us</h2>

                                <p>
                                    Mon–Fri 10:00–21:00
                                    <br />
                                    Sat–Sun 09:00–22:00
                                </p>

                                <p>
                                    Antique Compound,
                                    <br />
                                    Brgy. Malinta, Los Baños, Laguna
                                </p>
                            </div>
                        </section>

                        <section className="form-grid">
                            <div className="form-ask">
                                <div className="text">
                                    <h1>How was your meal?</h1>
                                    <p>
                                        Your feedback helps us improve our food
                                        and services.
                                    </p>
                                </div>

                                <div className="form-icon">
                                    <span>✦</span>
                                </div>
                            </div>

                            <div className="form-divider"></div>

                            <form
                                className="review-form-content"
                                onSubmit={handleSubmit}
                            >
                                <div className="rating-section">
                                    <div
                                        className="rating-stars"
                                        role="radiogroup"
                                        aria-label="Your rating"
                                    >
                                        {[1, 2, 3, 4, 5].map((value) => (
                                            <label
                                                key={value}
                                                className={
                                                    value <= rating
                                                        ? "active"
                                                        : ""
                                                }
                                            >
                                                <input
                                                    type="radio"
                                                    name="rating"
                                                    value={value}
                                                    checked={rating === value}
                                                    onChange={() =>
                                                        setRating(value)
                                                    }
                                                />

                                                <span
                                                    style={{
                                                        color:
                                                            value <= rating
                                                                ? "#F5B82E"
                                                                : "#D4D4D4",
                                                    }}
                                                >
                                                    ★
                                                </span>
                                            </label>
                                        ))}
                                    </div>

                                    <div className="rating-indicator">
                                        <span>
                                            {ratingLabels[rating]}
                                        </span>
                                    </div>
                                </div>

                                <div className="form-section">
                                    <div className="section-heading">
                                        <h2>What could we improve?</h2>
                                    </div>

                                    <div className="choice-grid improvement-grid">
                                        {improvementOptions.map((option) => (
                                            <label
                                                className="choice-button"
                                                key={option}
                                            >
                                                <input
                                                    type="checkbox"
                                                    name="improvements"
                                                    value={option}
                                                    checked={improvements.includes(
                                                        option
                                                    )}
                                                    onChange={() =>
                                                        toggleImprovement(
                                                            option
                                                        )
                                                    }
                                                />

                                                <span>{option}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>

                                <div className="form-section">
                                    <div className="section-heading">
                                        <h2>How did you dine?</h2>
                                    </div>

                                    <div className="choice-grid dine-grid">
                                        <label className="choice-button">
                                            <input
                                                type="radio"
                                                name="dining"
                                                value="dine_in"
                                                checked={
                                                    diningMethod === "dine_in"
                                                }
                                                onChange={() =>
                                                    setDiningMethod("dine_in")
                                                }
                                            />

                                            <span>Dine in</span>
                                        </label>

                                        <label className="choice-button">
                                            <input
                                                type="radio"
                                                name="dining"
                                                value="takeout"
                                                checked={
                                                    diningMethod === "takeout"
                                                }
                                                onChange={() =>
                                                    setDiningMethod("takeout")
                                                }
                                            />

                                            <span>Take out</span>
                                        </label>

                                        <label className="choice-button">
                                            <input
                                                type="radio"
                                                name="dining"
                                                value="delivery"
                                                checked={
                                                    diningMethod === "delivery"
                                                }
                                                onChange={() =>
                                                    setDiningMethod("delivery")
                                                }
                                            />

                                            <span>Delivery</span>
                                        </label>
                                    </div>
                                </div>

                                <div className="form-section">
                                    <div className="section-heading section-heading-between">
                                        <h2>Comments</h2>
                                        <span>Optional</span>
                                    </div>

                                    <textarea
                                        className="review-comments"
                                        name="comments"
                                        rows="5"
                                        placeholder="Share your thoughts..."
                                        value={comments}
                                        onChange={(event) =>
                                            setComments(event.target.value)
                                        }
                                        maxLength={5000}
                                    />
                                </div>

                                <div className="form-section">
                                    <div className="section-heading section-heading-between">
                                        <h2>Your name</h2>
                                        <span>Optional</span>
                                    </div>

                                    <input
                                        className="review-name"
                                        type="text"
                                        name="name"
                                        placeholder="Your name"
                                        value={name}
                                        onChange={(event) =>
                                            setName(event.target.value)
                                        }
                                        maxLength={120}
                                    />
                                </div>

                                {error && (
                                    <p
                                        role="alert"
                                        style={{
                                            color: "#b42318",
                                            fontSize: "13px",
                                            lineHeight: 1.5,
                                        }}
                                    >
                                        {error}
                                    </p>
                                )}

                                <button
                                    type="submit"
                                    className="submit-review"
                                    disabled={isSubmitting}
                                >
                                    {isSubmitting
                                        ? "Submitting..."
                                        : "Submit Review"}

                                    <span>→</span>
                                </button>
                            </form>
                        </section>
                    </div>
                </div>
            </main>

            {successMessage && (
                <div
                    className="review-success-overlay"
                    onClick={() => setSuccessMessage("")}
                    role="presentation"
                >
                    <section
                        className="review-success-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="review-success-title"
                        aria-describedby="review-success-description"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <button
                            type="button"
                            className="review-success-close"
                            onClick={() => setSuccessMessage("")}
                            aria-label="Close confirmation"
                        >
                            &times;
                        </button>

                        <div className="review-success-icon">
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                aria-hidden="true"
                            >
                                <path
                                    d="M5 12.5L9.5 17L19 7.5"
                                    stroke="currentColor"
                                    strokeWidth="2.3"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                            </svg>
                        </div>

                        <span className="review-success-eyebrow">
                            FEEDBACK RECEIVED
                        </span>

                        <h2 id="review-success-title">
                            Thank You!
                        </h2>

                        <p id="review-success-description">
                            {successMessage}
                        </p>

                        <div className="review-success-divider"></div>

                        <p className="review-success-note">
                            We appreciate you taking the time to help us
                            improve the Chatabs experience.
                        </p>

                        <button
                            type="button"
                            className="review-success-done"
                            onClick={() => setSuccessMessage("")}
                        >
                            Done
                            <span>→</span>
                        </button>
                    </section>
                </div>
            )}

            <Footer />
        </>
    );
};

export default ReviewForm;
