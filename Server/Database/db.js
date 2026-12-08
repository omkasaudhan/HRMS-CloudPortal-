const fs = require("fs");
const path = require("path");
const { getOffsetIsoDate, getTodayIsoDate } = require("../Utils/httpHelpers");
const { hashPassword } = require("../Utils/security");

const DEFAULT_DB_PATH =
  process.env.HRMS_DB_FILE || path.join(__dirname, "data.json");

const DEPARTMENTS = [
  "Engineering",
  "HR",
  "Sales",
  "Marketing",
  "Finance",
  "Operations",
];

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

function buildSeedData() {
  const today = getTodayIsoDate();
  const yesterday = getOffsetIsoDate(-1);

  return {
    users: [
      {
        id: 1,
        name: "Admin User",
        email: "admin@acmecorp.com",
        passwordHash: hashPassword("Admin@123"),
        role: "Administrator",
        createdAt: new Date().toISOString(),
      },
    ],
    employees: [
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
    ],
    attendance: [
      {
        id: 1,
        employeeId: 1,
        date: today,
        checkIn: "09:00",
        checkOut: "18:05",
        status: "Present",
        notes: "On time",
      },
      {
        id: 2,
        employeeId: 2,
        date: today,
        checkIn: "08:55",
        checkOut: "17:45",
        status: "Present",
        notes: "HR onboarding session",
      },
      {
        id: 3,
        employeeId: 3,
        date: today,
        checkIn: "09:42",
        checkOut: "18:15",
        status: "Late",
        notes: "Traffic delay",
      },
      {
        id: 4,
        employeeId: 4,
        date: today,
        checkIn: "09:05",
        checkOut: "13:30",
        status: "Half Day",
        notes: "Approved afternoon off",
      },
      {
        id: 5,
        employeeId: 5,
        date: today,
        checkIn: "",
        checkOut: "",
        status: "On Leave",
        notes: "Scheduled annual leave",
      },
      {
        id: 6,
        employeeId: 6,
        date: today,
        checkIn: "09:02",
        checkOut: "18:00",
        status: "Present",
        notes: "Regular shift",
      },
      {
        id: 7,
        employeeId: 1,
        date: yesterday,
        checkIn: "08:58",
        checkOut: "18:10",
        status: "Present",
        notes: "Sprint release support",
      },
      {
        id: 8,
        employeeId: 3,
        date: yesterday,
        checkIn: "",
        checkOut: "",
        status: "Absent",
        notes: "Unplanned absence",
      },
    ],
    projects: [
      {
        id: 1,
        name: "HRMS Cloud Portal v2",
        department: "Engineering",
        leadId: 1,
        teamIds: [1, 2, 6],
        status: "In Progress",
        priority: "High",
        progress: 72,
        startDate: "2026-09-01",
        deadline: "2026-12-30",
        budget: 85000,
        description:
          "Modernize employee self-service, attendance tracking, and automated payroll exports.",
      },
      {
        id: 2,
        name: "Annual Talent Onboarding Drive",
        department: "HR",
        leadId: 2,
        teamIds: [2, 4],
        status: "In Progress",
        priority: "Medium",
        progress: 55,
        startDate: "2026-10-10",
        deadline: "2027-01-15",
        budget: 32000,
        description:
          "Standardize onboarding checklists, welcome kits, and 30-60-90 day review templates.",
      },
      {
        id: 3,
        name: "Q4 Enterprise Sales Pipeline",
        department: "Sales",
        leadId: 3,
        teamIds: [3, 4, 5],
        status: "Completed",
        priority: "High",
        progress: 100,
        startDate: "2026-08-01",
        deadline: "2026-11-30",
        budget: 48000,
        description:
          "Launch outbound CRM sequences and regional partner enablement collateral.",
      },
      {
        id: 4,
        name: "FY27 Budget & Cost Audit",
        department: "Finance",
        leadId: 5,
        teamIds: [5, 6],
        status: "Planning",
        priority: "Medium",
        progress: 20,
        startDate: "2026-12-01",
        deadline: "2027-02-20",
        budget: 24000,
        description:
          "Departmental cost center forecast and headcount planning for upcoming fiscal year.",
      },
      {
        id: 5,
        name: "Brand Refresh & Careers Site",
        department: "Marketing",
        leadId: 4,
        teamIds: [4, 1],
        status: "On Hold",
        priority: "Low",
        progress: 40,
        startDate: "2026-09-15",
        deadline: "2027-01-25",
        budget: 29500,
        description:
          "Redesign public careers landing pages with employee testimonials and team stories.",
      },
    ],
    settings: { ...DEFAULT_SETTINGS },
  };
}

/**
 * Lightweight JSON-file-backed persistence store with automatic seeding
 * and atomic file updates.
 */
function createDatabase(dbFilePath = DEFAULT_DB_PATH) {
  function ensureInitialized() {
    const dir = path.dirname(dbFilePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(dbFilePath)) {
      writeData(buildSeedData());
    }
  }

  function readData() {
    ensureInitialized();
    const raw = fs.readFileSync(dbFilePath, "utf8");
    return JSON.parse(raw);
  }

  function writeData(data) {
    const dir = path.dirname(dbFilePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tempFile = `${dbFilePath}.${process.pid}.tmp`;
    fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(tempFile, dbFilePath);
  }

  function updateData(mutator) {
    const state = readData();
    const result = mutator(state);
    writeData(state);
    return result;
  }

  function getNextId(collection) {
    return (
      collection.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) +
      1
    );
  }

  return {
    dbFilePath,
    DEPARTMENTS,
    DEFAULT_SETTINGS,
    readData,
    writeData,
    updateData,
    getNextId,
  };
}

const defaultDb = createDatabase(DEFAULT_DB_PATH);

module.exports = {
  ...defaultDb,
  createDatabase,
  buildSeedData,
};
