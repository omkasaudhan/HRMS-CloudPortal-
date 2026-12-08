const db = require("../Database/db");
const {
  HttpError,
  getTodayIsoDate,
  isValidEmail,
  matchesSearch,
  parsePositiveId,
} = require("../Utils/httpHelpers");

const ALLOWED_STATUSES = new Set(["Active", "Inactive"]);

function validateEmployeePayload(body, existingEmployees, ignoreId = null) {
  const name = String(body.name || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const department = String(body.department || "").trim();
  const position = String(body.position || "").trim();
  const joinDate = String(body.joinDate || getTodayIsoDate()).trim();
  const status = String(body.status || "Active").trim();
  const salary = Number(body.salary ?? 65000);

  if (!name) throw new HttpError(400, "Full name is required.");
  if (!isValidEmail(email)) {
    throw new HttpError(400, "A valid email address is required.");
  }
  const duplicate = existingEmployees.some(
    (emp) => emp.id !== ignoreId && emp.email.toLowerCase() === email,
  );
  if (duplicate) {
    throw new HttpError(409, "An employee with this email already exists.");
  }
  if (!department) throw new HttpError(400, "Department is required.");
  if (!position) throw new HttpError(400, "Position is required.");
  if (Number.isNaN(salary) || salary < 0) {
    throw new HttpError(400, "Salary must be a non-negative number.");
  }
  if (!ALLOWED_STATUSES.has(status)) {
    throw new HttpError(400, "Status must be either Active or Inactive.");
  }

  return {
    name,
    email,
    department,
    position,
    joinDate,
    salary,
    status,
  };
}

function listEmployees(req, res) {
  const { department, status, search } = req.query;
  const { employees } = db.readData();

  const filtered = employees.filter((emp) => {
    if (department && department !== "All" && emp.department !== department) {
      return false;
    }
    if (status && status !== "All" && emp.status !== status) {
      return false;
    }
    return matchesSearch(
      [emp.name, emp.email, emp.department, emp.position, emp.status],
      search,
    );
  });

  res.json({
    success: true,
    count: filtered.length,
    employees: filtered,
  });
}

function getEmployeeById(req, res) {
  const id = parsePositiveId(req.params.id, "employee ID");
  const { employees } = db.readData();
  const employee = employees.find((emp) => emp.id === id);
  if (!employee) {
    throw new HttpError(404, `Employee ${id} not found.`);
  }
  res.json({ success: true, employee });
}

function createEmployee(req, res) {
  const created = db.updateData((state) => {
    const validated = validateEmployeePayload(req.body || {}, state.employees);
    const employee = {
      id: db.getNextId(state.employees),
      ...validated,
    };
    state.employees.unshift(employee);
    return employee;
  });

  res.status(201).json({
    success: true,
    employee: created,
  });
}

function updateEmployee(req, res) {
  const id = parsePositiveId(req.params.id, "employee ID");
  const updated = db.updateData((state) => {
    const idx = state.employees.findIndex((emp) => emp.id === id);
    if (idx === -1) {
      throw new HttpError(404, `Employee ${id} not found.`);
    }
    const merged = { ...state.employees[idx], ...(req.body || {}) };
    const validated = validateEmployeePayload(merged, state.employees, id);
    state.employees[idx] = { id, ...validated };
    return state.employees[idx];
  });

  res.json({
    success: true,
    employee: updated,
  });
}

function toggleEmployeeStatus(req, res) {
  const id = parsePositiveId(req.params.id, "employee ID");
  const updated = db.updateData((state) => {
    const employee = state.employees.find((emp) => emp.id === id);
    if (!employee) {
      throw new HttpError(404, `Employee ${id} not found.`);
    }
    const requestedStatus = req.body?.status;
    if (requestedStatus !== undefined) {
      if (!ALLOWED_STATUSES.has(requestedStatus)) {
        throw new HttpError(400, "Status must be Active or Inactive.");
      }
      employee.status = requestedStatus;
    } else {
      employee.status = employee.status === "Active" ? "Inactive" : "Active";
    }
    return employee;
  });

  res.json({
    success: true,
    employee: updated,
  });
}

function deleteEmployee(req, res) {
  const id = parsePositiveId(req.params.id, "employee ID");
  const deleted = db.updateData((state) => {
    const idx = state.employees.findIndex((emp) => emp.id === id);
    if (idx === -1) {
      throw new HttpError(404, `Employee ${id} not found.`);
    }
    const [removed] = state.employees.splice(idx, 1);
    return removed;
  });

  res.json({
    success: true,
    employee: deleted,
  });
}

module.exports = {
  listEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  toggleEmployeeStatus,
  deleteEmployee,
};
