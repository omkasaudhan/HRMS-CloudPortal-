const db = require("../Database/db");
const { HttpError, isValidEmail } = require("../Utils/httpHelpers");
const {
  hashPassword,
  signToken,
  verifyPassword,
} = require("../Utils/security");

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function signup(req, res) {
  const { name, email, password } = req.body || {};
  const trimmedName = String(name || "").trim();
  const normalizedEmail = String(email || "").trim().toLowerCase();

  if (!trimmedName) {
    throw new HttpError(400, "Name is required.");
  }
  if (!isValidEmail(normalizedEmail)) {
    throw new HttpError(400, "A valid email address is required.");
  }
  if (typeof password !== "string" || password.length < 6) {
    throw new HttpError(400, "Password must be at least 6 characters long.");
  }

  const createdUser = db.updateData((state) => {
    const existing = state.users.find(
      (u) => u.email.toLowerCase() === normalizedEmail,
    );
    if (existing) {
      throw new HttpError(409, "An account with this email already exists.");
    }

    const user = {
      id: db.getNextId(state.users),
      name: trimmedName,
      email: normalizedEmail,
      passwordHash: hashPassword(password),
      role: "Administrator",
      createdAt: new Date().toISOString(),
    };
    state.users.push(user);
    return user;
  });

  const token = signToken({
    sub: createdUser.id,
    email: createdUser.email,
    role: createdUser.role,
  });

  res.status(201).json({
    success: true,
    token,
    user: sanitizeUser(createdUser),
  });
}

function login(req, res) {
  const { email, password } = req.body || {};
  const normalizedEmail = String(email || "").trim().toLowerCase();

  if (!isValidEmail(normalizedEmail) || typeof password !== "string" || !password) {
    throw new HttpError(400, "Email and password are required.");
  }

  const state = db.readData();
  const user = state.users.find(
    (u) => u.email.toLowerCase() === normalizedEmail,
  );
  if (!user || !verifyPassword(password, user.passwordHash)) {
    throw new HttpError(401, "Invalid email or password.");
  }

  const token = signToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });

  res.json({
    success: true,
    token,
    user: sanitizeUser(user),
  });
}

function getMe(req, res) {
  const state = db.readData();
  const user = state.users.find((u) => u.id === req.user.sub);
  if (!user) {
    throw new HttpError(404, "User account not found.");
  }
  res.json({
    success: true,
    user: sanitizeUser(user),
  });
}

function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || typeof newPassword !== "string" || newPassword.length < 8) {
    throw new HttpError(
      400,
      "Current password and a new password of at least 8 characters are required.",
    );
  }

  db.updateData((state) => {
    const user = state.users.find((u) => u.id === req.user.sub);
    if (!user) {
      throw new HttpError(404, "User account not found.");
    }
    if (!verifyPassword(currentPassword, user.passwordHash)) {
      throw new HttpError(401, "Current password is incorrect.");
    }
    user.passwordHash = hashPassword(newPassword);
  });

  res.json({
    success: true,
    message: "Password updated successfully.",
  });
}

module.exports = {
  signup,
  login,
  getMe,
  changePassword,
};
