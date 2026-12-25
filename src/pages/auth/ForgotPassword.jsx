import { useState } from "react";
import {
    ArrowLeft,
    UserRound,
    ShieldCheck,
    CheckCircle2
} from "lucide-react";
import "../../pages-css/ForgotPassword.css";

const API_BASE = (
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`
).replace(/\/$/, "");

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
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    username: normalizedUsername
                })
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
            <header className="forgot-password-header">
                <a href="/login" className="forgot-password-brand">
                    <span className="forgot-password-brand-mark">C</span>
                    <span>CHATABS</span>
                </a>

                <div className="forgot-password-header-note">
                    <ShieldCheck size={15} />
                    <span>Account Security</span>
                </div>
            </header>

            <section className="forgot-password-content">
                <div className="forgot-password-card">
                    {submitted ? (
                        <div className="forgot-password-success">
                            <div className="forgot-password-success-icon">
                                <CheckCircle2 size={28} />
                            </div>

                            <span className="forgot-password-eyebrow">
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

                            <a
                                href="/login"
                                className="forgot-password-submit"
                            >
                                Return to sign in
                            </a>
                        </div>
                    ) : (
                        <>
                            <div className="forgot-password-icon">
                                <UserRound size={23} strokeWidth={1.7} />
                            </div>

                            <div className="forgot-password-heading">
                                <span className="forgot-password-eyebrow">
                                    ACCOUNT RECOVERY
                                </span>

                                <h1>Forgot your password?</h1>

                                <p>
                                    Enter your Chatabs username. We'll find the
                                    email address registered to your account and
                                    send you a secure password reset link.
                                </p>
                            </div>

                            <form
                                className="forgot-password-form"
                                onSubmit={handleSubmit}
                            >
                                <div className="forgot-password-field">
                                    <label htmlFor="forgot-username">
                                        Username
                                    </label>

                                    <div className="forgot-password-input-wrap">
                                        <UserRound size={17} />

                                        <input
                                            id="forgot-username"
                                            type="text"
                                            placeholder="Enter your Chatabs username"
                                            value={username}
                                            onChange={(event) =>
                                                setUsername(event.target.value)
                                            }
                                            autoComplete="username"
                                            minLength={3}
                                            maxLength={50}
                                            required
                                        />
                                    </div>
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
                        </>
                    )}

                    <div className="forgot-password-footer">
                        <a href="/login">
                            <ArrowLeft size={15} />
                            Back to sign in
                        </a>
                    </div>
                </div>

                <p className="forgot-password-bottom-note">
                    <ShieldCheck size={14} />
                    Your account security matters. Keep your credentials private.
                </p>
            </section>

            <footer className="forgot-password-page-footer">
                <span>CHATABS POS & INVENTORY SYSTEM</span>
                <span>© {new Date().getFullYear()} Chatabs</span>
            </footer>
        </main>
    );
};

export default ForgotPassword;
