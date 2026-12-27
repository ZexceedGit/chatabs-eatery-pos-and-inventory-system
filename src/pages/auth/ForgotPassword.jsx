import { useState } from "react";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import "../../pages-css/ForgotPassword.css";
import logo from "../../assets/images/logo.png";
import forgotIllustration from "../../assets/images/forgot_illustrations.png";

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
    <div className="forgot-password-illustration">
        <img
            src={forgotIllustration}
            alt="Account recovery illustration"
        />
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
                            Recover your account and get back to managing Chatabs.
                        </p>
                    </div>

                    <RecoveryIllustration />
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
            </section>
        </main>
    );
};

export default ForgotPassword;