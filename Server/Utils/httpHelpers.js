/**
 * Shared HTTP error, validation, and formatting utilities for Express controllers.
 */

class HttpError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.name = "HttpError";
    this.statusCode = statusCode;
    this.details = details;
  }
}

function parsePositiveId(rawId, label = "ID") {
  const num = Number(rawId);
  if (!Number.isInteger(num) || num <= 0) {
    throw new HttpError(400, `Invalid ${label}: "${rawId}".`);
  }
  return num;
}

function isValidEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function matchesSearch(fields, query) {
  const normalized = String(query || "").trim().toLowerCase();
  if (!normalized) return true;
  return fields.some((field) =>
    String(field ?? "")
      .toLowerCase()
      .includes(normalized),
  );
}

function getTodayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getOffsetIsoDate(offsetDays) {
  const target = new Date();
  target.setDate(target.getDate() + offsetDays);
  const year = target.getFullYear();
  const month = String(target.getMonth() + 1).padStart(2, "0");
  const day = String(target.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function calculateWorkHours(checkIn, checkOut) {
  if (!checkIn || !checkOut) return "0h 00m";
  const [inH, inM] = String(checkIn).split(":").map(Number);
  const [outH, outM] = String(checkOut).split(":").map(Number);
  if (
    Number.isNaN(inH) ||
    Number.isNaN(inM) ||
    Number.isNaN(outH) ||
    Number.isNaN(outM)
  ) {
    return "0h 00m";
  }
  const diffMinutes = outH * 60 + outM - (inH * 60 + inM);
  if (diffMinutes <= 0) return "0h 00m";
  const hours = Math.floor(diffMinutes / 60);
  const minutes = diffMinutes % 60;
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

module.exports = {
  HttpError,
  parsePositiveId,
  isValidEmail,
  matchesSearch,
  getTodayIsoDate,
  getOffsetIsoDate,
  calculateWorkHours,
};
