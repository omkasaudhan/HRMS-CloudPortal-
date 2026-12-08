import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import StatCards from "./StatCards";
import {
  DEPARTMENTS,
  INITIAL_EMPLOYEES,
  downloadCsv,
  formatCurrency,
  getEmployeeAvatar,
  matchesSearchQuery,
} from "./hrmsData";
import { projectsApi } from "../../services/hrmsApi";
import "./Reports.css";

const REPORT_TABS = [
  { id: "attendance", label: "Attendance Summary" },
  { id: "payroll", label: "Department & Payroll" },
  { id: "projects", label: "Project Delivery" },
];

const TIMEFRAMES = [
  { id: "month", label: "This Month", daysMultiplier: 1 },
  { id: "quarter", label: "Last Quarter", daysMultiplier: 3 },
  { id: "ytd", label: "Year to Date", daysMultiplier: 6 },
];

const MONTHLY_ATTENDANCE_TRENDS = {
  month: [
    { label: "Wk 1", present: 94, late: 4, absent: 2 },
    { label: "Wk 2", present: 91, late: 6, absent: 3 },
    { label: "Wk 3", present: 95, late: 3, absent: 2 },
    { label: "Wk 4", present: 92, late: 5, absent: 3 },
  ],
  quarter: [
    { label: "Oct", present: 90, late: 6, absent: 4 },
    { label: "Nov", present: 93, late: 4, absent: 3 },
    { label: "Dec", present: 94, late: 4, absent: 2 },
  ],
  ytd: [
    { label: "Jul", present: 89, late: 7, absent: 4 },
    { label: "Aug", present: 91, late: 5, absent: 4 },
    { label: "Sep", present: 92, late: 5, absent: 3 },
    { label: "Oct", present: 90, late: 6, absent: 4 },
    { label: "Nov", present: 93, late: 4, absent: 3 },
    { label: "Dec", present: 94, late: 4, absent: 2 },
  ],
};

const EMPLOYEE_ATTENDANCE_METRICS = [
  { employeeId: 1, present: 21, late: 1, absent: 0, avgHours: 8.6 },
  { employeeId: 2, present: 22, late: 0, absent: 0, avgHours: 8.4 },
  { employeeId: 3, present: 18, late: 3, absent: 1, avgHours: 8.1 },
  { employeeId: 4, present: 20, late: 1, absent: 1, avgHours: 8.2 },
  { employeeId: 5, present: 19, late: 1, absent: 2, avgHours: 8.3 },
  { employeeId: 6, present: 21, late: 0, absent: 1, avgHours: 8.5 },
];

const PROJECT_DELIVERY_METRICS = [
  {
    id: 1,
    name: "HRMS Cloud Portal v2",
    department: "Engineering",
    lead: "John Doe",
    teamSize: 3,
    budget: 85000,
    spent: 61200,
    completion: 72,
    status: "In Progress",
  },
  {
    id: 2,
    name: "Annual Talent Onboarding Drive",
    department: "HR",
    lead: "Jane Smith",
    teamSize: 2,
    budget: 32000,
    spent: 17600,
    completion: 55,
    status: "In Progress",
  },
  {
    id: 3,
    name: "Q4 Enterprise Sales Pipeline",
    department: "Sales",
    lead: "Mike Johnson",
    teamSize: 3,
    budget: 48000,
    spent: 45800,
    completion: 100,
    status: "Completed",
  },
  {
    id: 4,
    name: "FY27 Budget & Cost Audit",
    department: "Finance",
    lead: "David Chen",
    teamSize: 2,
    budget: 24000,
    spent: 4800,
    completion: 20,
    status: "Planning",
  },
  {
    id: 5,
    name: "Brand Refresh & Careers Site",
    department: "Marketing",
    lead: "Sarah Wilson",
    teamSize: 2,
    budget: 29500,
    spent: 12100,
    completion: 40,
    status: "On Hold",
  },
];

/**
 * Reports & Analytics tab displaying attendance trends, departmental payroll,
 * project delivery breakdowns, and CSV/print export.
 */
function Reports() {
  const outletContext = useOutletContext() || {};
  const employees = outletContext.employees || INITIAL_EMPLOYEES;
  const globalSearch = outletContext.searchQuery || "";

  const [activeTab, setActiveTab] = useState("attendance");
  const [timeframe, setTimeframe] = useState("month");
  const [departmentFilter, setDepartmentFilter] = useState("All");
  const [liveProjects, setLiveProjects] = useState(null);

  useEffect(() => {
    let cancelled = false;
    projectsApi
      .list()
      .then((res) => {
        if (!cancelled && Array.isArray(res?.projects)) {
          setLiveProjects(res.projects);
        }
      })
      .catch(() => {
        // Fallback silently to default project metrics when server is offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const multiplier =
    TIMEFRAMES.find((t) => t.id === timeframe)?.daysMultiplier || 1;

  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      if (
        departmentFilter !== "All" &&
        emp.department !== departmentFilter
      ) {
        return false;
      }
      return matchesSearchQuery(
        [emp.name, emp.email, emp.department, emp.position],
        globalSearch,
      );
    });
  }, [employees, departmentFilter, globalSearch]);

  const attendanceRows = useMemo(() => {
    return filteredEmployees.map((emp) => {
      const base = EMPLOYEE_ATTENDANCE_METRICS.find(
        (m) => m.employeeId === emp.id,
      ) || {
        present: 20,
        late: 1,
        absent: 1,
        avgHours: 8.0,
      };
      const present = base.present * multiplier;
      const late = base.late * multiplier;
      const absent = base.absent * multiplier;
      const totalDays = present + late + absent;
      const rate =
        totalDays > 0 ? Math.round(((present + late) / totalDays) * 100) : 0;

      return {
        employee: emp,
        present,
        late,
        absent,
        avgHours: base.avgHours,
        rate,
      };
    });
  }, [filteredEmployees, multiplier]);

  const departmentRows = useMemo(() => {
    const totalCompanyPayroll = employees.reduce(
      (sum, e) => sum + (Number(e.salary) || 0),
      0,
    );

    return DEPARTMENTS.filter(
      (dept) => departmentFilter === "All" || dept === departmentFilter,
    )
      .map((dept) => {
        const staff = employees.filter((e) => e.department === dept);
        const totalAnnual = staff.reduce(
          (sum, e) => sum + (Number(e.salary) || 0),
          0,
        );
        const avgSalary = staff.length > 0 ? totalAnnual / staff.length : 0;
        const monthlyBurn = totalAnnual / 12;
        const share =
          totalCompanyPayroll > 0
            ? Math.round((totalAnnual / totalCompanyPayroll) * 100)
            : 0;
        return {
          department: dept,
          headcount: staff.length,
          activeCount: staff.filter((e) => e.status === "Active").length,
          avgSalary,
          totalAnnual,
          monthlyBurn,
          share,
        };
      })
      .filter((row) =>
        matchesSearchQuery([row.department], globalSearch),
      );
  }, [employees, departmentFilter, globalSearch]);

  const projectRows = useMemo(() => {
    const employeeMap = new Map(employees.map((e) => [e.id, e]));
    const source = liveProjects
      ? liveProjects.map((proj) => ({
          id: proj.id,
          name: proj.name,
          department: proj.department,
          lead: employeeMap.get(proj.leadId)?.name || "Unassigned",
          teamSize: Array.isArray(proj.teamIds) ? proj.teamIds.length : 1,
          budget: Number(proj.budget) || 0,
          spent: Math.round(((Number(proj.budget) || 0) * (proj.progress || 0)) / 100),
          completion: proj.progress || 0,
          status: proj.status,
        }))
      : PROJECT_DELIVERY_METRICS;

    return source.filter((proj) => {
      if (
        departmentFilter !== "All" &&
        proj.department !== departmentFilter
      ) {
        return false;
      }
      return matchesSearchQuery(
        [proj.name, proj.department, proj.lead, proj.status],
        globalSearch,
      );
    });
  }, [liveProjects, employees, departmentFilter, globalSearch]);

  const stats = useMemo(() => {
    const avgRate =
      attendanceRows.length > 0
        ? Math.round(
            attendanceRows.reduce((sum, r) => sum + r.rate, 0) /
              attendanceRows.length,
          )
        : 0;
    const totalPayroll = filteredEmployees.reduce(
      (sum, e) => sum + (Number(e.salary) || 0),
      0,
    );
    const avgCompletion =
      projectRows.length > 0
        ? Math.round(
            projectRows.reduce((sum, p) => sum + p.completion, 0) /
              projectRows.length,
          )
        : 0;

    return [
      {
        label: "Avg Attendance Rate",
        value: `${avgRate}%`,
        icon: "📅",
        color: "#10b981",
        subtitle: `${attendanceRows.length} staff analyzed`,
      },
      {
        label: "Monthly Payroll Est.",
        value: formatCurrency(totalPayroll / 12),
        icon: "💵",
        color: "#667eea",
        subtitle: `${formatCurrency(totalPayroll)} annualized`,
      },
      {
        label: "Avg Project Progress",
        value: `${avgCompletion}%`,
        icon: "📊",
        color: "#f59e0b",
        subtitle: `${projectRows.length} tracked initiatives`,
      },
      {
        label: "Active Headcount",
        value: filteredEmployees.filter((e) => e.status === "Active").length,
        icon: "👥",
        color: "#8b5cf6",
        subtitle: departmentFilter === "All" ? "All departments" : departmentFilter,
      },
    ];
  }, [attendanceRows, filteredEmployees, projectRows, departmentFilter]);

  const trendSeries = MONTHLY_ATTENDANCE_TRENDS[timeframe] || [];

  const handleExportReport = () => {
    if (activeTab === "attendance") {
      downloadCsv(
        `attendance-report-${timeframe}.csv`,
        [
          "Employee",
          "Department",
          "Present Days",
          "Late Days",
          "Absent/Leave Days",
          "Avg Hours/Day",
          "Attendance Rate (%)",
        ],
        attendanceRows.map((row) => [
          row.employee.name,
          row.employee.department,
          row.present,
          row.late,
          row.absent,
          row.avgHours,
          `${row.rate}%`,
        ]),
      );
      return;
    }

    if (activeTab === "payroll") {
      downloadCsv(
        "department-payroll-report.csv",
        [
          "Department",
          "Headcount",
          "Active Staff",
          "Average Salary",
          "Annual Payroll",
          "Monthly Payroll",
          "Budget Share (%)",
        ],
        departmentRows.map((row) => [
          row.department,
          row.headcount,
          row.activeCount,
          Math.round(row.avgSalary),
          row.totalAnnual,
          Math.round(row.monthlyBurn),
          `${row.share}%`,
        ]),
      );
      return;
    }

    downloadCsv(
      "project-delivery-report.csv",
      [
        "Project",
        "Department",
        "Lead",
        "Team Size",
        "Budget",
        "Spent",
        "Completion (%)",
        "Status",
      ],
      projectRows.map((row) => [
        row.name,
        row.department,
        row.lead,
        row.teamSize,
        row.budget,
        row.spent,
        `${row.completion}%`,
        row.status,
      ]),
    );
  };

  return (
    <div className="reports-page">
      <StatCards stats={stats} />

      <section className="reports-section">
        <div className="section-header">
          <div>
            <h2>HR Analytics &amp; Reports</h2>
            <p className="rep-subtitle">
              Generate attendance summaries, payroll allocations, and delivery reports.
            </p>
          </div>
          <div className="rep-header-actions">
            <button
              type="button"
              className="rep-btn-secondary"
              onClick={() => window.print()}
            >
              🖨 Print
            </button>
            <button
              type="button"
              className="btn-add-employee"
              onClick={handleExportReport}
            >
              ⬇ Export Report CSV
            </button>
          </div>
        </div>

        <div className="rep-toolbar">
          <div className="rep-tab-pills" role="tablist" aria-label="Report categories">
            {REPORT_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`rep-tab-pill ${activeTab === tab.id ? "active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="rep-filters">
            <select
              aria-label="Timeframe"
              className="rep-select"
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value)}
            >
              {TIMEFRAMES.map((tf) => (
                <option key={tf.id} value={tf.id}>
                  {tf.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Department"
              className="rep-select"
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
        </div>

        <div className="rep-charts-grid">
          <div className="rep-chart-card">
            <div className="rep-chart-header">
              <h3>Attendance Trend</h3>
              <div className="rep-legend">
                <span className="rep-legend-item present">Present</span>
                <span className="rep-legend-item late">Late</span>
                <span className="rep-legend-item absent">Absent</span>
              </div>
            </div>
            <div className="rep-bar-chart">
              {trendSeries.map((point) => (
                <div key={point.label} className="rep-bar-group">
                  <div className="rep-bars">
                    <div
                      className="rep-bar present"
                      style={{ height: `${point.present}%` }}
                      title={`Present: ${point.present}%`}
                    >
                      <span>{point.present}%</span>
                    </div>
                    <div
                      className="rep-bar late"
                      style={{ height: `${Math.max(point.late * 3, 8)}%` }}
                      title={`Late: ${point.late}%`}
                    />
                    <div
                      className="rep-bar absent"
                      style={{ height: `${Math.max(point.absent * 3, 6)}%` }}
                      title={`Absent: ${point.absent}%`}
                    />
                  </div>
                  <span className="rep-bar-label">{point.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rep-chart-card">
            <div className="rep-chart-header">
              <h3>Department Payroll Share</h3>
              <span className="rep-chart-note">Annualized cost distribution</span>
            </div>
            <div className="rep-dept-bars">
              {departmentRows.map((dept) => (
                <div key={dept.department} className="rep-dept-row">
                  <div className="rep-dept-meta">
                    <span>
                      {dept.department} ({dept.headcount})
                    </span>
                    <strong>
                      {formatCurrency(dept.totalAnnual)} · {dept.share}%
                    </strong>
                  </div>
                  <div className="rep-dept-track">
                    <div
                      className="rep-dept-fill"
                      style={{ width: `${Math.max(dept.share, 6)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="employees-table-wrapper rep-table-wrapper">
          {activeTab === "attendance" && (
            <table className="employees-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Present Days</th>
                  <th>Late Days</th>
                  <th>Absent / Leave</th>
                  <th>Avg Hours / Day</th>
                  <th>Attendance Rate</th>
                </tr>
              </thead>
              <tbody>
                {attendanceRows.length > 0 ? (
                  attendanceRows.map((row) => (
                    <tr key={row.employee.id}>
                      <td className="employee-name">
                        <div className="name-cell">
                          <img
                            src={getEmployeeAvatar(row.employee.id)}
                            alt={row.employee.name}
                          />
                          <span>{row.employee.name}</span>
                        </div>
                      </td>
                      <td>{row.employee.department}</td>
                      <td>{row.present}</td>
                      <td>{row.late}</td>
                      <td>{row.absent}</td>
                      <td>{row.avgHours} hrs</td>
                      <td>
                        <div className="rep-rate-cell">
                          <div className="rep-rate-track">
                            <div
                              className="rep-rate-fill"
                              style={{ width: `${row.rate}%` }}
                            />
                          </div>
                          <strong>{row.rate}%</strong>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" className="rep-empty-cell">
                      No employee attendance records match the current filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}

          {activeTab === "payroll" && (
            <table className="employees-table">
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Headcount</th>
                  <th>Active Staff</th>
                  <th>Avg Salary</th>
                  <th>Monthly Payroll</th>
                  <th>Annual Payroll</th>
                  <th>Share</th>
                </tr>
              </thead>
              <tbody>
                {departmentRows.length > 0 ? (
                  departmentRows.map((row) => (
                    <tr key={row.department}>
                      <td className="employee-name">{row.department}</td>
                      <td>{row.headcount}</td>
                      <td>{row.activeCount}</td>
                      <td>{formatCurrency(row.avgSalary)}</td>
                      <td>{formatCurrency(row.monthlyBurn)}</td>
                      <td>{formatCurrency(row.totalAnnual)}</td>
                      <td>
                        <span className="rep-share-pill">{row.share}%</span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" className="rep-empty-cell">
                      No departmental payroll records match the current filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}

          {activeTab === "projects" && (
            <table className="employees-table">
              <thead>
                <tr>
                  <th>Project Name</th>
                  <th>Department</th>
                  <th>Lead</th>
                  <th>Team Size</th>
                  <th>Budget</th>
                  <th>Spent</th>
                  <th>Completion</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {projectRows.length > 0 ? (
                  projectRows.map((proj) => (
                    <tr key={proj.id}>
                      <td className="employee-name">{proj.name}</td>
                      <td>{proj.department}</td>
                      <td>{proj.lead}</td>
                      <td>{proj.teamSize}</td>
                      <td>{formatCurrency(proj.budget)}</td>
                      <td>{formatCurrency(proj.spent)}</td>
                      <td>
                        <div className="rep-rate-cell">
                          <div className="rep-rate-track">
                            <div
                              className="rep-rate-fill"
                              style={{ width: `${proj.completion}%` }}
                            />
                          </div>
                          <strong>{proj.completion}%</strong>
                        </div>
                      </td>
                      <td>
                        <span className="rep-share-pill">{proj.status}</span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="8" className="rep-empty-cell">
                      No project delivery records match the current filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}

export default Reports;
