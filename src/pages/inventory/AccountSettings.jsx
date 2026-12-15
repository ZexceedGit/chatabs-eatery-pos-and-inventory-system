import InventoryBar from "../../components/InventoryBar/InventoryBar";
import "../../pages-css/AccountSettings.css";
import {
  UserRound,
  ShieldCheck,
  LockKeyhole,
  Info,
  CircleCheck,
  KeyRound,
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
    cashier: "Cashier",
  };

  return roles[role] || "Staff";
};

const AccountSettings = ({ user }) => {
  const displayName =
    user?.fullName ||
    user?.username ||
    "Account User";

  const displayRole = getRoleLabel(user?.role);

  return (
    <div className="inventory-layout account-settings-layout">
      <InventoryBar activePage="Account Settings" user={user} />

      <main className="inventory-page account-settings-page">
        <div className="account-settings-container">
          <header className="account-settings-header">
            <div>
              <span className="account-settings-eyebrow">
                ACCOUNT MANAGEMENT
              </span>

              <h1>Account Settings</h1>

              <p>
                Manage your account information and security settings.
              </p>
            </div>

            <div className="account-settings-session">
              <span className="account-settings-session-dot" />
              Signed in
            </div>
          </header>

          <section className="account-settings-profile-card">
            <div className="account-settings-card-heading">
              <div className="account-settings-heading-icon">
                <UserRound size={19} />
              </div>

              <div>
                <h2>Account Information</h2>
                <p>Your Chatabs account details.</p>
              </div>
            </div>

            <div className="account-settings-profile">
              <div className="account-settings-profile-avatar">
                {getInitials(user?.fullName || user?.username)}
              </div>

              <div className="account-settings-profile-info">
                <h3>{displayName}</h3>
                <span>{displayRole}</span>
              </div>

              <div className="account-settings-account-status">
                <CircleCheck size={15} />
                Active session
              </div>
            </div>

            <div className="account-settings-details">
              <div className="account-settings-detail">
                <span>Full Name</span>
                <strong>{user?.fullName || "Not available"}</strong>
              </div>

              <div className="account-settings-detail">
                <span>Username</span>
                <strong>{user?.username || "Not available"}</strong>
              </div>

              <div className="account-settings-detail">
                <span>Account Role</span>
                <strong>{displayRole}</strong>
              </div>
            </div>
          </section>

          <section className="account-settings-security-card">
            <div className="account-settings-card-heading">
              <div className="account-settings-heading-icon">
                <ShieldCheck size={19} />
              </div>

              <div>
                <h2>Password & Security</h2>
                <p>Manage the security of your account.</p>
              </div>

              <span className="account-settings-coming-soon">
                Not connected
              </span>
            </div>

            <div className="account-settings-security-notice">
              <Info size={18} />

              <p>
                Password management is not connected to the authentication
                API yet. These fields are currently unavailable, and no
                password changes can be submitted.
              </p>
            </div>

            <div className="account-settings-password-section">
              <div className="account-settings-password-title">
                <div className="account-settings-password-icon">
                  <KeyRound size={18} />
                </div>

                <div>
                  <h3>Change Password</h3>
                  <p>Update your password to keep your account secure.</p>
                </div>
              </div>

              <div className="account-settings-password-fields">
                <label>
                  Current Password

                  <div className="account-settings-input-wrapper">
                    <LockKeyhole size={16} />

                    <input
                      type="password"
                      placeholder="Current password"
                      disabled
                    />
                  </div>
                </label>

                <label>
                  New Password

                  <div className="account-settings-input-wrapper">
                    <LockKeyhole size={16} />

                    <input
                      type="password"
                      placeholder="New password"
                      disabled
                    />
                  </div>
                </label>

                <label>
                  Confirm New Password

                  <div className="account-settings-input-wrapper">
                    <LockKeyhole size={16} />

                    <input
                      type="password"
                      placeholder="Confirm new password"
                      disabled
                    />
                  </div>
                </label>
              </div>

              <div className="account-settings-password-footer">
                <p>
                  Password updates will be available once backend support
                  is added.
                </p>

                <button type="button" disabled>
                  Change Password
                </button>
              </div>
            </div>
          </section>

          <div className="account-settings-footer">
            <span>CHATABS INVENTORY SYSTEM</span>
            <span>Account Settings</span>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AccountSettings;