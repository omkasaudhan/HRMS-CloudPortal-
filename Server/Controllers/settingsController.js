const db = require("../Database/db");
const { HttpError, isValidEmail } = require("../Utils/httpHelpers");

function getSettings(_req, res) {
  const { settings } = db.readData();
  res.json({
    success: true,
    settings,
  });
}

function updateSettings(req, res) {
  const incoming = req.body || {};

  const updated = db.updateData((state) => {
    const merged = {
      ...state.settings,
      ...incoming,
    };

    if (!String(merged.companyName || "").trim()) {
      throw new HttpError(400, "Company name cannot be empty.");
    }
    if (!isValidEmail(merged.contactEmail)) {
      throw new HttpError(400, "A valid HR contact email is required.");
    }
    if (merged.workEndTime <= merged.workStartTime) {
      throw new HttpError(
        400,
        "Work end time must be later than work start time.",
      );
    }
    if (!Array.isArray(merged.workingDays) || merged.workingDays.length === 0) {
      throw new HttpError(400, "Select at least one working day.");
    }

    state.settings = {
      ...merged,
      companyName: String(merged.companyName).trim(),
      contactEmail: String(merged.contactEmail).trim(),
      adminName: String(merged.adminName || "Admin User").trim(),
    };
    return state.settings;
  });

  res.json({
    success: true,
    settings: updated,
  });
}

function resetSettings(_req, res) {
  const reset = db.updateData((state) => {
    state.settings = { ...db.DEFAULT_SETTINGS };
    return state.settings;
  });

  res.json({
    success: true,
    settings: reset,
  });
}

module.exports = {
  getSettings,
  updateSettings,
  resetSettings,
};
