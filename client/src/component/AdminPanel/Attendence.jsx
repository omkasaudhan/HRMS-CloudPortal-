import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import StatCards from "./StatCards";
import {
  DEPARTMENTS,
  INITIAL_EMPLOYEES,
  calculateWorkHours,
  downloadCsv,
  getEmployeeAvatar,
  getTodayIsoDate,
  matchesSearchQuery,
} from "./hrmsData";
import { attendanceApi } from "../../services/hrmsApi";
import "./Attendance.css";

const ATTENDANCE_STATUSES = [
  "Present",
  "Late",
  "Half Day",
  "Absent",
  "On Leave",
];

const STATUS_BADGE_MAP = {
  Present: "att-badge-present",
  Late: "att-badge-late",
  "Half Day": "att-badge-half",
  Absent: "att-badge-absent",
  "On Leave": "att-badge-leave",
};

function createInitialRecords(today) {
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = `${yesterdayDate.getFullYear()}-${String(
    yesterdayDate.getMonth() + 1,
  ).padStart(2, "0")}-${String(yesterdayDate.getDate()).padStart(2, "0")}`;

  return [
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
  ];
}

function getDefaultTimesForStatus(status) {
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

/**
 * Attendance management tab with daily/all-date filtering, quick status marking,
 * inline record creation/editing, and CSV export.
 */
function Attendance() {
  const outletContext = useOutletContext() || {};
  const employees = outletContext.employees || INITIAL_EMPLOYEES;
  const globalSearch = outletContext.searchQuery || "";

  const [today] = useState(() => getTodayIsoDate());
  const [records, setRecords] = useState(() => createInitialRecords(today));

  useEffect(() => {
    let cancelled = false;
    attendanceApi
      .list({ date: "all" })
      .then((res) => {
        if (!cancelled && Array.isArray(res?.records)) {
          setRecords(res.records);
        }
      })
      .catch(() => {
        // Fallback silently to local records when server is offline
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const [selectedDate, setSelectedDate] = useState(today);
  const [showAllDates, setShowAllDates] = useState(false);
  const [departmentFilter, setDepartmentFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [localSearch, setLocalSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formError, setFormError] = useState("");
  const [formData, setFormData] = useState({
    employeeId: String(employees[0]?.id ?? ""),
    date: today,
    status: "Present",
    checkIn: "09:00",
    checkOut: "18:00",
    notes: "",
  });

  const employeeMap = useMemo(() => {
    const map = new Map();
    employees.forEach((emp) => map.set(emp.id, emp));
    return map;
  }, [employees]);

  const enrichedRecords = useMemo(() => {
    return records
      .map((rec) => {
        const employee = employeeMap.get(rec.employeeId);
        if (!employee) return null;
        return {
          ...rec,
          employee,
          workHours: calculateWorkHours(rec.checkIn, rec.checkOut),
        };
      })
      .filter(Boolean);
  }, [records, employeeMap]);

  const dateScopedRecords = useMemo(() => {
    if (showAllDates || !selectedDate) return enrichedRecords;
    return enrichedRecords.filter((rec) => rec.date === selectedDate);
  }, [enrichedRecords, selectedDate, showAllDates]);

  const filteredRecords = useMemo(() => {
    const activeSearch = localSearch || globalSearch;
    return dateScopedRecords
      .filter((rec) => {
        if (
          departmentFilter !== "All" &&
          rec.employee.department !== departmentFilter
        ) {
          return false;
        }
        if (statusFilter !== "All" && rec.status !== statusFilter) {
          return false;
        }
        return matchesSearchQuery(
          [
            rec.employee.name,
            rec.employee.email,
            rec.employee.department,
            rec.employee.position,
            rec.status,
            rec.notes,
          ],
          activeSearch,
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date) || a.employeeId - b.employeeId);
  }, [
    dateScopedRecords,
    departmentFilter,
    statusFilter,
    localSearch,
    globalSearch,
  ]);

  const stats = useMemo(() => {
    const total = dateScopedRecords.length;
    const presentCount = dateScopedRecords.filter(
      (r) => r.status === "Present",
    ).length;
    const lateOrHalfCount = dateScopedRecords.filter(
      (r) => r.status === "Late" || r.status === "Half Day",
    ).length;
    const absentOrLeaveCount = dateScopedRecords.filter(
      (r) => r.status === "Absent" || r.status === "On Leave",
    ).length;
    const presentRate =
      total > 0 ? Math.round(((presentCount + lateOrHalfCount) / total) * 100) : 0;

    return [
      {
        label: showAllDates ? "Total Logs" : "Daily Headcount",
        value: total,
        icon: "📋",
        color: "#667eea",
        subtitle: showAllDates ? "Across all recorded dates" : `Date: ${selectedDate}`,
      },
      {
        label: "Present On Time",
        value: presentCount,
        icon: "✓",
        color: "#10b981",
        subtitle: `${presentRate}% active attendance`,
      },
      {
        label: "Late / Half Day",
        value: lateOrHalfCount,
        icon: "⏰",
        color: "#f59e0b",
        subtitle: "Requires shift review",
      },
      {
        label: "Absent / On Leave",
        value: absentOrLeaveCount,
        icon: "🏖️",
        color: "#ef4444",
        subtitle: "Not checked in",
      },
    ];
  }, [dateScopedRecords, selectedDate, showAllDates]);

  const openCreateForm = () => {
    setEditingId(null);
    setFormError("");
    setFormData({
      employeeId: String(employees[0]?.id ?? ""),
      date: selectedDate || today,
      status: "Present",
      checkIn: "09:00",
      checkOut: "18:00",
      notes: "",
    });
    setShowForm(true);
  };

  const openEditForm = (record) => {
    setEditingId(record.id);
    setFormError("");
    setFormData({
      employeeId: String(record.employeeId),
      date: record.date,
      status: record.status,
      checkIn: record.checkIn,
      checkOut: record.checkOut,
      notes: record.notes || "",
    });
    setShowForm(true);
  };

  const handleStatusInputChange = (nextStatus) => {
    const isOff = nextStatus === "Absent" || nextStatus === "On Leave";
    const defaults = getDefaultTimesForStatus(nextStatus);
    setFormData((prev) => ({
      ...prev,
      status: nextStatus,
      checkIn: isOff ? "" : prev.checkIn || defaults.checkIn,
      checkOut: isOff ? "" : prev.checkOut || defaults.checkOut,
    }));
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    const empId = Number(formData.employeeId);
    if (!empId || !formData.date) {
      setFormError("Please select both an employee and a date.");
      return;
    }

    const isOff =
      formData.status === "Absent" || formData.status === "On Leave";
    if (!isOff && formData.checkIn && formData.checkOut) {
      if (formData.checkOut <= formData.checkIn) {
        setFormError("Check-out time must be later than check-in time.");
        return;
      }
    }

    const cleanEntry = {
      employeeId: empId,
      date: formData.date,
      status: formData.status,
      checkIn: isOff ? "" : formData.checkIn,
      checkOut: isOff ? "" : formData.checkOut,
      notes: formData.notes.trim(),
    };

    try {
      const res =
        editingId !== null
          ? await attendanceApi.update(editingId, cleanEntry)
          : await attendanceApi.mark(cleanEntry);
      const saved = res.record;
      setRecords((prev) => {
        const idx = prev.findIndex((r) => r.id === saved.id);
        if (idx !== -1) {
          return prev.map((r) => (r.id === saved.id ? saved : r));
        }
        return [saved, ...prev];
      });
    } catch (err) {
      if (!err.isNetworkError) {
        setFormError(err.message);
        return;
      }
      setRecords((prev) => {
        if (editingId !== null) {
          return prev.map((rec) =>
            rec.id === editingId ? { ...rec, ...cleanEntry } : rec,
          );
        }

        const existingIdx = prev.findIndex(
          (rec) => rec.employeeId === empId && rec.date === formData.date,
        );
        if (existingIdx !== -1) {
          return prev.map((rec, idx) =>
            idx === existingIdx ? { ...rec, ...cleanEntry } : rec,
          );
        }

        const nextId =
          prev.reduce((max, rec) => Math.max(max, rec.id), 0) + 1;
        return [{ id: nextId, ...cleanEntry }, ...prev];
      });
    }

    if (!showAllDates && formData.date !== selectedDate) {
      setSelectedDate(formData.date);
    }
    setShowForm(false);
    setEditingId(null);
    setFormError("");
  };

  const handleQuickStatus = async (recordId, nextStatus) => {
    try {
      const res = await attendanceApi.updateStatus(recordId, nextStatus);
      setRecords((prev) =>
        prev.map((rec) => (rec.id === recordId ? res.record : rec)),
      );
      return;
    } catch (err) {
      if (!err.isNetworkError) return;
    }

    const defaults = getDefaultTimesForStatus(nextStatus);
    setRecords((prev) =>
      prev.map((rec) => {
        if (rec.id !== recordId) return rec;
        const isOff = nextStatus === "Absent" || nextStatus === "On Leave";
        return {
          ...rec,
          status: nextStatus,
          checkIn: isOff ? "" : rec.checkIn || defaults.checkIn,
          checkOut: isOff ? "" : rec.checkOut || defaults.checkOut,
        };
      }),
    );
  };

  const handleInitializeDailySheet = async () => {
    if (!selectedDate) return;
    try {
      const res = await attendanceApi.initialize(selectedDate);
      if (Array.isArray(res?.records) && res.records.length > 0) {
        setRecords((prev) => [...res.records, ...prev]);
      }
      return;
    } catch (err) {
      if (!err.isNetworkError) return;
    }

    setRecords((prev) => {
      const existingForDate = new Set(
        prev.filter((r) => r.date === selectedDate).map((r) => r.employeeId),
      );
      let nextId = prev.reduce((max, rec) => Math.max(max, rec.id), 0) + 1;
      const additions = employees
        .filter((emp) => !existingForDate.has(emp.id))
        .map((emp) => ({
          id: nextId++,
          employeeId: emp.id,
          date: selectedDate,
          checkIn: "09:00",
          checkOut: "18:00",
          status: "Present",
          notes: "Daily roster initialized",
        }));
      return [...additions, ...prev];
    });
  };

  const handleDeleteRecord = async (recordId) => {
    try {
      await attendanceApi.remove(recordId);
    } catch (err) {
      if (!err.isNetworkError) return;
    }
    setRecords((prev) => prev.filter((rec) => rec.id !== recordId));
  };

  const handleExportCsv = () => {
    const headers = [
      "Employee",
      "Department",
      "Position",
      "Date",
      "Check In",
      "Check Out",
      "Work Hours",
      "Status",
      "Notes",
    ];
    const rows = filteredRecords.map((rec) => [
      rec.employee.name,
      rec.employee.department,
      rec.employee.position,
      rec.date,
      rec.checkIn || "-",
      rec.checkOut || "-",
      rec.workHours,
      rec.status,
      rec.notes || "",
    ]);
    const label = showAllDates ? "all-dates" : selectedDate;
    downloadCsv(`attendance-${label}.csv`, headers, rows);
  };

  return (
    <div className="attendance-page">
      <StatCards stats={stats} />

      <section className="attendance-section">
        <div className="section-header">
          <div>
            <h2>Attendance Records</h2>
            <p className="att-subtitle">
              Track daily check-ins, work hours, and employee leave status.
            </p>
          </div>
          <div className="att-header-actions">
            <button
              type="button"
              className="att-btn-secondary"
              onClick={handleExportCsv}
              disabled={filteredRecords.length === 0}
            >
              ⬇ Export CSV
            </button>
            <button
              type="button"
              className="btn-add-employee"
              onClick={() => (showForm ? setShowForm(false) : openCreateForm())}
            >
              {showForm ? "✕ Close Form" : "+ Mark Attendance"}
            </button>
          </div>
        </div>

        <div className="att-filter-bar">
          <div className="att-filter-group">
            <label htmlFor="att-date-filter">Date</label>
            <div className="att-date-controls">
              <input
                id="att-date-filter"
                type="date"
                className="att-input"
                value={selectedDate}
                disabled={showAllDates}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
              <button
                type="button"
                className={`att-pill-btn ${showAllDates ? "active" : ""}`}
                onClick={() => setShowAllDates((prev) => !prev)}
              >
                {showAllDates ? "Showing All Dates" : "All Dates"}
              </button>
            </div>
          </div>

          <div className="att-filter-group">
            <label htmlFor="att-dept-filter">Department</label>
            <select
              id="att-dept-filter"
              className="att-select"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
            >
              <option value="All">All Departments</option>
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div className="att-filter-group">
            <label htmlFor="att-status-filter">Status</label>
            <select
              id="att-status-filter"
              className="att-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              {ATTENDANCE_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          <div className="att-filter-group att-search-group">
            <label htmlFor="att-search-input">Filter Records</label>
            <input
              id="att-search-input"
              type="text"
              className="att-input"
              placeholder="Name, role, or notes..."
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
            />
          </div>
        </div>

        {showForm && (
          <form className="add-employee-form att-form" onSubmit={handleFormSubmit}>
            <h3>
              {editingId !== null
                ? "Edit Attendance Record"
                : "Log Employee Attendance"}
            </h3>
            {formError && <p className="att-form-error">{formError}</p>}
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="att-employee">Employee *</label>
                <select
                  id="att-employee"
                  className="att-select"
                  value={formData.employeeId}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      employeeId: e.target.value,
                    }))
                  }
                  required
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} — {emp.department}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="att-date">Date *</label>
                <input
                  id="att-date"
                  type="date"
                  className="att-input"
                  value={formData.date}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, date: e.target.value }))
                  }
                  required
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="att-status">Status *</label>
                <select
                  id="att-status"
                  className="att-select"
                  value={formData.status}
                  onChange={(e) => handleStatusInputChange(e.target.value)}
                >
                  {ATTENDANCE_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="att-notes">Notes</label>
                <input
                  id="att-notes"
                  type="text"
                  className="att-input"
                  placeholder="Optional remarks..."
                  value={formData.notes}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, notes: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="att-checkin">Check-In Time</label>
                <input
                  id="att-checkin"
                  type="time"
                  className="att-input"
                  disabled={
                    formData.status === "Absent" ||
                    formData.status === "On Leave"
                  }
                  value={formData.checkIn}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      checkIn: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="form-group">
                <label htmlFor="att-checkout">
                  Check-Out Time (Est:{" "}
                  {calculateWorkHours(formData.checkIn, formData.checkOut)})
                </label>
                <input
                  id="att-checkout"
                  type="time"
                  className="att-input"
                  disabled={
                    formData.status === "Absent" ||
                    formData.status === "On Leave"
                  }
                  value={formData.checkOut}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      checkOut: e.target.value,
                    }))
                  }
                />
              </div>
            </div>

            <div className="form-actions">
              <button type="submit" className="btn-submit">
                {editingId !== null ? "Update Record" : "Save Attendance"}
              </button>
              <button
                type="button"
                className="btn-cancel"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                  setFormError("");
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="employees-table-wrapper att-table-wrapper">
          <table className="employees-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Department</th>
                <th>Date</th>
                <th>Check In</th>
                <th>Check Out</th>
                <th>Work Hours</th>
                <th>Status</th>
                <th>Notes</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredRecords.length > 0 ? (
                filteredRecords.map((rec) => (
                  <tr key={rec.id}>
                    <td className="employee-name">
                      <div className="name-cell">
                        <img
                          src={getEmployeeAvatar(rec.employee.id)}
                          alt={rec.employee.name}
                        />
                        <div>
                          <div className="att-emp-name">{rec.employee.name}</div>
                          <div className="att-emp-role">
                            {rec.employee.position}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>{rec.employee.department}</td>
                    <td>{rec.date}</td>
                    <td>{rec.checkIn || "—"}</td>
                    <td>{rec.checkOut || "—"}</td>
                    <td>
                      <span className="att-hours-pill">{rec.workHours}</span>
                    </td>
                    <td>
                      <span
                        className={`status-badge ${STATUS_BADGE_MAP[rec.status] || ""}`}
                      >
                        {rec.status}
                      </span>
                    </td>
                    <td className="att-notes-cell">{rec.notes || "—"}</td>
                    <td>
                      <div className="action-buttons att-row-actions">
                        <button
                          type="button"
                          className="att-quick-btn present"
                          title="Mark Present"
                          onClick={() => handleQuickStatus(rec.id, "Present")}
                        >
                          P
                        </button>
                        <button
                          type="button"
                          className="att-quick-btn late"
                          title="Mark Late"
                          onClick={() => handleQuickStatus(rec.id, "Late")}
                        >
                          L
                        </button>
                        <button
                          type="button"
                          className="att-quick-btn absent"
                          title="Mark Absent"
                          onClick={() => handleQuickStatus(rec.id, "Absent")}
                        >
                          A
                        </button>
                        <button
                          type="button"
                          className="btn-edit"
                          onClick={() => openEditForm(rec)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn-delete"
                          onClick={() => handleDeleteRecord(rec.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="9" className="att-empty-state">
                    <p>No attendance records match the selected filters.</p>
                    {!showAllDates && selectedDate && (
                      <button
                        type="button"
                        className="btn-add-employee"
                        onClick={handleInitializeDailySheet}
                      >
                        Initialize Sheet for {selectedDate}
                      </button>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default Attendance;
