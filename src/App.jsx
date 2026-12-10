import { useEffect, useState } from 'react';

import Login from './pages/auth/Login';
import CashierPin from './pages/auth/CashierPin';

import Dashboard from './pages/inventory/Dashboard';
import Order from './pages/pos/Order';

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const isCashierRoute =
    window.location.pathname.replace(/\/+$/, '') === '/cashier';

const getLoginScreen = () => {
    return isCashierRoute ? 'cashier-login' : 'admin-login';
};

const isCorrectRoleForRoute = (user) => {
    if (isCashierRoute) {
        return user?.role === 'cashier';
    }

    return user?.role === 'owner' || user?.role === 'admin';
};

const App = () => {
    const [screen, setScreen] = useState('checking');
    const [user, setUser] = useState(null);

    useEffect(() => {
        let isMounted = true;

        const checkSession = async () => {
            try {
                const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
                    method: 'GET',
                    credentials: 'include',
                });

                if (!response.ok) {
                    if (isMounted) {
                        setScreen(getLoginScreen());
                    }
                    return;
                }

                const data = await response.json();

                if (!isCorrectRoleForRoute(data.user)) {
                    await fetch(`${API_BASE_URL}/api/auth/logout`, {
                        method: 'POST',
                        credentials: 'include',
                    });

                    if (isMounted) {
                        setUser(null);
                        setScreen(getLoginScreen());
                    }
                    return;
                }

                if (isMounted) {
                    setUser(data.user);
                    setScreen('authenticated');
                }
            } catch {
                if (isMounted) {
                    setScreen(getLoginScreen());
                }
            }
        };

        checkSession();

        return () => {
            isMounted = false;
        };
    }, []);

    const handleLoginSuccess = (authenticatedUser) => {
        if (!isCorrectRoleForRoute(authenticatedUser)) {
            setUser(null);
            setScreen(getLoginScreen());
            return;
        }

        setUser(authenticatedUser);
        setScreen('authenticated');
    };

    const handleLogout = async () => {
        try {
            await fetch(`${API_BASE_URL}/api/auth/logout`, {
                method: 'POST',
                credentials: 'include',
            });
        } catch (error) {
            console.error('Logout request failed:', error);
        } finally {
            setUser(null);
            setScreen(getLoginScreen());
        }
    };

    if (screen === 'checking') {
        return <div>Checking your session...</div>;
    }

    if (screen === 'admin-login') {
        return (
            <Login
                onLoginSuccess={handleLoginSuccess}
            />
        );
    }

    if (screen === 'cashier-login') {
        return (
            <CashierPin
                onLoginSuccess={handleLoginSuccess}
            />
        );
    }

    if (screen === 'authenticated') {
        if (user?.role === 'cashier') {
            return (
                <Order
                    user={user}
                    onLogout={handleLogout}
                />
            );
        }

        if (user?.role === 'owner' || user?.role === 'admin') {
            return (
                <Dashboard
                    user={user}
                    onLogout={handleLogout}
                />
            );
        }
    }

    return <div>Unable to determine your account access.</div>;
};

export default App;