import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { authApi, getAuthToken, settingsApi } from "../../services/hrmsApi";
import "./Settings.css";

const STORAGE_KEY = "hrms_admin_settings";

const SETTINGS_SECTIONS = [
  { id: "company", label: "Company Profile", icon: "🏢" },
  { id: "attendance", label: "Attendance & Leave", icon: "🕒" },
  { id: "notifications", label: "Notifications", icon: "🔔" },
  { id: "security", label: "Security & Access", icon: "🔒" },
];

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const DEFAULT_SETTINGS = {
  companyName: "Acme Corp HRMS",
  industry: "Information Technology",
  contactEmail: "hr@acmecorp.com",
  contactPhone: "+1 (555) 234-8910",
  website: "https://acmecorp.example.com",
  timezone: "America/New_York",
  currency: "USD",
  address: "350 Innovation Way, Suite 400, Austin, TX",
  workStartTime: "09:00",
  workEndTime: "18:00",
  gracePeriodMinutes: 15,
  annualLeaveDays: 18,
  sickLeaveDays: 10,
  autoMarkAbsent: true,
  workingDays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
  notifyDailyDigest: true,
  notifyLateCheckIn: true,
  notifyLeaveRequests: true,
  notifyProjectDeadlines: true,
  notifyPayrollSummary: false,
  adminName: "Admin User",
  adminEmail: "admin@acmecorp.com",
  twoFactorAuth: true,
  sessionTimeout: "30",
  passwordPolicy: "Strong",
};

function loadInitialSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      workingDays: Array.isArray(parsed.workingDays)
        ? parsed.workingDays
        : DEFAULT_SETTINGS.workingDays,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/**
 * Reusable toggle row for boolean configuration options.
 */
function SettingToggle({ id, title, description, checked, onChange }) {
  return (
    <div className="set-toggle-row">
      <div className="set-toggle-text">
        <label htmlFor={id}>{title}</label>
        <p>{description}</p>
      </div>
      <label className="set-switch" aria-label={title}>
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="set-slider" />
      </label>
    </div>
  );
}

/**
 * System Settings tab covering company profile, attendance policies,
 * notification preferences, and security settings with local persistence.
 */
function Settings() {
  const outletContext = useOutletContext() || {};
  const onSettingsSaved = outletContext.onSettingsSaved;
  const [activeSection, setActiveSection] = useState("company");
  const [settings, setSettings] = useState(() => loadInitialSettings());
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [statusMessage, setStatusMessage] = useState(null);

  useEffect(() => {
    let cancelled = false;
    settingsApi
      .get()
      .then((res) => {
        if (!cancelled && res?.settings) {
          setSettings((prev) => ({ ...prev, ...res.settings }));
        }
      })
      .catch(() => {
        // Fallback silently to localStorage/defaults when server is offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const updateField = (field, value) => {
    setSettings((prev) => ({ ...prev, [field]: value }));
    if (statusMessage) setStatusMessage(null);
  };

  const toggleWorkingDay = (day) => {
    setSettings((prev) => {
      const exists = prev.workingDays.includes(day);
      const nextDays = exists
        ? prev.workingDays.filter((d) => d !== day)
        : [...prev.workingDays, day];
      return { ...prev, workingDays: nextDays };
    });
    if (statusMessage) setStatusMessage(null);
  };

  const handleSave = async (e) => {
    e.preventDefault();

    if (!settings.companyName.trim()) {
      setStatusMessage({
        type: "error",
        text: "Company name cannot be empty.",
      });
      return;
    }

    if (!settings.contactEmail.includes("@")) {
      setStatusMessage({
        type: "error",
        text: "Please enter a valid HR contact email address.",
      });
      return;
    }

    if (settings.workEndTime <= settings.workStartTime) {
      setStatusMessage({
        type: "error",
        text: "Work end time must be later than work start time.",
      });
      return;
    }

    if (settings.workingDays.length === 0) {
      setStatusMessage({
        type: "error",
        text: "Select at least one working day in Attendance & Leave.",
      });
      return;
    }

    const hasPasswordInput =
      passwordForm.currentPassword ||
      passwordForm.newPassword ||
      passwordForm.confirmPassword;

    if (hasPasswordInput) {
      if (!passwordForm.currentPassword) {
        setStatusMessage({
          type: "error",
          text: "Enter your current password to change your password.",
        });
        return;
      }
      if (passwordForm.newPassword.length < 8) {
        setStatusMessage({
          type: "error",
          text: "New password must be at least 8 characters long.",
        });
        return;
      }
      if (passwordForm.newPassword !== passwordForm.confirmPassword) {
        setStatusMessage({
          type: "error",
          text: "New password and confirmation do not match.",
        });
        return;
      }
    }

    let nextSettings = settings;
    try {
      const res = await settingsApi.update(settings);
      if (res?.settings) {
        nextSettings = res.settings;
        setSettings(res.settings);
      }
      if (hasPasswordInput && getAuthToken()) {
        await authApi.changePassword({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        });
      }
    } catch (err) {
      if (!err.isNetworkError) {
        setStatusMessage({
          type: "error",
          text: err.message,
        });
        return;
      }
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSettings));
    } catch {
      // Ignore storage quota errors in restricted environments
    }

    onSettingsSaved?.({
      companyName: nextSettings.companyName.trim() || "HR System",
      adminName: nextSettings.adminName.trim() || "Admin User",
    });

    setPasswordForm({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });
    setStatusMessage({
      type: "success",
      text: hasPasswordInput
        ? "Settings and password updated successfully."
        : "Settings saved successfully.",
    });
  };

  const handleResetDefaults = async () => {
    let resetValue = DEFAULT_SETTINGS;
    try {
      const res = await settingsApi.reset();
      if (res?.settings) {
        resetValue = res.settings;
      }
    } catch (err) {
      if (!err.isNetworkError) {
        setStatusMessage({ type: "error", text: err.message });
        return;
      }
    }

    setSettings(resetValue);
    setPasswordForm({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    onSettingsSaved?.({
      companyName: resetValue.companyName,
      adminName: resetValue.adminName,
    });
    setStatusMessage({
      type: "success",
      text: "Settings restored to default values.",
    });
  };

  return (
    <section className="settings-section">
      <div className="section-header">
        <div>
          <h2>System Settings</h2>
          <p className="set-subtitle">
            Configure organization details, work schedules, alerts, and security controls.
          </p>
        </div>
        <div className="set-header-actions">
          <button
            type="button"
            className="set-btn-secondary"
            onClick={handleResetDefaults}
          >
            ↺ Reset Defaults
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`set-banner ${statusMessage.type === "error" ? "error" : "success"}`}
          role="status"
        >
          <span>{statusMessage.text}</span>
          <button
            type="button"
            className="set-banner-close"
            onClick={() => setStatusMessage(null)}
            aria-label="Dismiss notification"
          >
            ✕
          </button>
        </div>
      )}

      <div className="set-layout">
        <aside className="set-sidebar" aria-label="Settings sections">
          {SETTINGS_SECTIONS.map((sec) => (
            <button
              key={sec.id}
              type="button"
              className={`set-nav-btn ${activeSection === sec.id ? "active" : ""}`}
              onClick={() => setActiveSection(sec.id)}
            >
              <span className="set-nav-icon">{sec.icon}</span>
              <span>{sec.label}</span>
            </button>
          ))}
        </aside>

        <form className="set-card" onSubmit={handleSave}>
          {activeSection === "company" && (
            <div className="set-panel">
              <h3>Company Profile</h3>
              <p className="set-panel-desc">
                Core organization metadata used across employee records and reports.
              </p>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="set-company-name">Company Name *</label>
                  <input
                    id="set-company-name"
                    type="text"
                    className="set-input"
                    value={settings.companyName}
                    onChange={(e) => updateField("companyName", e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="set-industry">Industry</label>
                  <input
                    id="set-industry"
                    type="text"
                    className="set-input"
                    value={settings.industry}
                    onChange={(e) => updateField("industry", e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="set-contact-email">HR Contact Email *</label>
                  <input
                    id="set-contact-email"
                    type="email"
                    className="set-input"
                    value={settings.contactEmail}
                    onChange={(e) =>
                      updateField("contactEmail", e.target.value)
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="set-contact-phone">Phone Number</label>
                  <input
                    id="set-contact-phone"
                    type="tel"
                    className="set-input"
                    value={settings.contactPhone}
                    onChange={(e) =>
                      updateField("contactPhone", e.target.value)
                    }
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="set-timezone">Default Timezone</label>
                  <select
                    id="set-timezone"
                    className="set-select"
                    value={settings.timezone}
                    onChange={(e) => updateField("timezone", e.target.value)}
                  >
                    <option value="America/New_York">
                      America/New_York (EST/EDT)
                    </option>
                    <option value="America/Los_Angeles">
                      America/Los_Angeles (PST/PDT)
                    </option>
                    <option value="Europe/London">Europe/London (GMT/BST)</option>
                    <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                    <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="set-currency">Payroll Currency</label>
                  <select
                    id="set-currency"
                    className="set-select"
                    value={settings.currency}
                    onChange={(e) => updateField("currency", e.target.value)}
                  >
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="INR">INR (₹)</option>
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="set-website">Website</label>
                  <input
                    id="set-website"
                    type="url"
                    className="set-input"
                    value={settings.website}
                    onChange={(e) => updateField("website", e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="set-address">Headquarters Address</label>
                  <input
                    id="set-address"
                    type="text"
                    className="set-input"
                    value={settings.address}
                    onChange={(e) => updateField("address", e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {activeSection === "attendance" && (
            <div className="set-panel">
              <h3>Attendance &amp; Leave Rules</h3>
              <p className="set-panel-desc">
                Define standard shift windows, grace periods, and annual leave quotas.
              </p>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="set-start-time">Shift Start Time</label>
                  <input
                    id="set-start-time"
                    type="time"
                    className="set-input"
                    value={settings.workStartTime}
                    onChange={(e) =>
                      updateField("workStartTime", e.target.value)
                    }
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="set-end-time">Shift End Time</label>
                  <input
                    id="set-end-time"
                    type="time"
                    className="set-input"
                    value={settings.workEndTime}
                    onChange={(e) => updateField("workEndTime", e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="set-grace">Late Grace Period (Minutes)</label>
                  <input
                    id="set-grace"
                    type="number"
                    min="0"
                    max="120"
                    className="set-input"
                    value={settings.gracePeriodMinutes}
                    onChange={(e) =>
                      updateField(
                        "gracePeriodMinutes",
                        Math.max(0, Number(e.target.value) || 0),
                      )
                    }
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="set-annual-leave">Annual Paid Leave (Days)</label>
                  <input
                    id="set-annual-leave"
                    type="number"
                    min="0"
                    max="60"
                    className="set-input"
                    value={settings.annualLeaveDays}
                    onChange={(e) =>
                      updateField(
                        "annualLeaveDays",
                        Math.max(0, Number(e.target.value) || 0),
                      )
                    }
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="set-sick-leave">Sick Leave Allowance (Days)</label>
                  <input
                    id="set-sick-leave"
                    type="number"
                    min="0"
                    max="60"
                    className="set-input"
                    value={settings.sickLeaveDays}
                    onChange={(e) =>
                      updateField(
                        "sickLeaveDays",
                        Math.max(0, Number(e.target.value) || 0),
                      )
                    }
                  />
                </div>
                <div className="form-group">
                  <span className="set-field-label">Working Days</span>
                  <div className="set-weekday-pills">
                    {WEEKDAYS.map((day) => {
                      const active = settings.workingDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          className={`set-day-pill ${active ? "active" : ""}`}
                          onClick={() => toggleWorkingDay(day)}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <SettingToggle
                id="set-auto-absent"
                title="Auto-Mark Absent After Shift Cutoff"
                description="Automatically mark employees as Absent if no check-in is logged within 2 hours of shift start."
                checked={settings.autoMarkAbsent}
                onChange={(val) => updateField("autoMarkAbsent", val)}
              />
            </div>
          )}

          {activeSection === "notifications" && (
            <div className="set-panel">
              <h3>Notifications &amp; Alerts</h3>
              <p className="set-panel-desc">
                Choose which automated HR alerts and digests are delivered to administrators.
              </p>

              <div className="set-toggle-list">
                <SettingToggle
                  id="set-notify-digest"
                  title="Daily Attendance Digest"
                  description="Receive a morning summary of check-ins, absences, and scheduled leaves."
                  checked={settings.notifyDailyDigest}
                  onChange={(val) => updateField("notifyDailyDigest", val)}
                />
                <SettingToggle
                  id="set-notify-late"
                  title="Late Check-In Alerts"
                  description="Notify HR managers immediately when an employee checks in past the grace period."
                  checked={settings.notifyLateCheckIn}
                  onChange={(val) => updateField("notifyLateCheckIn", val)}
                />
                <SettingToggle
                  id="set-notify-leave"
                  title="Leave Request Notifications"
                  description="Send real-time alerts when team members submit new leave requests."
                  checked={settings.notifyLeaveRequests}
                  onChange={(val) => updateField("notifyLeaveRequests", val)}
                />
                <SettingToggle
                  id="set-notify-proj"
                  title="Project Deadline Reminders"
                  description="Remind project leads 3 days before upcoming project milestones and deadlines."
                  checked={settings.notifyProjectDeadlines}
                  onChange={(val) => updateField("notifyProjectDeadlines", val)}
                />
                <SettingToggle
                  id="set-notify-payroll"
                  title="Weekly Payroll Summary"
                  description="Send weekly overtime and payroll forecast summaries to the Finance team."
                  checked={settings.notifyPayrollSummary}
                  onChange={(val) => updateField("notifyPayrollSummary", val)}
                />
              </div>
            </div>
          )}

          {activeSection === "security" && (
            <div className="set-panel">
              <h3>Security &amp; Access</h3>
              <p className="set-panel-desc">
                Manage administrator credentials, session timeouts, and account protection.
              </p>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="set-admin-name">Administrator Name</label>
                  <input
                    id="set-admin-name"
                    type="text"
                    className="set-input"
                    value={settings.adminName}
                    onChange={(e) => updateField("adminName", e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="set-admin-email">Administrator Email</label>
                  <input
                    id="set-admin-email"
                    type="email"
                    className="set-input"
                    value={settings.adminEmail}
                    onChange={(e) => updateField("adminEmail", e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="set-session-timeout">Session Timeout</label>
                  <select
                    id="set-session-timeout"
                    className="set-select"
                    value={settings.sessionTimeout}
                    onChange={(e) =>
                      updateField("sessionTimeout", e.target.value)
                    }
                  >
                    <option value="15">15 minutes</option>
                    <option value="30">30 minutes</option>
                    <option value="60">1 hour</option>
                    <option value="240">4 hours</option>
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="set-pwd-policy">Password Policy</label>
                  <select
                    id="set-pwd-policy"
                    className="set-select"
                    value={settings.passwordPolicy}
                    onChange={(e) =>
                      updateField("passwordPolicy", e.target.value)
                    }
                  >
                    <option value="Standard">Standard (8+ characters)</option>
                    <option value="Strong">
                      Strong (12+ chars, symbols &amp; numbers)
                    </option>
                  </select>
                </div>
              </div>

              <SettingToggle
                id="set-2fa"
                title="Require Two-Factor Authentication (2FA)"
                description="Enforce authenticator or OTP verification on all administrator logins."
                checked={settings.twoFactorAuth}
                onChange={(val) => updateField("twoFactorAuth", val)}
              />

              <div className="set-password-box">
                <h4>Update Password (Optional)</h4>
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="set-cur-pwd">Current Password</label>
                    <input
                      id="set-cur-pwd"
                      type="password"
                      className="set-input"
                      placeholder="••••••••"
                      value={passwordForm.currentPassword}
                      onChange={(e) =>
                        setPasswordForm((prev) => ({
                          ...prev,
                          currentPassword: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="set-new-pwd">New Password</label>
                    <input
                      id="set-new-pwd"
                      type="password"
                      className="set-input"
                      placeholder="At least 8 characters"
                      value={passwordForm.newPassword}
                      onChange={(e) =>
                        setPasswordForm((prev) => ({
                          ...prev,
                          newPassword: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="set-confirm-pwd">Confirm New Password</label>
                    <input
                      id="set-confirm-pwd"
                      type="password"
                      className="set-input"
                      placeholder="Re-enter new password"
                      value={passwordForm.confirmPassword}
                      onChange={(e) =>
                        setPasswordForm((prev) => ({
                          ...prev,
                          confirmPassword: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="form-actions set-footer-actions">
            <button type="submit" className="btn-submit">
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}

export default Settings;
