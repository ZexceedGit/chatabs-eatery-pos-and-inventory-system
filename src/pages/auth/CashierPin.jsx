import { useCallback, useEffect, useState } from 'react';
import { Check, AlertCircle } from 'lucide-react';
import '../../pages-css/CashierPin.css';
import Logo from '../../assets/images/Logo.png';

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const CashierPin = ({ onLoginSuccess }) => {
    const [cashiers, setCashiers] = useState([]);
    const [selectedCashierId, setSelectedCashierId] = useState('');
    const [pin, setPin] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [currentDate, setCurrentDate] = useState(new Date());
    const [successUser, setSuccessUser] = useState(null);
    const [errorModal, setErrorModal] = useState(null);

    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentDate(new Date());
        }, 1000);

        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        if (!successUser) return;

        const redirectTimer = window.setTimeout(() => {
            onLoginSuccess(successUser);
        }, 1500);

        return () => window.clearTimeout(redirectTimer);
    }, [successUser, onLoginSuccess]);

    useEffect(() => {
        const fetchCashiers = async () => {
            try {
                const response = await fetch(
                    `${API_BASE_URL}/api/auth/cashiers/available`,
                    {
                        method: 'GET',
                        credentials: 'include',
                    }
                );

                const data = await response.json().catch(() => null);

                if (!response.ok || data?.success === false) {
                    throw new Error(
                        data?.message || 'Unable to load cashier accounts.'
                    );
                }

                if (!Array.isArray(data?.cashiers)) {
                    throw new Error(
                        'The server returned an invalid cashier account list.'
                    );
                }

                const availableCashiers = data.cashiers
                    .map((cashier) => ({
                        id: String(cashier.id ?? ''),
                        fullName: String(
                            cashier.fullName ?? cashier.full_name ?? ''
                        ).trim(),
                    }))
                    .filter((cashier) => cashier.id && cashier.fullName);

                setCashiers(availableCashiers);

                if (availableCashiers.length > 0) {
                    setSelectedCashierId(availableCashiers[0].id);
                } else {
                    setSelectedCashierId('');
                }
            } catch (error) {
                setError(
                    error.message || 'Unable to connect to the server.'
                );
            } finally {
                setIsLoading(false);
            }
        };

        fetchCashiers();
    }, []);

    const selectedCashier = cashiers.find(
        (cashier) => cashier.id === selectedCashierId
    );

    const getInitials = (fullName) => {
        return String(fullName || '')
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part.charAt(0))
            .join('')
            .toUpperCase();
    };

    const handleSelectCashier = (cashierId) => {
        if (isSubmitting || successUser || errorModal) return;

        setSelectedCashierId(cashierId);
        setPin('');
        setError('');
    };

    const handleKeyPress = useCallback((value) => {
        if (
            !selectedCashierId ||
            isSubmitting ||
            successUser ||
            errorModal
        ) {
            return;
        }

        setError('');

        if (value === 'clear') {
            setPin('');
            return;
        }

        if (value === 'backspace') {
            setPin((currentPin) => currentPin.slice(0, -1));
            return;
        }

        if (/^\d$/.test(value)) {
            setPin((currentPin) =>
                currentPin.length < 4 ? currentPin + value : currentPin
            );
        }
    }, [selectedCashierId, isSubmitting, successUser, errorModal]);

    const handleClockIn = useCallback(async () => {
        if (isSubmitting || successUser || errorModal) return;

        setError('');

        if (!selectedCashierId) {
            setError('Select a cashier first.');
            return;
        }

        if (!/^\d{4}$/.test(pin)) {
            setError('Enter your four-digit PIN.');
            return;
        }

        setIsSubmitting(true);

        try {
            const response = await fetch(`${API_BASE_URL}/api/auth/cashier-pin`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify({
                    userId: selectedCashierId,
                    pin,
                }),
            });

            const data = await response.json().catch(() => null);

            if (!response.ok || data?.success === false) {
                setPin('');

                if (response.status === 401) {
                    setErrorModal({
                        title: 'Incorrect PIN',
                        message: `The PIN entered for ${selectedCashier?.fullName || 'this cashier'} is incorrect. Please check your PIN and try again.`,
                    });
                    return;
                }

                if (response.status === 429) {
                    setErrorModal({
                        title: 'Too Many Attempts',
                        message:
                            data?.message ||
                            'Too many failed attempts. Please try again later.',
                    });
                    return;
                }

                setErrorModal({
                    title: 'Unable to Sign In',
                    message:
                        data?.message ||
                        'Your sign-in request could not be completed. Please try again.',
                });
                return;
            }

            if (!data?.user) {
                throw new Error(
                    'The server returned an invalid login response.'
                );
            }

            setSuccessUser(data.user);
        } catch (error) {
            setPin('');

            setErrorModal({
                title: 'Connection Problem',
                message:
                    error.message ||
                    'Unable to connect to the server. Please check your network connection and try again.',
            });
        } finally {
            setIsSubmitting(false);
        }
    }, [
        isSubmitting,
        successUser,
        errorModal,
        selectedCashierId,
        pin,
        selectedCashier,
    ]);

    const handleDismissError = () => {
        setErrorModal(null);
        setPin('');
    };

    useEffect(() => {
        const handleKeyboardInput = (event) => {
            const target = event.target;
            const isEditableTarget =
                target instanceof HTMLElement &&
                (target.isContentEditable ||
                    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

            if (isEditableTarget) return;
            if (event.altKey || event.ctrlKey || event.metaKey) return;

            if (errorModal) {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    setErrorModal(null);
                }
                return;
            }

            if (isSubmitting || successUser) return;

            if (/^\d$/.test(event.key)) {
                if (event.repeat || !selectedCashierId || pin.length >= 4) {
                    return;
                }

                event.preventDefault();
                handleKeyPress(event.key);
                return;
            }

            if (event.key === 'Backspace') {
                event.preventDefault();
                handleKeyPress('backspace');
                return;
            }

            if (event.key === 'Delete') {
                event.preventDefault();
                handleKeyPress('clear');
                return;
            }

            if (event.key === 'Enter' && selectedCashierId && pin.length === 4) {
                event.preventDefault();
                handleClockIn();
            }
        };

        window.addEventListener('keydown', handleKeyboardInput);

        return () => {
            window.removeEventListener('keydown', handleKeyboardInput);
        };
    }, [
        errorModal,
        isSubmitting,
        successUser,
        selectedCashierId,
        pin,
        handleKeyPress,
        handleClockIn,
    ]);

    return (
        <div className="cashier-page">
            <div className="cashier-left">
                <div className="cashier-overlay"></div>

                <div className="cashier-logo">
                    <img src={Logo} alt="Chatabs Logo" />
                </div>

                <div className="cashier-left-content">
                    <h2>Good service starts at the counter.</h2>

                    <p>
                        Every great dining experience begins with
                        a friendly face. Get ready to serve, connect,
                        and make someone's day.
                    </p>

                    <div className="cashier-status-divider"></div>

                    <div className="cashier-status">
                        <div className="status-item">
                            <span className="status-indicator"></span>
                            <div>
                                <p>Network</p>
                                <h4>Online</h4>
                            </div>
                        </div>

                        <div className="status-item">
                            <div>
                                <p>Register</p>
                                <h4>03</h4>
                            </div>
                        </div>

                        <div className="status-item">
                            <div>
                                <p>System</p>
                                <h4>Operational</h4>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="cashier-right">
                <div className="cashier-datetime">
                    <span>
                        {currentDate.toLocaleDateString(undefined, {
                            weekday: 'long',
                            month: 'long',
                            day: 'numeric',
                            year: 'numeric',
                        })}
                    </span>

                    <h4>
                        {currentDate.toLocaleTimeString(undefined, {
                            hour: '2-digit',
                            minute: '2-digit',
                        })}
                    </h4>
                </div>

                <div className="cashier-content">
                    <div className="cashier-heading">
                        <span className="cashier-label">EMPLOYEE ACCESS</span>
                        <h1>Cashier sign in</h1>
                        <p>
                            Select your account and enter your four-digit PIN.
                        </p>
                    </div>

                    <div className="employee-selection">
                        {isLoading && (
                            <p>Loading cashier accounts...</p>
                        )}

                        {!isLoading && !error && cashiers.length === 0 && (
                            <p>No active cashier accounts found.</p>
                        )}

                        {!isLoading && cashiers.map((cashier) => (
                            <button
                                key={cashier.id}
                                type="button"
                                className={`employee-option ${
                                    selectedCashierId === cashier.id ? 'active' : ''
                                }`}
                                onClick={() => handleSelectCashier(cashier.id)}
                                aria-pressed={selectedCashierId === cashier.id}
                                disabled={isSubmitting || !!successUser || !!errorModal}
                            >
                                <span>{getInitials(cashier.fullName)}</span>
                                <p>{cashier.fullName}</p>
                            </button>
                        ))}
                    </div>

                    <div className="pin-section">
                        <p className="pin-label">
                            {selectedCashier ? (
                                <>
                                    Enter PIN for <strong>{selectedCashier.fullName}</strong>
                                </>
                            ) : (
                                'Select a cashier to continue'
                            )}
                        </p>

                        <div className="pin-indicators">
                            {[0, 1, 2, 3].map((index) => (
                                <span
                                    key={index}
                                    className={pin.length > index ? 'filled' : ''}
                                ></span>
                            ))}
                        </div>
                    </div>

                    {error && (
                        <p className="cashier-pin-error" role="alert">
                            {error}
                        </p>
                    )}

                    <div className="cashier-keypad">
                        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((number) => (
                            <button
                                key={number}
                                type="button"
                                onClick={() => handleKeyPress(number)}
                                disabled={
                                    !selectedCashier ||
                                    isSubmitting ||
                                    !!successUser ||
                                    !!errorModal ||
                                    pin.length >= 4
                                }
                            >
                                {number}
                            </button>
                        ))}

                        <button
                            type="button"
                            className="key-action"
                            onClick={() => handleKeyPress('clear')}
                            disabled={isSubmitting || !!successUser || !!errorModal}
                        >
                            Clear
                        </button>

                        <button
                            type="button"
                            onClick={() => handleKeyPress('0')}
                            disabled={
                                !selectedCashier ||
                                isSubmitting ||
                                !!successUser ||
                                !!errorModal ||
                                pin.length >= 4
                            }
                        >
                            0
                        </button>

                        <button
                            type="button"
                            className="key-action"
                            onClick={() => handleKeyPress('backspace')}
                            disabled={
                                isSubmitting ||
                                !!successUser ||
                                !!errorModal ||
                                pin.length === 0
                            }
                            aria-label="Delete last digit"
                        >
                            ⌫
                        </button>
                    </div>

                    <button
                        type="button"
                        className="clock-in-button"
                        onClick={handleClockIn}
                        disabled={
                            !selectedCashier ||
                            pin.length !== 4 ||
                            isSubmitting ||
                            !!successUser ||
                            !!errorModal
                        }
                    >
                        {isSubmitting ? 'Verifying...' : 'Sign In'}
                        <span>→</span>
                    </button>

                    <div className="manager-help">
                        <p>Need owner or admin access?</p>
                        <a href="/login">Administrator Login</a>
                    </div>
                </div>

                <div className="cashier-footer">
                    <p>© 2026 Chatabs Eatery. All rights reserved.</p>
                    <span>POS SYSTEM · V1.0</span>
                </div>
            </div>

            {successUser && (
                <div className="cashier-success-overlay">
                    <section
                        className="cashier-success-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="cashier-success-title"
                        aria-describedby="cashier-success-description"
                    >
                        <div className="cashier-success-icon">
                            <Check size={24} strokeWidth={2.5} />
                        </div>

                        <h2 id="cashier-success-title">
                            Clock-in Successful!
                        </h2>

                        <p id="cashier-success-description">
                            Welcome, <strong>
                                {successUser.fullName ||
                                    successUser.username ||
                                    selectedCashier?.fullName}
                            </strong>. You're now signed in and ready to serve.
                        </p>

                        <div className="cashier-success-footer">
                            Redirecting to cashier system...
                        </div>
                    </section>
                </div>
            )}

            {errorModal && (
                <div
                    className="cashier-success-overlay"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            handleDismissError();
                        }
                    }}
                >
                    <section
                        className="cashier-success-modal cashier-error-modal"
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="cashier-error-title"
                        aria-describedby="cashier-error-description"
                    >
                        <div className="cashier-success-icon cashier-error-icon">
                            <AlertCircle size={24} strokeWidth={2.2} />
                        </div>

                        <h2 id="cashier-error-title">
                            {errorModal.title}
                        </h2>

                        <p id="cashier-error-description">
                            {errorModal.message}
                        </p>

                        <div className="cashier-error-actions">
                            <button
                                type="button"
                                className="cashier-error-action"
                                onClick={handleDismissError}
                                autoFocus
                            >
                                Try Again
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
};

export default CashierPin;
