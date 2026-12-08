/**
 * Shared seed data and pure helper utilities for the Admin Panel tabs.
 */

export const DEPARTMENTS = [
  "Engineering",
  "HR",
  "Sales",
  "Marketing",
  "Finance",
  "Operations",
];

export const INITIAL_EMPLOYEES = [
  {
    id: 1,
    name: "John Doe",
    email: "john@example.com",
    department: "Engineering",
    position: "Senior Developer",
    joinDate: "2022-01-15",
    salary: 85000,
    status: "Active",
  },
  {
    id: 2,
    name: "Jane Smith",
    email: "jane@example.com",
    department: "HR",
    position: "HR Manager",
    joinDate: "2021-05-20",
    salary: 72000,
    status: "Active",
  },
  {
    id: 3,
    name: "Mike Johnson",
    email: "mike@example.com",
    department: "Sales",
    position: "Sales Executive",
    joinDate: "2022-09-10",
    salary: 64000,
    status: "Active",
  },
  {
    id: 4,
    name: "Sarah Wilson",
    email: "sarah@example.com",
    department: "Marketing",
    position: "Marketing Lead",
    joinDate: "2023-03-05",
    salary: 68000,
    status: "Active",
  },
  {
    id: 5,
    name: "David Chen",
    email: "david@example.com",
    department: "Finance",
    position: "Financial Analyst",
    joinDate: "2022-11-12",
    salary: 74000,
    status: "Active",
  },
  {
    id: 6,
    name: "Emily Brown",
    email: "emily@example.com",
    department: "Operations",
    position: "Operations Coordinator",
    joinDate: "2023-07-01",
    salary: 61000,
    status: "Active",
  },
];

export const EMPLOYEES_STORAGE_KEY = "hrms_employees";

export function loadInitialEmployees() {
  try {
    const raw = localStorage.getItem(EMPLOYEES_STORAGE_KEY);
    if (!raw) return INITIAL_EMPLOYEES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return INITIAL_EMPLOYEES;
  } catch {
    return INITIAL_EMPLOYEES;
  }
}

export function getTodayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getEmployeeAvatar(employeeId) {
  const avatarId = ((Math.abs(Number(employeeId) || 1) - 1) % 70) + 1;
  return `https://i.pravatar.cc/150?img=${avatarId}`;
}

export function matchesSearchQuery(fields, query) {
  const normalized = (query || "").trim().toLowerCase();
  if (!normalized) return true;
  return fields.some((field) =>
    String(field ?? "")
      .toLowerCase()
      .includes(normalized),
  );
}

export function calculateWorkHours(checkIn, checkOut) {
  if (!checkIn || !checkOut) return "0h 00m";
  const [inH, inM] = checkIn.split(":").map(Number);
  const [outH, outM] = checkOut.split(":").map(Number);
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

export function formatCurrency(amount) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

function escapeCsvCell(value) {
  const text = String(value ?? "");
  if (text.includes(",") || text.includes('"') || text.includes("\n")) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function downloadCsv(filename, headers, rows) {
  const csvLines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  const blob = new Blob([csvLines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
