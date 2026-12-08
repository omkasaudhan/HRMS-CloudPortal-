import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import StatCards from "./StatCards";
import {
  DEPARTMENTS,
  INITIAL_EMPLOYEES,
  downloadCsv,
  formatCurrency,
  getEmployeeAvatar,
  getTodayIsoDate,
  matchesSearchQuery,
} from "./hrmsData";
import { employeesApi } from "../../services/hrmsApi";
import "./Employee.css";

const EMPLOYEE_STATUSES = ["Active", "Inactive"];

function createEmptyEmployeeForm() {
  return {
    name: "",
    email: "",
    department: "",
    position: "",
    joinDate: getTodayIsoDate(),
    salary: "65000",
    status: "Active",
  };
}

function validateEmployeeInput(data, employees, ignoreId = null) {
  const name = (data.name || "").trim();
  const email = (data.email || "").trim();
  const position = (data.position || "").trim();

  if (!name) return "Full name is required.";
  if (!email || !email.includes("@")) return "A valid email address is required.";
  const duplicateEmail = employees.some(
    (emp) =>
      emp.id !== ignoreId &&
      emp.email.trim().toLowerCase() === email.toLowerCase(),
  );
  if (duplicateEmail) return "An employee with this email already exists.";
  if (!data.department) return "Please select a department.";
  if (!position) return "Position is required.";
  if (!data.joinDate) return "Join date is required.";
  if (Number(data.salary) < 0) return "Salary cannot be negative.";
  return "";
}

/**
 * Reusable Employee form fields used by both the Add form and Edit modal.
 */
function EmployeeFormFields({ prefix, values, onChange }) {
  return (
    <>
      <div className="form-row">
        <div className="form-group">
          <label htmlFor={`${prefix}-name`}>Full Name *</label>
          <input
            type="text"
            id={`${prefix}-name`}
            name="name"
            value={values.name}
            onChange={(e) => onChange("name", e.target.value)}
            placeholder="Enter full name"
            required
          />
        </div>
        <div className="form-group">
          <label htmlFor={`${prefix}-email`}>Email *</label>
          <input
            type="email"
            id={`${prefix}-email`}
            name="email"
            value={values.email}
            onChange={(e) => onChange("email", e.target.value)}
            placeholder="name@example.com"
            required
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor={`${prefix}-department`}>Department *</label>
          <select
            id={`${prefix}-department`}
            name="department"
            value={values.department}
            onChange={(e) => onChange("department", e.target.value)}
            required
          >
            <option value="">Select Department</option>
            {DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label htmlFor={`${prefix}-position`}>Position *</label>
          <input
            type="text"
            id={`${prefix}-position`}
            name="position"
            value={values.position}
            onChange={(e) => onChange("position", e.target.value)}
            placeholder="Enter job title"
            required
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor={`${prefix}-joinDate`}>Join Date *</label>
          <input
            type="date"
            id={`${prefix}-joinDate`}
            name="joinDate"
            value={values.joinDate}
            onChange={(e) => onChange("joinDate", e.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <label htmlFor={`${prefix}-salary`}>Annual Salary (USD)</label>
          <input
            type="number"
            id={`${prefix}-salary`}
            name="salary"
            min="0"
            step="1000"
            value={values.salary}
            onChange={(e) => onChange("salary", e.target.value)}
            placeholder="65000"
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor={`${prefix}-status`}>Employment Status</label>
          <select
            id={`${prefix}-status`}
            name="status"
            value={values.status}
            onChange={(e) => onChange("status", e.target.value)}
          >
            {EMPLOYEE_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>
      </div>
    </>
  );
}

/**
 * Employee Directory tab with add/edit/delete workflows, department & status
 * filters, quick status toggling, and CSV export.
 */
function Employee() {
  const outletContext = useOutletContext() || {};
  const [fallbackEmployees, setFallbackEmployees] = useState(INITIAL_EMPLOYEES);
  const employees = outletContext.employees || fallbackEmployees;
  const setEmployees = outletContext.setEmployees || setFallbackEmployees;
  const globalSearch = outletContext.searchQuery || "";

  const [showAddEmployee, setShowAddEmployee] = useState(false);
  const [addForm, setAddForm] = useState(() => createEmptyEmployeeForm());
  const [addError, setAddError] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(() => createEmptyEmployeeForm());
  const [editError, setEditError] = useState("");

  const [departmentFilter, setDepartmentFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [localSearch, setLocalSearch] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (editingId === null) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setEditingId(null);
        setEditError("");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editingId]);

  const filteredEmployees = useMemo(() => {
    const activeSearch = localSearch || globalSearch;
    return employees.filter((emp) => {
      if (
        departmentFilter !== "All" &&
        emp.department !== departmentFilter
      ) {
        return false;
      }
      if (statusFilter !== "All" && emp.status !== statusFilter) {
        return false;
      }
      return matchesSearchQuery(
        [emp.name, emp.email, emp.department, emp.position, emp.status],
        activeSearch,
      );
    });
  }, [employees, departmentFilter, statusFilter, localSearch, globalSearch]);

  const stats = useMemo(() => {
    const total = employees.length;
    const activeCount = employees.filter((e) => e.status === "Active").length;
    const inactiveCount = total - activeCount;
    const avgSalary =
      total > 0
        ? Math.round(
            employees.reduce((sum, e) => sum + (Number(e.salary) || 0), 0) /
              total,
          )
        : 0;

    return [
      {
        label: "Total Employees",
        value: total,
        icon: "👥",
        color: "#667eea",
        subtitle: `${filteredEmployees.length} shown`,
      },
      {
        label: "Active Staff",
        value: activeCount,
        icon: "✓",
        color: "#10b981",
        subtitle: "Currently active",
      },
      {
        label: "Inactive Staff",
        value: inactiveCount,
        icon: "⏸",
        color: "#ef4444",
        subtitle: "Offboarded / paused",
      },
      {
        label: "Average Salary",
        value: formatCurrency(avgSalary),
        icon: "💵",
        color: "#8b5cf6",
        subtitle: "Annualized average",
      },
    ];
  }, [employees, filteredEmployees.length]);

  const handleAddFieldChange = (field, value) => {
    setAddForm((prev) => ({ ...prev, [field]: value }));
    if (addError) setAddError("");
  };

  const handleEditFieldChange = (field, value) => {
    setEditForm((prev) => ({ ...prev, [field]: value }));
    if (editError) setEditError("");
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    const errorMsg = validateEmployeeInput(addForm, employees);
    if (errorMsg) {
      setAddError(errorMsg);
      return;
    }

    const payload = {
      name: addForm.name.trim(),
      email: addForm.email.trim(),
      department: addForm.department,
      position: addForm.position.trim(),
      joinDate: addForm.joinDate,
      salary: Math.max(0, Number(addForm.salary) || 0),
      status: addForm.status || "Active",
    };

    try {
      const res = await employeesApi.create(payload);
      setEmployees((prev) => [res.employee, ...prev]);
    } catch (err) {
      if (!err.isNetworkError) {
        setAddError(err.message);
        return;
      }
      const nextId =
        employees.reduce((max, emp) => Math.max(max, Number(emp.id) || 0), 0) +
        1;
      setEmployees((prev) => [{ id: nextId, ...payload }, ...prev]);
    }

    setAddForm(createEmptyEmployeeForm());
    setAddError("");
    setShowAddEmployee(false);
    setNotice(`Added ${payload.name} to the directory.`);
  };

  const openEditModal = (employee) => {
    setEditingId(employee.id);
    setEditError("");
    setEditForm({
      name: employee.name || "",
      email: employee.email || "",
      department: employee.department || "",
      position: employee.position || "",
      joinDate: employee.joinDate || getTodayIsoDate(),
      salary: String(employee.salary ?? 65000),
      status: employee.status || "Active",
    });
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    const errorMsg = validateEmployeeInput(editForm, employees, editingId);
    if (errorMsg) {
      setEditError(errorMsg);
      return;
    }

    const payload = {
      name: editForm.name.trim(),
      email: editForm.email.trim(),
      department: editForm.department,
      position: editForm.position.trim(),
      joinDate: editForm.joinDate,
      salary: Math.max(0, Number(editForm.salary) || 0),
      status: editForm.status || "Active",
    };

    try {
      const res = await employeesApi.update(editingId, payload);
      setEmployees((prev) =>
        prev.map((emp) => (emp.id === editingId ? res.employee : emp)),
      );
    } catch (err) {
      if (!err.isNetworkError) {
        setEditError(err.message);
        return;
      }
      setEmployees((prev) =>
        prev.map((emp) =>
          emp.id === editingId ? { ...emp, ...payload } : emp,
        ),
      );
    }

    setEditingId(null);
    setEditError("");
    setNotice(`Updated ${payload.name}'s profile.`);
  };

  const handleToggleStatus = async (employeeId) => {
    const target = employees.find((e) => e.id === employeeId);
    const nextStatus = target?.status === "Active" ? "Inactive" : "Active";

    try {
      const res = await employeesApi.toggleStatus(employeeId, nextStatus);
      setEmployees((prev) =>
        prev.map((emp) => (emp.id === employeeId ? res.employee : emp)),
      );
    } catch (err) {
      if (!err.isNetworkError) return;
      setEmployees((prev) =>
        prev.map((emp) =>
          emp.id === employeeId ? { ...emp, status: nextStatus } : emp,
        ),
      );
    }
  };

  const handleDeleteEmployee = async (employee) => {
    try {
      await employeesApi.remove(employee.id);
    } catch (err) {
      if (!err.isNetworkError) {
        setNotice(err.message);
        return;
      }
    }
    setEmployees((prev) => prev.filter((emp) => emp.id !== employee.id));
    setNotice(`Removed ${employee.name} from the directory.`);
  };

  const handleExportCsv = () => {
    downloadCsv(
      "employees-directory.csv",
      [
        "ID",
        "Name",
        "Email",
        "Department",
        "Position",
        "Join Date",
        "Annual Salary",
        "Status",
      ],
      filteredEmployees.map((emp) => [
        emp.id,
        emp.name,
        emp.email,
        emp.department,
        emp.position,
        emp.joinDate,
        emp.salary || 0,
        emp.status,
      ]),
    );
  };

  return (
    <div className="employees-page">
      <StatCards stats={stats} />

      <section className="employees-section emp-directory-section">
        <div className="section-header">
          <div>
            <h2>Employee Directory</h2>
            <p className="emp-subtitle">
              Add team members, update roles or salaries, and manage employment status.
            </p>
          </div>
          <div className="emp-header-actions">
            <button
              type="button"
              className="emp-btn-secondary"
              onClick={handleExportCsv}
              disabled={filteredEmployees.length === 0}
            >
              ⬇ Export CSV
            </button>
            <button
              type="button"
              className="btn-add-employee"
              onClick={() => {
                setAddError("");
                setShowAddEmployee((prev) => !prev);
              }}
            >
              {showAddEmployee ? "✕ Close Form" : "+ Add Employee"}
            </button>
          </div>
        </div>

        {notice && (
          <div className="emp-notice-banner" role="status">
            <span>{notice}</span>
            <button
              type="button"
              className="emp-notice-close"
              onClick={() => setNotice("")}
              aria-label="Dismiss notification"
            >
              ✕
            </button>
          </div>
        )}

        <div className="emp-filter-bar">
          <div className="emp-filter-group">
            <label htmlFor="emp-dept-filter">Department</label>
            <select
              id="emp-dept-filter"
              className="emp-select"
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

          <div className="emp-filter-group">
            <label htmlFor="emp-status-filter">Status</label>
            <select
              id="emp-status-filter"
              className="emp-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              {EMPLOYEE_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          <div className="emp-filter-group">
            <label htmlFor="emp-search-input">Search Staff</label>
            <input
              id="emp-search-input"
              type="text"
              className="emp-input"
              placeholder="Name, email, or role..."
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
            />
          </div>
        </div>

        {showAddEmployee && (
          <form className="add-employee-form" onSubmit={handleAddSubmit}>
            <h3>Add New Employee</h3>
            {addError && <p className="emp-form-error">{addError}</p>}

            <EmployeeFormFields
              prefix="add-emp"
              values={addForm}
              onChange={handleAddFieldChange}
            />

            <div className="form-actions">
              <button type="submit" className="btn-submit">
                Add Employee
              </button>
              <button
                type="button"
                className="btn-cancel"
                onClick={() => {
                  setShowAddEmployee(false);
                  setAddError("");
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="employees-table-wrapper">
          <table className="employees-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Department</th>
                <th>Position</th>
                <th>Join Date</th>
                <th>Salary</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredEmployees.length > 0 ? (
                filteredEmployees.map((employee) => (
                  <tr key={employee.id}>
                    <td className="employee-name">
                      <div className="name-cell">
                        <img
                          src={getEmployeeAvatar(employee.id)}
                          alt={employee.name}
                        />
                        <div>
                          <div>{employee.name}</div>
                          <div className="emp-email-sub">{employee.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>{employee.department}</td>
                    <td>{employee.position}</td>
                    <td>{employee.joinDate}</td>
                    <td>{formatCurrency(employee.salary)}</td>
                    <td>
                      <button
                        type="button"
                        className={`emp-status-toggle status-badge status-${(employee.status || "Active").toLowerCase()}`}
                        onClick={() => handleToggleStatus(employee.id)}
                        title="Click to toggle Active / Inactive"
                      >
                        {employee.status}
                      </button>
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button
                          type="button"
                          className="btn-edit"
                          onClick={() => openEditModal(employee)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn-delete"
                          onClick={() => handleDeleteEmployee(employee)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="emp-empty-cell">
                    No employees match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {editingId !== null && (
        <div
          className="emp-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="emp-edit-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setEditingId(null);
              setEditError("");
            }
          }}
        >
          <div className="emp-modal-card">
            <div className="emp-modal-header">
              <h3 id="emp-edit-modal-title">Edit Employee Profile</h3>
              <button
                type="button"
                className="emp-modal-close"
                onClick={() => {
                  setEditingId(null);
                  setEditError("");
                }}
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleEditSubmit}>
              {editError && <p className="emp-form-error">{editError}</p>}

              <EmployeeFormFields
                prefix="edit-emp"
                values={editForm}
                onChange={handleEditFieldChange}
              />

              <div className="form-actions emp-modal-actions">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => {
                    setEditingId(null);
                    setEditError("");
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-submit">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Employee;
