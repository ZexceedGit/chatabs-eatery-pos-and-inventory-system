
import { useEffect, useState } from "react";
import InventoryBar from "../../components/InventoryBar/InventoryBar";
import "../../pages-css/AccountSettings.css";
import {
    UserRound,
    ShieldCheck,
    LockKeyhole,
    Info,
    CircleCheck,
    KeyRound,
    Save,
    Pencil
} from "lucide-react";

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
    const roles = {
        owner: "Owner",
        admin: "Administrator",
        cashier: "Cashier"
    };

    return roles[role] || "Staff";
};

const AccountSettings = ({ user }) => {
    const [activeTab, setActiveTab] = useState("profile");

    const [fullName, setFullName] = useState(user?.fullName || "");
    const [username, setUsername] = useState(user?.username || "");

    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [profileMessage, setProfileMessage] = useState("");
    const [passwordMessage, setPasswordMessage] = useState("");

    useEffect(() => {
        setFullName(user?.fullName || "");
        setUsername(user?.username || "");
    }, [user]);

    const displayName =
        user?.fullName ||
        user?.username ||
        "Account User";

    const displayRole = getRoleLabel(user?.role);

    const handleProfileSubmit = (event) => {
        event.preventDefault();

        setProfileMessage(
            "Profile updates are not connected to the account API yet. No changes have been saved."
        );
    };

    const handlePasswordSubmit = (event) => {
        event.preventDefault();

        if (!currentPassword || !newPassword || !confirmPassword) {
            setPasswordMessage("Please complete all password fields.");
            return;
        }

        if (newPassword !== confirmPassword) {
            setPasswordMessage("The new passwords do not match.");
            return;
        }

        setPasswordMessage(
            "Password updates are not connected to the account API yet. No changes have been saved."
        );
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
                                    <p>@{user?.username || "account"}</p>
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
                    </nav>

                    {activeTab === "profile" && (
                        <section
                            className="account-settings-tab-content"
                            role="tabpanel"
                        >
                            <div className="account-settings-section-heading">
                                <div className="account-settings-heading-icon">
                                    <UserRound size={19} />
                                </div>

                                <div>
                                    <h3>Personal Information</h3>
                                    <p>
                                        Manage the name and username associated with your account.
                                    </p>
                                </div>
                            </div>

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
                                                setProfileMessage("");
                                            }}
                                            placeholder="Enter your full name"
                                            autoComplete="name"
                                        />
                                    </label>

                                    <label className="account-settings-field">
                                        <span>Username</span>

                                        <input
                                            type="text"
                                            value={username}
                                            onChange={(event) => {
                                                setUsername(event.target.value);
                                                setProfileMessage("");
                                            }}
                                            placeholder="Enter your username"
                                            autoComplete="username"
                                        />
                                    </label>
                                </div>

                                {profileMessage && (
                                    <div className="account-settings-feedback">
                                        <Info size={16} />
                                        <span>{profileMessage}</span>
                                    </div>
                                )}

                                <div className="account-settings-form-footer">
                                    <p>
                                        These details identify your account throughout the system.
                                    </p>

                                    <button type="submit">
                                        <Save size={15} />
                                        Save Profile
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
                            <div className="account-settings-section-heading">
                                <div className="account-settings-heading-icon">
                                    <ShieldCheck size={19} />
                                </div>

                                <div>
                                    <h3>Login & Security</h3>
                                    <p>
                                        Manage your password and protect your account.
                                    </p>
                                </div>
                            </div>

                            <div className="account-settings-security-notice">
                                <Info size={17} />

                                <p>
                                    Your password is private and should never be shared.
                                    Changing your credentials will require verification
                                    through the account authentication service.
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
                                            Use your current password to set a new one.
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
                                                    setPasswordMessage("");
                                                }}
                                                placeholder="Enter current password"
                                                autoComplete="current-password"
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
                                                    setPasswordMessage("");
                                                }}
                                                placeholder="Enter new password"
                                                autoComplete="new-password"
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
                                                    setPasswordMessage("");
                                                }}
                                                placeholder="Confirm new password"
                                                autoComplete="new-password"
                                            />
                                        </div>
                                    </label>
                                </div>

                                {passwordMessage && (
                                    <div className="account-settings-feedback">
                                        <Info size={16} />
                                        <span>{passwordMessage}</span>
                                    </div>
                                )}

                                <div className="account-settings-form-footer">
                                    <p>
                                        Your new password will replace your current login password.
                                    </p>

                                    <button type="submit">
                                        <Pencil size={15} />
                                        Update Password
                                    </button>
                                </div>
                            </form>
                        </section>
                    )}

                    <footer className="account-settings-footer">
                        <span>CHATABS INVENTORY SYSTEM</span>
                        <span>Account Settings</span>
                    </footer>
                </div>
            </main>
        </div>
    );
};

export default AccountSettings;
