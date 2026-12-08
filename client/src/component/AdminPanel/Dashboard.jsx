import { useMemo } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import StatCards from "./StatCards";
import {
  DEPARTMENTS,
  INITIAL_EMPLOYEES,
  formatCurrency,
  getEmployeeAvatar,
  matchesSearchQuery,
} from "./hrmsData";
import "./Dashboard.css";

const QUICK_LINKS = [
  {
    path: "/admin/panel/employee",
    icon: "👥",
    title: "Manage Employees",
    desc: "Add, edit, or update staff roles",
  },
  {
    path: "/admin/panel/attendance",
    icon: "📅",
    title: "Mark Attendance",
    desc: "Review today's check-ins & leaves",
  },
  {
    path: "/admin/panel/projects",
    icon: "💼",
    title: "Projects Board",
    desc: "Monitor progress & budgets",
  },
  {
    path: "/admin/panel/reports",
    icon: "📈",
    title: "Analytics & Reports",
    desc: "Export attendance & payroll CSV",
  },
];

const OPERATIONAL_HIGHLIGHTS = [
  {
    label: "Daily Check-In Coverage",
    value: "83%",
    detail: "5 of 6 staff checked in or on approved half day",
    path: "/admin/panel/attendance",
    action: "Open Attendance",
    tone: "good",
  },
  {
    label: "Active Projects",
    value: "5",
    detail: "2 active, 1 completed, 1 planning, 1 on hold",
    path: "/admin/panel/projects",
    action: "View Projects",
    tone: "info",
  },
  {
    label: "HR Policies & Alerts",
    value: "Active",
    detail: "09:00–18:00 shift · 15 min grace · 2FA enforced",
    path: "/admin/panel/settings",
    action: "Configure",
    tone: "neutral",
  },
];

/**
 * Admin Dashboard overview displaying live workforce KPIs, quick actions,
 * departmental headcount distribution, and recent hires.
 */
function Dashboard() {
  const navigate = useNavigate();
  const outletContext = useOutletContext() || {};
  const employees = outletContext.employees || INITIAL_EMPLOYEES;
  const searchQuery = outletContext.searchQuery || "";

  const stats = useMemo(() => {
    const total = employees.length;
    const activeCount = employees.filter((e) => e.status === "Active").length;
    const inactiveCount = total - activeCount;
    const activeRate = total > 0 ? Math.round((activeCount / total) * 100) : 0;
    const deptCount = new Set(employees.map((e) => e.department)).size;
    const totalPayroll = employees.reduce(
      (sum, e) => sum + (Number(e.salary) || 0),
      0,
    );

    return [
      {
        label: "Total Employees",
        value: total,
        icon: "👥",
        color: "#667eea",
        subtitle: `${activeCount} active · ${inactiveCount} inactive`,
      },
      {
        label: "Active Workforce",
        value: activeCount,
        icon: "✓",
        color: "#10b981",
        subtitle: `${activeRate}% active availability`,
      },
      {
        label: "Departments",
        value: deptCount,
        icon: "🏢",
        color: "#f59e0b",
        subtitle: "Operational units",
      },
      {
        label: "Annual Payroll",
        value: formatCurrency(totalPayroll),
        icon: "💰",
        color: "#8b5cf6",
        subtitle: `${formatCurrency(totalPayroll / 12)} / month`,
      },
    ];
  }, [employees]);

  const departmentBreakdown = useMemo(() => {
    const total = employees.length || 1;
    const counts = new Map();
    DEPARTMENTS.forEach((dept) => counts.set(dept, { count: 0, payroll: 0 }));

    employees.forEach((emp) => {
      const current = counts.get(emp.department) || { count: 0, payroll: 0 };
      counts.set(emp.department, {
        count: current.count + 1,
        payroll: current.payroll + (Number(emp.salary) || 0),
      });
    });

    return Array.from(counts.entries())
      .map(([department, info]) => ({
        department,
        count: info.count,
        payroll: info.payroll,
        percent: Math.round((info.count / total) * 100),
      }))
      .sort((a, b) => b.count - a.count || a.department.localeCompare(b.department));
  }, [employees]);

  const visibleEmployees = useMemo(() => {
    return [...employees]
      .filter((emp) =>
        matchesSearchQuery(
          [emp.name, emp.email, emp.department, emp.position, emp.status],
          searchQuery,
        ),
      )
      .sort((a, b) => (b.joinDate || "").localeCompare(a.joinDate || ""))
      .slice(0, 6);
  }, [employees, searchQuery]);

  return (
    <div className="dashboard-page">
      <StatCards stats={stats} />

      <section className="dashboard-section">
        <div className="dash-quick-grid">
          {QUICK_LINKS.map((item) => (
            <button
              key={item.path}
              type="button"
              className="dash-quick-card"
              onClick={() => navigate(item.path)}
            >
              <span className="dash-quick-icon">{item.icon}</span>
              <div className="dash-quick-text">
                <strong>{item.title}</strong>
                <span>{item.desc}</span>
              </div>
              <span className="dash-quick-arrow">→</span>
            </button>
          ))}
        </div>

        <div className="dash-overview-grid">
          <div className="dash-panel">
            <div className="dash-panel-header">
              <div>
                <h3>Department Headcount</h3>
                <p>Staff distribution &amp; annual salary allocation</p>
              </div>
              <button
                type="button"
                className="dash-link-btn"
                onClick={() => navigate("/admin/panel/reports")}
              >
                Full Report →
              </button>
            </div>
            <div className="dash-dept-list">
              {departmentBreakdown.map((dept) => (
                <div key={dept.department} className="dash-dept-item">
                  <div className="dash-dept-row">
                    <span className="dash-dept-name">{dept.department}</span>
                    <span className="dash-dept-meta">
                      <strong>{dept.count}</strong> staff ·{" "}
                      {formatCurrency(dept.payroll)}
                    </span>
                  </div>
                  <div className="dash-dept-track">
                    <div
                      className="dash-dept-fill"
                      style={{ width: `${Math.max(dept.percent, dept.count > 0 ? 8 : 0)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="dash-panel">
            <div className="dash-panel-header">
              <div>
                <h3>Operations Snapshot</h3>
                <p>Live status across attendance, projects, and policies</p>
              </div>
            </div>
            <div className="dash-highlights-list">
              {OPERATIONAL_HIGHLIGHTS.map((item) => (
                <div key={item.label} className="dash-highlight-item">
                  <div className="dash-highlight-main">
                    <div className="dash-highlight-top">
                      <span className={`dash-pill ${item.tone}`}>
                        {item.value}
                      </span>
                      <strong>{item.label}</strong>
                    </div>
                    <p>{item.detail}</p>
                  </div>
                  <button
                    type="button"
                    className="dash-mini-btn"
                    onClick={() => navigate(item.path)}
                  >
                    {item.action}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="dash-panel">
          <div className="dash-panel-header">
            <div>
              <h3>Recent Workforce Directory</h3>
              <p>
                {searchQuery
                  ? `Showing matches for "${searchQuery}"`
                  : "Latest team members by join date"}
              </p>
            </div>
            <button
              type="button"
              className="btn-add-employee"
              onClick={() => navigate("/admin/panel/employee")}
            >
              Manage Employees →
            </button>
          </div>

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
                </tr>
              </thead>
              <tbody>
                {visibleEmployees.length > 0 ? (
                  visibleEmployees.map((emp) => (
                    <tr key={emp.id}>
                      <td className="employee-name">
                        <div className="name-cell">
                          <img
                            src={getEmployeeAvatar(emp.id)}
                            alt={emp.name}
                          />
                          <div>
                            <div>{emp.name}</div>
                            <div className="dash-emp-email">{emp.email}</div>
                          </div>
                        </div>
                      </td>
                      <td>{emp.department}</td>
                      <td>{emp.position}</td>
                      <td>{emp.joinDate || "—"}</td>
                      <td>{formatCurrency(emp.salary)}</td>
                      <td>
                        <span
                          className={`status-badge status-${(emp.status || "Active").toLowerCase()}`}
                        >
                          {emp.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="6" className="dash-empty-cell">
                      No employees match &ldquo;{searchQuery}&rdquo;.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Dashboard;
