const db = require("../Database/db");
const {
  HttpError,
  calculateWorkHours,
  getTodayIsoDate,
  matchesSearch,
  parsePositiveId,
} = require("../Utils/httpHelpers");

const ATTENDANCE_STATUSES = new Set([
  "Present",
  "Late",
  "Half Day",
  "Absent",
  "On Leave",
]);

function getDefaultTimes(status) {
  if (status === "Absent" || status === "On Leave") {
    return { checkIn: "", checkOut: "" };
  }
  if (status === "Half Day") {
    return { checkIn: "09:00", checkOut: "13:30" };
  }
  if (status === "Late") {
    return { checkIn: "09:35", checkOut: "18:00" };
  }
  return { checkIn: "09:00", checkOut: "18:00" };
}

function enrichRecord(record, employeeMap) {
  const employee = employeeMap.get(record.employeeId) || null;
  return {
    ...record,
    workHours: calculateWorkHours(record.checkIn, record.checkOut),
    employee,
  };
}

function validateAttendanceInput(body, employees) {
  const employeeId = parsePositiveId(body.employeeId, "employeeId");
  const exists = employees.some((emp) => emp.id === employeeId);
  if (!exists) {
    throw new HttpError(404, `Employee ${employeeId} does not exist.`);
  }

  const date = String(body.date || getTodayIsoDate()).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new HttpError(400, "Date must be formatted as YYYY-MM-DD.");
  }

  const status = String(body.status || "Present").trim();
  if (!ATTENDANCE_STATUSES.has(status)) {
    throw new HttpError(400, `Invalid attendance status: "${status}".`);
  }

  const isOff = status === "Absent" || status === "On Leave";
  const checkIn = isOff ? "" : String(body.checkIn || "").trim();
  const checkOut = isOff ? "" : String(body.checkOut || "").trim();

  if (!isOff && checkIn && checkOut && checkOut <= checkIn) {
    throw new HttpError(
      400,
      "Check-out time must be later than check-in time.",
    );
  }

  return {
    employeeId,
    date,
    status,
    checkIn,
    checkOut,
    notes: String(body.notes || "").trim(),
  };
}

function listAttendance(req, res) {
  const { date, department, status, search } = req.query;
  const state = db.readData();
  const employeeMap = new Map(state.employees.map((e) => [e.id, e]));

  const records = state.attendance
    .map((rec) => enrichRecord(rec, employeeMap))
    .filter((rec) => {
      if (!rec.employee) return false;
      if (date && date !== "all" && rec.date !== date) return false;
      if (
        department &&
        department !== "All" &&
        rec.employee.department !== department
      ) {
        return false;
      }
      if (status && status !== "All" && rec.status !== status) return false;
      return matchesSearch(
        [
          rec.employee.name,
          rec.employee.email,
          rec.employee.department,
          rec.employee.position,
          rec.status,
          rec.notes,
        ],
        search,
      );
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.employeeId - b.employeeId);

  res.json({
    success: true,
    count: records.length,
    records,
  });
}

function markAttendance(req, res) {
  const saved = db.updateData((state) => {
    const clean = validateAttendanceInput(req.body || {}, state.employees);
    const existingIdx = state.attendance.findIndex(
      (rec) => rec.employeeId === clean.employeeId && rec.date === clean.date,
    );

    let record;
    if (existingIdx !== -1) {
      record = { ...state.attendance[existingIdx], ...clean };
      state.attendance[existingIdx] = record;
    } else {
      record = { id: db.getNextId(state.attendance), ...clean };
      state.attendance.unshift(record);
    }

    const employeeMap = new Map(state.employees.map((e) => [e.id, e]));
    return enrichRecord(record, employeeMap);
  });

  res.status(201).json({
    success: true,
    record: saved,
  });
}

function initializeDailyAttendance(req, res) {
  const date = String(req.body?.date || getTodayIsoDate()).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new HttpError(400, "Date must be formatted as YYYY-MM-DD.");
  }

  const createdRecords = db.updateData((state) => {
    const existingIds = new Set(
      state.attendance
        .filter((rec) => rec.date === date)
        .map((rec) => rec.employeeId),
    );
    let nextId = db.getNextId(state.attendance);
    const additions = state.employees
      .filter((emp) => !existingIds.has(emp.id))
      .map((emp) => ({
        id: nextId++,
        employeeId: emp.id,
        date,
        checkIn: "09:00",
        checkOut: "18:00",
        status: "Present",
        notes: "Daily roster initialized",
      }));

    state.attendance.unshift(...additions);
    const employeeMap = new Map(state.employees.map((e) => [e.id, e]));
    return additions.map((rec) => enrichRecord(rec, employeeMap));
  });

  res.status(201).json({
    success: true,
    createdCount: createdRecords.length,
    records: createdRecords,
  });
}

function updateAttendance(req, res) {
  const id = parsePositiveId(req.params.id, "attendance ID");
  const updated = db.updateData((state) => {
    const idx = state.attendance.findIndex((rec) => rec.id === id);
    if (idx === -1) {
      throw new HttpError(404, `Attendance record ${id} not found.`);
    }
    const merged = { ...state.attendance[idx], ...(req.body || {}) };
    const clean = validateAttendanceInput(merged, state.employees);
    state.attendance[idx] = { id, ...clean };

    const employeeMap = new Map(state.employees.map((e) => [e.id, e]));
    return enrichRecord(state.attendance[idx], employeeMap);
  });

  res.json({
    success: true,
    record: updated,
  });
}

function updateAttendanceStatus(req, res) {
  const id = parsePositiveId(req.params.id, "attendance ID");
  const nextStatus = String(req.body?.status || "").trim();
  if (!ATTENDANCE_STATUSES.has(nextStatus)) {
    throw new HttpError(400, `Invalid attendance status: "${nextStatus}".`);
  }

  const updated = db.updateData((state) => {
    const rec = state.attendance.find((item) => item.id === id);
    if (!rec) {
      throw new HttpError(404, `Attendance record ${id} not found.`);
    }
    const isOff = nextStatus === "Absent" || nextStatus === "On Leave";
    const defaults = getDefaultTimes(nextStatus);
    rec.status = nextStatus;
    rec.checkIn = isOff ? "" : rec.checkIn || defaults.checkIn;
    rec.checkOut = isOff ? "" : rec.checkOut || defaults.checkOut;

    const employeeMap = new Map(state.employees.map((e) => [e.id, e]));
    return enrichRecord(rec, employeeMap);
  });

  res.json({
    success: true,
    record: updated,
  });
}

function deleteAttendance(req, res) {
  const id = parsePositiveId(req.params.id, "attendance ID");
  const removed = db.updateData((state) => {
    const idx = state.attendance.findIndex((rec) => rec.id === id);
    if (idx === -1) {
      throw new HttpError(404, `Attendance record ${id} not found.`);
    }
    const [deleted] = state.attendance.splice(idx, 1);
    return deleted;
  });

  res.json({
    success: true,
    record: removed,
  });
}

module.exports = {
  listAttendance,
  markAttendance,
  initializeDailyAttendance,
  updateAttendance,
  updateAttendanceStatus,
  deleteAttendance,
};
