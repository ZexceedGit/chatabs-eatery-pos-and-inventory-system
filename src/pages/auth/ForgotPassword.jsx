import { useState } from "react";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import "../../pages-css/ForgotPassword.css";
import logo from "../../assets/images/logo.png";

const API_BASE = (
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`
).replace(/\/$/, "");

const BrandLogo = () => (
    <a href="/login" className="forgot-password-brand">
        <img src={logo} alt="Chatabs" />
    </a>
);

const RecoveryIllustration = () => (
    <div className="forgot-password-illustration" aria-hidden="true">
        <svg viewBox="0 0 260 220" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="130" cy="110" r="94" fill="#FFF5D8" />
            <circle cx="130" cy="110" r="75" fill="#FFE8A1" />
            <path d="M130 35L181 56V102C181 139 159 168 130 183C101 168 79 139 79 102V56L130 35Z" fill="#FFC107" fillOpacity="0.3" />
            <rect x="79" y="92" width="102" height="86" rx="17" fill="#FFFFFF" stroke="#E9D8A7" strokeWidth="2" />
            <path d="M101 92V76C101 59.984 113.984 47 130 47C146.016 47 159 59.984 159 76V92" stroke="#292929" strokeWidth="9" strokeLinecap="round" />
            <circle cx="130" cy="125" r="12" fill="#FFC107" />
            <path d="M130 137V151" stroke="#292929" strokeWidth="7" strokeLinecap="round" />
            <circle cx="194" cy="68" r="18" fill="#FFFFFF" />
            <path d="M186 68L192 74L203 62" stroke="#B88B0D" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="58" cy="135" r="13" fill="#FFFFFF" />
            <path d="M53 135L57 139L64 130" stroke="#B88B0D" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="196" cy="163" r="5" fill="#D8A400" />
            <circle cx="62" cy="75" r="5" fill="#D8A400" />
            <path d="M210 111L215 121L225 126L215 131L210 141L205 131L195 126L205 121L210 111Z" fill="#FFFFFF" />
        </svg>
    </div>
);

const ForgotPassword = () => {
    const [username, setUsername] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [submitted, setSubmitted] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");

        const normalizedUsername = username.trim();

        if (!normalizedUsername) {
            setError("Please enter your Chatabs username.");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(`${API_BASE}/api/auth/forgot-password`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    username: normalizedUsername,
                }),
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to process your request. Please try again."
                );
            }

            setSubmitted(true);
        } catch (err) {
            setError(
                err.message || "Something went wrong. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="forgot-password-page">
            <div
                className="forgot-password-background-decoration"
                aria-hidden="true"
            />

            <section className="forgot-password-left">
                <div className="forgot-password-left-content">
                    <div className="forgot-password-hero-copy">
                        <span className="forgot-password-eyebrow">
                            ACCOUNT RECOVERY
                        </span>

                        <h1>
                            Let's get you
                            <span> back in.</span>
                        </h1>

                        <p>
                            Your business is right where you left it. Recover
                            your account and get back to managing Chatabs.
                        </p>
                    </div>

                    <RecoveryIllustration />
                </div>

                <div className="forgot-password-left-footer">
                    CHATABS POS & INVENTORY SYSTEM
                </div>
            </section>

            <section className="forgot-password-shell">
                <div className="forgot-password-content">
                    {submitted ? (
                        <div className="forgot-password-success">
                            <BrandLogo />

                            <div className="forgot-password-success-icon">
                                <CheckCircle2 size={29} />
                            </div>

                            <span className="forgot-password-success-label">
                                REQUEST RECEIVED
                            </span>

                            <h1>Check your inbox.</h1>

                            <p>
                                If an active account matches that username,
                                password reset instructions will be sent to
                                its registered email address.
                            </p>

                            <p className="forgot-password-secondary-text">
                                Please also check your spam or junk folder.
                            </p>

                            <a href="/login" className="forgot-password-submit">
                                Return to sign in
                            </a>
                        </div>
                    ) : (
                        <div className="forgot-password-form-area">
                            <BrandLogo />

                            <div className="forgot-password-form-intro">
                                <h1>Forgot password?</h1>

                                <p>
                                    No worries. Enter your username below and
                                    we'll send a secure reset link to your
                                    registered email address.
                                </p>
                            </div>

                            <form
                                className="forgot-password-form"
                                onSubmit={handleSubmit}
                            >
                                <div className="forgot-password-field">
                                    <label htmlFor="forgot-username">
                                        Chatabs Username
                                    </label>

                                    <input
                                        id="forgot-username"
                                        type="text"
                                        placeholder="Enter your username"
                                        value={username}
                                        onChange={(event) => {
                                            setUsername(event.target.value);
                                            setError("");
                                        }}
                                        autoComplete="username"
                                        minLength={3}
                                        maxLength={50}
                                        required
                                    />
                                </div>

                                {error && (
                                    <div
                                        className="forgot-password-error"
                                        role="alert"
                                    >
                                        {error}
                                    </div>
                                )}

                                <button
                                    type="submit"
                                    className="forgot-password-submit"
                                    disabled={loading || !username.trim()}
                                >
                                    {loading
                                        ? "Sending instructions..."
                                        : "Send reset instructions"}
                                </button>
                            </form>
                        </div>
                    )}
                </div>

                <footer className="forgot-password-footer">
                    <a href="/login">
                        <ArrowLeft size={15} />
                        Back to sign in
                    </a>
                </footer>

                <div className="forgot-password-page-footer">
                    <span>CHATABS POS</span>
                    <span>© {new Date().getFullYear()} Chatabs</span>
                </div>
            </section>
        </main>
    );
};

export default ForgotPassword;