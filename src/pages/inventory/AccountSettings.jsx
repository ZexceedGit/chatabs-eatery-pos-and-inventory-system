import { useCallback, useEffect, useState } from "react";
import InventoryBar from "../../components/InventoryBar/InventoryBar";
import "../../pages-css/AccountSettings.css";
import {
    ShieldCheck,
    LockKeyhole,
    Info,
    CircleCheck,
    KeyRound,
    Save,
    Pencil,
    Users,
    UserPlus,
    RefreshCw,
    X,
    ChevronRight,
    Trash2
} from "lucide-react";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    `${window.location.protocol}//${window.location.hostname}:3000`;

const getInitials = (name) => {
    if (!name) return "CA";

    return name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0))
        .join("")
        .toUpperCase();
};

const getRoleLabel = (role) => {
    if (role === "owner" || role === "admin") return "Owner / Admin";
    if (role === "cashier") return "Cashier";
    return "Staff";
};

const AccountSettings = ({
    user,
    ownerAccounts: providedOwnerAccounts = []
}) => {
    const [activeTab, setActiveTab] = useState("profile");

    const [fullName, setFullName] = useState(user?.fullName || "");
    const [username, setUsername] = useState(user?.username || "");

    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [profileFeedback, setProfileFeedback] = useState(null);
    const [passwordFeedback, setPasswordFeedback] = useState(null);
    const [isSavingProfile, setIsSavingProfile] = useState(false);
    const [isSavingPassword, setIsSavingPassword] = useState(false);

    const [cashierAccounts, setCashierAccounts] = useState([]);
    const [isLoadingCashiers, setIsLoadingCashiers] = useState(false);
    const [cashierLoadError, setCashierLoadError] = useState("");
    const [cashierFeedback, setCashierFeedback] = useState(null);

    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [newCashierName, setNewCashierName] = useState("");
    const [newCashierPin, setNewCashierPin] = useState("");
    const [confirmCashierPin, setConfirmCashierPin] = useState("");
    const [cashierCreateError, setCashierCreateError] = useState("");
    const [isCreatingCashier, setIsCreatingCashier] = useState(false);

    const [selectedCashier, setSelectedCashier] = useState(null);
    const [replacementPin, setReplacementPin] = useState("");
    const [confirmReplacementPin, setConfirmReplacementPin] = useState("");
    const [pinResetError, setPinResetError] = useState("");
    const [pinResetSuccess, setPinResetSuccess] = useState("");
    const [isResettingPin, setIsResettingPin] = useState(false);
    const [isDeletingCashier, setIsDeletingCashier] = useState(false);

    const canManageAccounts =
        user?.role === "owner" || user?.role === "admin";

    const displayName =
        fullName.trim() ||
        username.trim() ||
        "Account User";

    const displayRole = getRoleLabel(user?.role);

    const ownerAccounts =
        Array.isArray(providedOwnerAccounts) && providedOwnerAccounts.length > 0
            ? providedOwnerAccounts
            : Array.isArray(user?.ownerAccounts) && user.ownerAccounts.length > 0
                ? user.ownerAccounts
                : user && canManageAccounts
                    ? [user]
                    : [];

    useEffect(() => {
        setFullName(user?.fullName || "");
        setUsername(user?.username || "");
    }, [user]);

    const loadCashiers = useCallback(async () => {
        if (!canManageAccounts) return;

        setIsLoadingCashiers(true);
        setCashierLoadError("");

        try {
            const response = await fetch(`${API_BASE_URL}/api/auth/cashiers`, {
                method: "GET",
                credentials: "include"
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Failed to load cashier accounts."
                );
            }

            setCashierAccounts(
                Array.isArray(data.cashiers) ? data.cashiers : []
            );
        } catch (error) {
            setCashierLoadError(
                error.message || "Unable to retrieve cashier accounts."
            );
        } finally {
            setIsLoadingCashiers(false);
        }
    }, [canManageAccounts]);

    useEffect(() => {
        if (activeTab === "accounts" && canManageAccounts) {
            loadCashiers();
        }
    }, [activeTab, canManageAccounts, loadCashiers]);

    useEffect(() => {
        if (!isCreateModalOpen && !selectedCashier) return undefined;

        const handleEscape = (event) => {
            if (
                event.key === "Escape" &&
                !isCreatingCashier &&
                !isDeletingCashier &&
                !isResettingPin
            ) {
                setIsCreateModalOpen(false);
                setSelectedCashier(null);
            }
        };

        window.addEventListener("keydown", handleEscape);

        return () => {
            window.removeEventListener("keydown", handleEscape);
        };
    }, [
        isCreateModalOpen,
        selectedCashier,
        isCreatingCashier,
        isDeletingCashier,
        isResettingPin
    ]);

    const handleProfileSubmit = async (event) => {
        event.preventDefault();
        setProfileFeedback(null);

        const trimmedName = fullName.trim();
        const trimmedUsername = username.trim();

        if (!trimmedName || trimmedName.length > 100) {
            setProfileFeedback({
                type: "error",
                message:
                    "Enter a valid full name with a maximum of 100 characters."
            });
            return;
        }

        if (!/^[A-Za-z0-9._-]{3,50}$/.test(trimmedUsername)) {
            setProfileFeedback({
                type: "error",
                message:
                    "Username must be 3–50 characters and use letters, numbers, periods, underscores, or hyphens."
            });
            return;
        }

        setIsSavingProfile(true);

        try {
            const response = await fetch(`${API_BASE_URL}/api/auth/profile`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "include",
                body: JSON.stringify({
                    fullName: trimmedName,
                    username: trimmedUsername
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Failed to update your profile."
                );
            }

            setFullName(data.user?.fullName || trimmedName);
            setUsername(data.user?.username || trimmedUsername);

            setProfileFeedback({
                type: "success",
                message: "Your profile has been updated successfully."
            });
        } catch (error) {
            setProfileFeedback({
                type: "error",
                message: error.message || "Unable to update your profile."
            });
        } finally {
            setIsSavingProfile(false);
        }
    };

    const handlePasswordSubmit = async (event) => {
        event.preventDefault();
        setPasswordFeedback(null);

        if (!currentPassword || !newPassword || !confirmPassword) {
            setPasswordFeedback({
                type: "error",
                message: "Please complete all password fields."
            });
            return;
        }

        if (newPassword.length < 8 || newPassword.length > 128) {
            setPasswordFeedback({
                type: "error",
                message:
                    "Your new password must be between 8 and 128 characters."
            });
            return;
        }

        if (newPassword !== confirmPassword) {
            setPasswordFeedback({
                type: "error",
                message: "The new passwords do not match."
            });
            return;
        }

        setIsSavingPassword(true);

        try {
            const response = await fetch(`${API_BASE_URL}/api/auth/password`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "include",
                body: JSON.stringify({
                    currentPassword,
                    newPassword
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Failed to update your password."
                );
            }

            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");

            setPasswordFeedback({
                type: "success",
                message: "Your password has been updated successfully."
            });
        } catch (error) {
            setPasswordFeedback({
                type: "error",
                message: error.message || "Unable to update your password."
            });
        } finally {
            setIsSavingPassword(false);
        }
    };

    const openCreateModal = () => {
        setNewCashierName("");
        setNewCashierPin("");
        setConfirmCashierPin("");
        setCashierCreateError("");
        setIsCreateModalOpen(true);
    };

    const handleCashierSubmit = async (event) => {
        event.preventDefault();
        setCashierCreateError("");

        const trimmedName = newCashierName.trim();

        if (!trimmedName || trimmedName.length > 100) {
            setCashierCreateError(
                "Enter a valid cashier name with a maximum of 100 characters."
            );
            return;
        }

        if (!/^\d{4}$/.test(newCashierPin)) {
            setCashierCreateError(
                "The cashier PIN must contain exactly four digits."
            );
            return;
        }

        if (newCashierPin !== confirmCashierPin) {
            setCashierCreateError("The PIN confirmation does not match.");
            return;
        }

        setIsCreatingCashier(true);

        try {
            const response = await fetch(`${API_BASE_URL}/api/auth/cashiers`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "include",
                body: JSON.stringify({
                    fullName: trimmedName,
                    pin: newCashierPin
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Failed to create cashier account."
                );
            }

            setIsCreateModalOpen(false);
            setNewCashierName("");
            setNewCashierPin("");
            setConfirmCashierPin("");

            setCashierFeedback({
                type: "success",
                message: `${trimmedName} has been added as a cashier.`
            });

            await loadCashiers();
        } catch (error) {
            setCashierCreateError(
                error.message || "Unable to create the cashier account."
            );
        } finally {
            setIsCreatingCashier(false);
        }
    };

    const openCashierDetails = (cashier) => {
        setPinResetError("");
        setPinResetSuccess("");
        setReplacementPin("");
        setConfirmReplacementPin("");
        setSelectedCashier(cashier);
    };

    const handlePinReset = async (event) => {
        event.preventDefault();

        setPinResetError("");
        setPinResetSuccess("");

        if (!/^\d{4}$/.test(replacementPin)) {
            setPinResetError(
                "The new PIN must contain exactly four digits."
            );
            return;
        }

        if (replacementPin !== confirmReplacementPin) {
            setPinResetError("The PIN confirmation does not match.");
            return;
        }

        setIsResettingPin(true);

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/auth/cashiers/${encodeURIComponent(selectedCashier.id)}/pin`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    credentials: "include",
                    body: JSON.stringify({
                        pin: replacementPin
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Failed to reset cashier PIN."
                );
            }

            setReplacementPin("");
            setConfirmReplacementPin("");
            setPinResetSuccess(
                "Cashier PIN has been updated successfully."
            );

            setCashierFeedback({
                type: "success",
                message: `The PIN for ${selectedCashier.fullName} has been updated.`
            });
        } catch (error) {
            setPinResetError(
                error.message || "Unable to reset cashier PIN."
            );
        } finally {
            setIsResettingPin(false);
        }
    };

    const handleDeleteCashier = async () => {
        if (!selectedCashier || isDeletingCashier) return;

        const confirmed = window.confirm(
            `Delete the cashier account for ${selectedCashier.fullName}?\n\nThis will deactivate the account and prevent further PIN sign-ins. Existing orders and transaction history will be preserved.`
        );

        if (!confirmed) return;

        setIsDeletingCashier(true);
        setPinResetError("");

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/auth/cashiers/${encodeURIComponent(selectedCashier.id)}`,
                {
                    method: "DELETE",
                    credentials: "include"
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Failed to delete cashier account."
                );
            }

            const deletedName = selectedCashier.fullName;

            setSelectedCashier(null);
            setCashierFeedback({
                type: "success",
                message: `${deletedName}'s cashier account has been deactivated.`
            });

            await loadCashiers();
        } catch (error) {
            setPinResetError(
                error.message || "Unable to delete cashier account."
            );
        } finally {
            setIsDeletingCashier(false);
        }
    };

    return (
        <div className="inventory-layout account-settings-layout">
            <InventoryBar activePage="Account Settings" user={user} />

            <main className="inventory-page account-settings-page">
                <div className="account-settings-container">
                    <header className="account-settings-header">
                        <div>
                            <span className="account-settings-eyebrow">
                                OWNER WORKSPACE
                            </span>

                            <h1>Account Settings</h1>

                            <p>
                                Manage your personal information and account credentials.
                            </p>
                        </div>

                        <div className="account-settings-session">
                            <span className="account-settings-session-dot" />
                            Signed in
                        </div>
                    </header>

                    <section className="account-settings-profile-card">
                        <div className="account-settings-cover">
                            <div className="account-settings-cover-pattern" />

                            <span className="account-settings-cover-label">
                                CHATABS
                            </span>
                        </div>

                        <div className="account-settings-profile-body">
                            <div className="account-settings-profile-top">
                                <div className="account-settings-profile-avatar">
                                    {getInitials(displayName)}
                                </div>

                                <div className="account-settings-profile-status">
                                    <CircleCheck size={15} />
                                    Active account
                                </div>
                            </div>

                            <div className="account-settings-profile-identity">
                                <div>
                                    <h2>{displayName}</h2>
                                    <p>@{username || "account"}</p>
                                </div>

                                <span className="account-settings-role">
                                    <ShieldCheck size={14} />
                                    {displayRole}
                                </span>
                            </div>
                        </div>
                    </section>

                    <nav
                        className="account-settings-tabs"
                        role="tablist"
                        aria-label="Account settings sections"
                    >
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === "profile"}
                            className={`account-settings-tab ${
                                activeTab === "profile" ? "active" : ""
                            }`}
                            onClick={() => setActiveTab("profile")}
                        >
                            Personal Information
                        </button>

                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === "security"}
                            className={`account-settings-tab ${
                                activeTab === "security" ? "active" : ""
                            }`}
                            onClick={() => setActiveTab("security")}
                        >
                            Login & Security
                        </button>

                        {canManageAccounts && (
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeTab === "accounts"}
                                className={`account-settings-tab ${
                                    activeTab === "accounts" ? "active" : ""
                                }`}
                                onClick={() => setActiveTab("accounts")}
                            >
                                Staff Accounts
                            </button>
                        )}
                    </nav>

                    {activeTab === "profile" && (
                        <section
                            className="account-settings-tab-content"
                            role="tabpanel"
                        >
                            <form
                                className="account-settings-form"
                                onSubmit={handleProfileSubmit}
                            >
                                <div className="account-settings-fields">
                                    <label className="account-settings-field">
                                        <span>Full Name</span>

                                        <input
                                            type="text"
                                            value={fullName}
                                            onChange={(event) => {
                                                setFullName(event.target.value);
                                                setProfileFeedback(null);
                                            }}
                                            placeholder="Enter your full name"
                                            autoComplete="name"
                                            maxLength={100}
                                            required
                                        />
                                    </label>

                                    <label className="account-settings-field">
                                        <span>Username</span>

                                        <input
                                            type="text"
                                            value={username}
                                            onChange={(event) => {
                                                setUsername(event.target.value);
                                                setProfileFeedback(null);
                                            }}
                                            placeholder="Enter your username"
                                            autoComplete="username"
                                            maxLength={50}
                                            required
                                        />
                                    </label>
                                </div>

                                {profileFeedback && (
                                    <div
                                        className={`account-settings-feedback ${profileFeedback.type}`}
                                    >
                                        {profileFeedback.type === "success" ? (
                                            <CircleCheck size={16} />
                                        ) : (
                                            <Info size={16} />
                                        )}

                                        <span>{profileFeedback.message}</span>
                                    </div>
                                )}

                                <div className="account-settings-form-footer">
                                    <p>
                                        Your updated name and username will be used throughout the system.
                                    </p>

                                    <button
                                        type="submit"
                                        disabled={isSavingProfile}
                                    >
                                        <Save size={15} />
                                        {isSavingProfile
                                            ? "Saving..."
                                            : "Save Profile"}
                                    </button>
                                </div>
                            </form>
                        </section>
                    )}

                    {activeTab === "security" && (
                        <section
                            className="account-settings-tab-content"
                            role="tabpanel"
                        >
                            <div className="account-settings-security-notice">
                                <Info size={17} />

                                <p>
                                    Your password is stored securely. You must provide your current password before changing it.
                                </p>
                            </div>

                            <form
                                className="account-settings-password-form"
                                onSubmit={handlePasswordSubmit}
                            >
                                <div className="account-settings-password-heading">
                                    <div className="account-settings-password-icon">
                                        <KeyRound size={18} />
                                    </div>

                                    <div>
                                        <h4>Change Password</h4>
                                        <p>
                                            Choose a new password for your account.
                                        </p>
                                    </div>
                                </div>

                                <div className="account-settings-password-fields">
                                    <label className="account-settings-field">
                                        <span>Current Password</span>

                                        <div className="account-settings-input-wrapper">
                                            <LockKeyhole size={16} />

                                            <input
                                                type="password"
                                                value={currentPassword}
                                                onChange={(event) => {
                                                    setCurrentPassword(event.target.value);
                                                    setPasswordFeedback(null);
                                                }}
                                                placeholder="Enter current password"
                                                autoComplete="current-password"
                                                required
                                            />
                                        </div>
                                    </label>

                                    <label className="account-settings-field">
                                        <span>New Password</span>

                                        <div className="account-settings-input-wrapper">
                                            <LockKeyhole size={16} />

                                            <input
                                                type="password"
                                                value={newPassword}
                                                onChange={(event) => {
                                                    setNewPassword(event.target.value);
                                                    setPasswordFeedback(null);
                                                }}
                                                placeholder="Enter new password"
                                                autoComplete="new-password"
                                                required
                                            />
                                        </div>
                                    </label>

                                    <label className="account-settings-field">
                                        <span>Confirm New Password</span>

                                        <div className="account-settings-input-wrapper">
                                            <LockKeyhole size={16} />

                                            <input
                                                type="password"
                                                value={confirmPassword}
                                                onChange={(event) => {
                                                    setConfirmPassword(event.target.value);
                                                    setPasswordFeedback(null);
                                                }}
                                                placeholder="Confirm new password"
                                                autoComplete="new-password"
                                                required
                                            />
                                        </div>
                                    </label>
                                </div>

                                {passwordFeedback && (
                                    <div
                                        className={`account-settings-feedback ${passwordFeedback.type}`}
                                    >
                                        {passwordFeedback.type === "success" ? (
                                            <CircleCheck size={16} />
                                        ) : (
                                            <Info size={16} />
                                        )}

                                        <span>{passwordFeedback.message}</span>
                                    </div>
                                )}

                                <div className="account-settings-form-footer">
                                    <p>
                                        Use at least 8 characters for your new password.
                                    </p>

                                    <button
                                        type="submit"
                                        disabled={isSavingPassword}
                                    >
                                        <Pencil size={15} />
                                        {isSavingPassword
                                            ? "Updating..."
                                            : "Update Password"}
                                    </button>
                                </div>
                            </form>
                        </section>
                    )}

                    {activeTab === "accounts" && canManageAccounts && (
                        <section
                            className="account-settings-tab-content account-settings-staff-content"
                            role="tabpanel"
                        >
                            {cashierFeedback && (
                                <div
                                    className={`account-settings-feedback ${cashierFeedback.type}`}
                                >
                                    {cashierFeedback.type === "success" ? (
                                        <CircleCheck size={16} />
                                    ) : (
                                        <Info size={16} />
                                    )}

                                    <span>{cashierFeedback.message}</span>
                                </div>
                            )}

                            <section className="account-settings-account-section">
                                <div className="account-settings-account-section-heading">
                                    <div>
                                        <h4>Owner Accounts</h4>
                                        <p>
                                            Accounts with access to system management and settings.
                                        </p>
                                    </div>

                                    <span className="account-settings-account-count">
                                        {ownerAccounts.length}{" "}
                                        {ownerAccounts.length === 1
                                            ? "account"
                                            : "accounts"}
                                    </span>
                                </div>

                                <div className="account-settings-account-list account-settings-owner-list">
                                    {ownerAccounts.length > 0 ? (
                                        ownerAccounts.map((owner, index) => {
                                            const ownerName =
                                                owner.fullName ||
                                                owner.full_name ||
                                                owner.username ||
                                                "Owner Account";

                                            const ownerUsername = owner.username
                                                ? `@${owner.username}`
                                                : owner.email || "Management account";

                                            return (
                                                <div
                                                    className="account-settings-account-row owner"
                                                    key={
                                                        owner.id ??
                                                        owner.username ??
                                                        `owner-${index}`
                                                    }
                                                >
                                                    <div className="account-settings-account-avatar owner">
                                                        {getInitials(ownerName)}
                                                    </div>

                                                    <div className="account-settings-account-details">
                                                        <h5>{ownerName}</h5>
                                                        <p>{ownerUsername}</p>
                                                    </div>

                                                    <span className="account-settings-account-role owner">
                                                        {getRoleLabel(
                                                            owner.role || "owner"
                                                        )}
                                                    </span>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <div className="account-settings-empty-cashiers">
                                            <ShieldCheck size={27} />
                                            <h5>No owner accounts available</h5>
                                            <p>
                                                Owner accounts will appear here when available.
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </section>

                            <section className="account-settings-account-section">
                                <div className="account-settings-account-section-heading">
                                    <div>
                                        <h4>Cashier Accounts</h4>
                                        <p>
                                            Accounts with PIN-based cashier access.
                                        </p>
                                    </div>

                                    <div className="account-settings-staff-toolbar-actions">
                                        <span className="account-settings-account-count">
                                            {cashierAccounts.length}{" "}
                                            {cashierAccounts.length === 1
                                                ? "account"
                                                : "accounts"}
                                        </span>

                                        <button
                                            type="button"
                                            className="account-settings-refresh-button"
                                            onClick={loadCashiers}
                                            disabled={isLoadingCashiers}
                                            title="Refresh cashier accounts"
                                            aria-label="Refresh cashier accounts"
                                        >
                                            <RefreshCw
                                                size={15}
                                                className={
                                                    isLoadingCashiers
                                                        ? "account-settings-spinning"
                                                        : ""
                                                }
                                            />
                                        </button>

                                        <button
                                            type="button"
                                            className="account-settings-open-create-button"
                                            onClick={openCreateModal}
                                        >
                                            <UserPlus size={15} />
                                            Create Cashier
                                        </button>
                                    </div>
                                </div>

                                <div className="account-settings-account-list">
                                    {isLoadingCashiers &&
                                        cashierAccounts.length === 0 && (
                                            <div className="account-settings-account-state">
                                                Loading cashier accounts...
                                            </div>
                                        )}

                                    {!isLoadingCashiers && cashierLoadError && (
                                        <div className="account-settings-account-state error">
                                            {cashierLoadError}
                                        </div>
                                    )}

                                    {!isLoadingCashiers &&
                                        !cashierLoadError &&
                                        cashierAccounts.length === 0 && (
                                            <div className="account-settings-empty-cashiers">
                                                <Users size={27} />
                                                <h5>No cashier accounts yet</h5>
                                                <p>
                                                    Create a cashier account to get started.
                                                </p>
                                            </div>
                                        )}

                                    {cashierAccounts.map((cashier) => (
                                        <button
                                            type="button"
                                            className="account-settings-account-row account-settings-cashier-row"
                                            key={cashier.id}
                                            onClick={() =>
                                                openCashierDetails(cashier)
                                            }
                                        >
                                            <div className="account-settings-account-avatar">
                                                {getInitials(cashier.fullName)}
                                            </div>

                                            <div className="account-settings-account-details">
                                                <h5>{cashier.fullName}</h5>
                                                <p>Cashier account · PIN sign-in</p>
                                            </div>

                                            <span className="account-settings-account-role">
                                                Cashier
                                            </span>

                                            <ChevronRight
                                                className="account-settings-cashier-chevron"
                                                size={17}
                                            />
                                        </button>
                                    ))}
                                </div>
                            </section>

                            <p className="account-settings-staff-note">
                                Select a cashier to view their account information, reset their PIN, or deactivate their account.
                            </p>
                        </section>
                    )}

                    <footer className="account-settings-footer">
                        <span>CHATABS INVENTORY SYSTEM</span>
                        <span>Account Settings</span>
                    </footer>
                </div>
            </main>

            {isCreateModalOpen && (
                <div
                    className="account-settings-modal-overlay"
                    onMouseDown={(event) => {
                        if (
                            event.target === event.currentTarget &&
                            !isCreatingCashier
                        ) {
                            setIsCreateModalOpen(false);
                        }
                    }}
                >
                    <section
                        className="account-settings-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="account-settings-create-title"
                    >
                        <div className="account-settings-modal-header">
                            <div>
                                <span className="account-settings-modal-eyebrow">
                                    STAFF MANAGEMENT
                                </span>

                                <h2 id="account-settings-create-title">
                                    Create Cashier
                                </h2>

                                <p>
                                    Add a new cashier account to your team.
                                </p>
                            </div>

                            <button
                                type="button"
                                className="account-settings-modal-close"
                                onClick={() => setIsCreateModalOpen(false)}
                                aria-label="Close modal"
                                disabled={isCreatingCashier}
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <form
                            className="account-settings-modal-form"
                            onSubmit={handleCashierSubmit}
                        >
                            <label className="account-settings-cashier-field">
                                <span>Full Name</span>

                                <input
                                    type="text"
                                    value={newCashierName}
                                    onChange={(event) => {
                                        setNewCashierName(event.target.value);
                                        setCashierCreateError("");
                                    }}
                                    placeholder="Enter cashier's full name"
                                    maxLength={100}
                                    autoComplete="off"
                                    required
                                    autoFocus
                                />
                            </label>

                            <label className="account-settings-cashier-field">
                                <span>Four-Digit PIN</span>

                                <input
                                    type="password"
                                    value={newCashierPin}
                                    onChange={(event) => {
                                        setNewCashierPin(
                                            event.target.value
                                                .replace(/\D/g, "")
                                                .slice(0, 4)
                                        );
                                        setCashierCreateError("");
                                    }}
                                    placeholder="Enter four-digit PIN"
                                    maxLength={4}
                                    inputMode="numeric"
                                    autoComplete="new-password"
                                    required
                                />
                            </label>

                            <label className="account-settings-cashier-field">
                                <span>Confirm PIN</span>

                                <input
                                    type="password"
                                    value={confirmCashierPin}
                                    onChange={(event) => {
                                        setConfirmCashierPin(
                                            event.target.value
                                                .replace(/\D/g, "")
                                                .slice(0, 4)
                                        );
                                        setCashierCreateError("");
                                    }}
                                    placeholder="Re-enter four-digit PIN"
                                    maxLength={4}
                                    inputMode="numeric"
                                    autoComplete="new-password"
                                    required
                                />
                            </label>

                            <div className="account-settings-modal-note">
                                Cashiers use their four-digit PIN to clock in. No username or password is needed.
                            </div>

                            {cashierCreateError && (
                                <div className="account-settings-feedback error">
                                    <Info size={16} />
                                    <span>{cashierCreateError}</span>
                                </div>
                            )}

                            <div className="account-settings-modal-actions">
                                <button
                                    type="button"
                                    className="account-settings-modal-cancel"
                                    onClick={() =>
                                        setIsCreateModalOpen(false)
                                    }
                                    disabled={isCreatingCashier}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="account-settings-modal-submit"
                                    disabled={isCreatingCashier}
                                >
                                    <UserPlus size={15} />
                                    {isCreatingCashier
                                        ? "Creating..."
                                        : "Create Account"}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}

            {selectedCashier && (
                <div
                    className="account-settings-modal-overlay"
                    onMouseDown={(event) => {
                        if (
                            event.target === event.currentTarget &&
                            !isResettingPin &&
                            !isDeletingCashier
                        ) {
                            setSelectedCashier(null);
                        }
                    }}
                >
                    <section
                        className="account-settings-modal account-settings-cashier-details-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="account-settings-cashier-title"
                    >
                        <div className="account-settings-modal-header">
                            <div>
                                <span className="account-settings-modal-eyebrow">
                                    CASHIER ACCOUNT
                                </span>

                                <h2 id="account-settings-cashier-title">
                                    Account Details
                                </h2>

                                <p>
                                    View account information and manage PIN access.
                                </p>
                            </div>

                            <button
                                type="button"
                                className="account-settings-modal-close"
                                onClick={() => setSelectedCashier(null)}
                                aria-label="Close modal"
                                disabled={
                                    isResettingPin || isDeletingCashier
                                }
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <div className="account-settings-cashier-identity">
                            <div className="account-settings-cashier-detail-avatar">
                                {getInitials(selectedCashier.fullName)}
                            </div>

                            <div>
                                <h3>{selectedCashier.fullName}</h3>

                                <span>
                                    <CircleCheck size={13} />
                                    Active cashier
                                </span>
                            </div>
                        </div>

                        <div className="account-settings-cashier-info">
                            <div>
                                <span>Account ID</span>
                                <strong>#{selectedCashier.id}</strong>
                            </div>

                            <div>
                                <span>Account Type</span>
                                <strong>Cashier</strong>
                            </div>

                            <div>
                                <span>Sign-in Method</span>
                                <strong>Four-digit PIN</strong>
                            </div>

                            <div>
                                <span>Current PIN</span>
                                <strong className="account-settings-protected-pin">
                                    ••••
                                    <small>Protected</small>
                                </strong>
                            </div>
                        </div>

                        <div className="account-settings-pin-security-note">
                            <LockKeyhole size={16} />

                            <p>
                                Existing PINs are encrypted and cannot be viewed. You can replace this cashier's PIN below.
                            </p>
                        </div>

                        <form
                            className="account-settings-modal-form account-settings-reset-pin-form"
                            onSubmit={handlePinReset}
                        >
                            <div className="account-settings-reset-heading">
                                <h4>Reset Cashier PIN</h4>
                                <p>
                                    Set a new four-digit PIN for this cashier.
                                </p>
                            </div>

                            <label className="account-settings-cashier-field">
                                <span>New PIN</span>

                                <input
                                    type="password"
                                    value={replacementPin}
                                    onChange={(event) => {
                                        setReplacementPin(
                                            event.target.value
                                                .replace(/\D/g, "")
                                                .slice(0, 4)
                                        );
                                        setPinResetError("");
                                        setPinResetSuccess("");
                                    }}
                                    placeholder="Enter new four-digit PIN"
                                    maxLength={4}
                                    inputMode="numeric"
                                    autoComplete="new-password"
                                    required
                                />
                            </label>

                            <label className="account-settings-cashier-field">
                                <span>Confirm New PIN</span>

                                <input
                                    type="password"
                                    value={confirmReplacementPin}
                                    onChange={(event) => {
                                        setConfirmReplacementPin(
                                            event.target.value
                                                .replace(/\D/g, "")
                                                .slice(0, 4)
                                        );
                                        setPinResetError("");
                                        setPinResetSuccess("");
                                    }}
                                    placeholder="Re-enter new four-digit PIN"
                                    maxLength={4}
                                    inputMode="numeric"
                                    autoComplete="new-password"
                                    required
                                />
                            </label>

                            {pinResetError && (
                                <div className="account-settings-feedback error">
                                    <Info size={16} />
                                    <span>{pinResetError}</span>
                                </div>
                            )}

                            {pinResetSuccess && (
                                <div className="account-settings-feedback success">
                                    <CircleCheck size={16} />
                                    <span>{pinResetSuccess}</span>
                                </div>
                            )}

                            <div className="account-settings-modal-actions account-settings-cashier-actions">
                                <div className="account-settings-modal-actions-left">
                                    <button
                                        type="button"
                                        className="account-settings-delete-cashier-button"
                                        onClick={handleDeleteCashier}
                                        disabled={
                                            isDeletingCashier ||
                                            isResettingPin
                                        }
                                    >
                                        <Trash2 size={15} />
                                        {isDeletingCashier
                                            ? "Deleting..."
                                            : "Delete Cashier"}
                                    </button>

                                    <button
                                        type="submit"
                                        className="account-settings-modal-submit"
                                        disabled={
                                            isDeletingCashier ||
                                            isResettingPin
                                        }
                                    >
                                        <KeyRound size={15} />
                                        {isResettingPin
                                            ? "Updating..."
                                            : "Update PIN"}
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    className="account-settings-modal-cancel"
                                    onClick={() => setSelectedCashier(null)}
                                    disabled={
                                        isDeletingCashier ||
                                        isResettingPin
                                    }
                                >
                                    Close
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
        </div>
    );
};

export default AccountSettings;