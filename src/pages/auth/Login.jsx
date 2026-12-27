import { useEffect, useState } from 'react';
import '../../pages-css/Login.css';
import Logo from '../../assets/images/Logo.png';

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const getGreetingData = () => {
    const hour = Number(
        new Intl.DateTimeFormat('en-PH', {
            timeZone: 'Asia/Manila',
            hour: '2-digit',
            hourCycle: 'h23',
        }).format(new Date())
    );

    if (hour >= 5 && hour < 12) {
        return {
            greeting: 'Morning',
            message: 'Ready na po ba tayong simulan ang araw?',
        };
    }

    if (hour >= 12 && hour < 17) {
        return {
            greeting: 'Afternoon',
            message: 'Kumusta po ang araw ninyo? Tuloy lang po tayo.',
        };
    }

    return {
        greeting: 'Evening',
        message: "Let's make sure everything is in order po.",
    };
};

const Login = ({ onLoginSuccess }) => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [successUser, setSuccessUser] = useState(null);
    const [greetingData, setGreetingData] = useState(getGreetingData);

    useEffect(() => {
        const greetingTimer = window.setInterval(() => {
            setGreetingData(getGreetingData());
        }, 60000);

        return () => window.clearInterval(greetingTimer);
    }, []);

    useEffect(() => {
        if (!successUser) return;

        const redirectTimer = window.setTimeout(() => {
            onLoginSuccess(successUser);
        }, 1400);

        return () => window.clearTimeout(redirectTimer);
    }, [successUser, onLoginSuccess]);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError('');
        setIsSubmitting(true);

        try {
            const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify({
                    username: username.trim(),
                    password,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Login failed.');
            }

            setSuccessUser(data.user);
        } catch (error) {
            setError(
                error.message ||
                'Unable to connect to the server. Check your network connection.'
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="login-page">
            <div className="login-left">
                <div className="login-logo">
                    <img src={Logo} alt="Chatabs Logo" />
                </div>

                <div className="login-content">
                    <div className="login-heading">
                        <h1>
                            {greetingData.greeting}, Sir{' '}
                            <span className="ignited1">Richard!</span>
                            <span className="greeting-emoji">👋</span>
                        </h1>

                        <p>{greetingData.message}</p>
                    </div>

                    <div className="login-form-container">
                        <form className="login-form" onSubmit={handleSubmit}>
                            <div className="form-group">
                                <label htmlFor="username">Username</label>
                                <input
                                    type="text"
                                    id="username"
                                    placeholder="Enter your username"
                                    autoComplete="username"
                                    value={username}
                                    onChange={(event) => setUsername(event.target.value)}
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="password">Password</label>
                                <input
                                    type="password"
                                    id="password"
                                    placeholder="Enter your password"
                                    autoComplete="current-password"
                                    value={password}
                                    onChange={(event) => setPassword(event.target.value)}
                                    required
                                />
                            </div>

                            <div className="login-options">
                                <label className="remember-me">
                                    <input type="checkbox" />
                                    <span>Remember me</span>
                                </label>

                                <a href="/forgot-password">
                                    Forgot password?
                                </a>
                            </div>

                            {error && (
                                <p className="login-error" role="alert">
                                    {error}
                                </p>
                            )}

                            <button
                                className="login-button"
                                type="submit"
                                disabled={isSubmitting || !!successUser}
                            >
                                {isSubmitting
                                    ? 'Signing in...'
                                    : 'Login to Dashboard'}
                                <span>→</span>
                            </button>
                        </form>

                        <div className="login-cashier-link">
                            <p>Employee access?</p>
                            <a href="/cashier">
                                Cashier Sign In
                                <span>→</span>
                            </a>
                        </div>
                    </div>
                </div>

                <div className="login-copyright">
                    <p>© 2026 Chatabs Eatery. All rights reserved.</p>
                </div>
            </div>

            <div className="login-right">
                <div className="login-right-overlay"></div>

                <div className="login-right-content">
                    <p>
                        “From our little kitchen to your table, every meal is made with
                        care, served with heart, and inspired by the flavors we grew
                        up loving.”
                    </p>

                    <div className="login-image-author">
                        <h4>Mr. Richard Dumalanta</h4>
                        <span>Owner</span>
                    </div>
                </div>
            </div>

            {successUser && (
                <div className="login-success-overlay">
                    <div
                        className="login-success-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="login-success-title"
                    >
                        <div className="login-success-icon">
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                xmlns="http://www.w3.org/2000/svg"
                            >
                                <path
                                    d="M5 12.5L10 17L19 7"
                                    stroke="currentColor"
                                    strokeWidth="2.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                            </svg>
                        </div>

                        <h2 id="login-success-title">Login Successful!</h2>

                        <p>
                            Welcome back, {successUser.fullName || successUser.username}.
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Login;