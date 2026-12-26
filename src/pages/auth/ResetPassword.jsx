
import { useState } from "react";
import {
    ArrowLeft,
    Eye,
    EyeOff,
    LockKeyhole,
    Check,
    ShieldCheck
} from "lucide-react";
import "../../pages-css/ResetPassword.css";

const ResetPassword = () => {
    const token = new URLSearchParams(window.location.search).get("token") || "";

    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState(false);

    const requirements = [
        {
            label: "At least 8 characters",
            valid: password.length >= 8
        },
        {
            label: "At least one uppercase letter",
            valid: /[A-Z]/.test(password)
        },
        {
            label: "At least one number",
            valid: /[0-9]/.test(password)
        }
    ];

    const strength = requirements.filter((item) => item.valid).length;

    const API_BASE = (
        import.meta.env.VITE_API_URL ||
        `${window.location.protocol}//${window.location.hostname}:3000`
    ).replace(/\/$/, "");

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");

        if (!token) {
            setError(
                "Your password reset link is invalid or missing. Please request a new one."
            );
            return;
        }

        if (password.length < 8) {
            setError("Your password must contain at least 8 characters.");
            return;
        }

        if (!/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
            setError(
                "Your password must include an uppercase letter and a number."
            );
            return;
        }

        if (password !== confirmPassword) {
            setError("Your passwords do not match.");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(`${API_BASE}/api/auth/reset-password`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    token,
                    newPassword: password
                })
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to reset your password. Please try again."
                );
            }

            setSuccess(true);
            setPassword("");
            setConfirmPassword("");
        } catch (err) {
            setError(
                err.message || "Something went wrong. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="reset-password-page">
            <header className="reset-password-header">
                <a href="/login" className="reset-password-brand">
                    <span className="reset-password-brand-mark">C</span>
                    <span>CHATABS</span>
                </a>

                <div className="reset-password-header-note">
                    <ShieldCheck size={15} />
                    <span>Account Security</span>
                </div>
            </header>

            <section className="reset-password-content">
                <div className="reset-password-card">
                    {!success && (
                        <div className="reset-password-icon">
                            <LockKeyhole size={23} strokeWidth={1.7} />
                        </div>
                    )}

                    {success ? (
                        <div className="reset-password-success">
                            <div className="reset-password-success-icon">
                                <Check size={27} strokeWidth={2} />
                            </div>

                            <span className="reset-password-eyebrow">
                                PASSWORD UPDATED
                            </span>

                            <h1>You're all set.</h1>

                            <p>
                                Your password has been successfully changed.
                                You can now sign in using your new password.
                            </p>

                            <a
                                href="/login"
                                className="reset-password-submit"
                            >
                                Continue to login
                                <ArrowLeft
                                    size={17}
                                    className="reset-password-button-arrow"
                                />
                            </a>
                        </div>
                    ) : (
                        <>
                            <div className="reset-password-heading">
                                <span className="reset-password-eyebrow">
                                    ACCOUNT RECOVERY
                                </span>

                                <h1>Create a new password</h1>

                                <p>
                                    Choose a strong password to secure your
                                    Chatabs account. Make sure it's something
                                    you haven't used before.
                                </p>
                            </div>

                            {!token && (
                                <div className="reset-password-error">
                                    Your reset link is missing or invalid.
                                    Please use the link provided in your
                                    password reset email.
                                </div>
                            )}

                            <form
                                className="reset-password-form"
                                onSubmit={handleSubmit}
                            >
                                <div className="reset-password-field">
                                    <label htmlFor="new-password">
                                        New password
                                    </label>

                                    <div className="reset-password-input-wrap">
                                        <input
                                            id="new-password"
                                            type={showPassword ? "text" : "password"}
                                            placeholder="Enter your new password"
                                            value={password}
                                            onChange={(event) =>
                                                setPassword(event.target.value)
                                            }
                                            autoComplete="new-password"
                                            required
                                            minLength={8}
                                        />

                                        <button
                                            type="button"
                                            className="reset-password-toggle"
                                            onClick={() =>
                                                setShowPassword(!showPassword)
                                            }
                                            aria-label={
                                                showPassword
                                                    ? "Hide password"
                                                    : "Show password"
                                            }
                                        >
                                            {showPassword ? (
                                                <EyeOff size={18} />
                                            ) : (
                                                <Eye size={18} />
                                            )}
                                        </button>
                                    </div>
                                </div>

                                <div className="reset-password-requirements">
                                    <div className="reset-password-strength">
                                        <span>Password strength</span>

                                        <span
                                            className={`reset-password-strength-label strength-${strength}`}
                                        >
                                            {password.length === 0
                                                ? "Not entered"
                                                : strength === 3
                                                    ? "Strong"
                                                    : strength === 2
                                                        ? "Fair"
                                                        : "Weak"}
                                        </span>
                                    </div>

                                    <div className="reset-password-strength-bars">
                                        {[1, 2, 3].map((bar) => (
                                            <span
                                                key={bar}
                                                className={
                                                    strength >= bar
                                                        ? `active strength-active-${strength}`
                                                        : ""
                                                }
                                            />
                                        ))}
                                    </div>

                                    <div className="reset-password-checklist">
                                        {requirements.map((item) => (
                                            <div
                                                key={item.label}
                                                className={
                                                    item.valid
                                                        ? "requirement-valid"
                                                        : ""
                                                }
                                            >
                                                <span className="reset-password-check">
                                                    {item.valid && <Check size={11} />}
                                                </span>

                                                <span>{item.label}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="reset-password-field">
                                    <label htmlFor="confirm-password">
                                        Confirm new password
                                    </label>

                                    <div className="reset-password-input-wrap">
                                        <input
                                            id="confirm-password"
                                            type={
                                                showConfirmPassword
                                                    ? "text"
                                                    : "password"
                                            }
                                            placeholder="Re-enter your new password"
                                            value={confirmPassword}
                                            onChange={(event) =>
                                                setConfirmPassword(event.target.value)
                                            }
                                            autoComplete="new-password"
                                            required
                                        />

                                        <button
                                            type="button"
                                            className="reset-password-toggle"
                                            onClick={() =>
                                                setShowConfirmPassword(
                                                    !showConfirmPassword
                                                )
                                            }
                                            aria-label={
                                                showConfirmPassword
                                                    ? "Hide password"
                                                    : "Show password"
                                            }
                                        >
                                            {showConfirmPassword ? (
                                                <EyeOff size={18} />
                                            ) : (
                                                <Eye size={18} />
                                            )}
                                        </button>
                                    </div>

                                    {confirmPassword &&
                                        password !== confirmPassword && (
                                            <span className="reset-password-mismatch">
                                                Passwords do not match.
                                            </span>
                                        )}
                                </div>

                                {error && (
                                    <div
                                        className="reset-password-error"
                                        role="alert"
                                    >
                                        {error}
                                    </div>
                                )}

                                <button
                                    type="submit"
                                    className="reset-password-submit"
                                    disabled={loading || !token}
                                >
                                    {loading
                                        ? "Updating password..."
                                        : "Update password"}
                                </button>
                            </form>
                        </>
                    )}

                    <div className="reset-password-footer">
                        <a href="/login">
                            <ArrowLeft size={15} />
                            Back to sign in
                        </a>
                    </div>
                </div>

                <p className="reset-password-bottom-note">
                    <ShieldCheck size={14} />
                    Your account security matters. Keep your password private.
                </p>
            </section>

            <footer className="reset-password-page-footer">
                <span>CHATABS POS & INVENTORY SYSTEM</span>
                <span>© {new Date().getFullYear()} Chatabs</span>
            </footer>
        </main>
    );
};

export default ResetPassword;
