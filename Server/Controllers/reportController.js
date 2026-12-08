const db = require("../Database/db");
const { matchesSearch } = require("../Utils/httpHelpers");

const TIMEFRAME_MULTIPLIER = {
  month: 1,
  quarter: 3,
  ytd: 6,
};

function getReportsSummary(req, res) {
  const { timeframe = "month", department = "All", search = "" } = req.query;
  const multiplier = TIMEFRAME_MULTIPLIER[timeframe] || 1;
  const state = db.readData();

  const scopedEmployees = state.employees.filter((emp) => {
    if (department !== "All" && emp.department !== department) return false;
    return matchesSearch(
      [emp.name, emp.email, emp.department, emp.position],
      search,
    );
  });

  const attendanceSummary = scopedEmployees.map((emp) => {
    const empLogs = state.attendance.filter((a) => a.employeeId === emp.id);
    const presentLogs = empLogs.filter((a) => a.status === "Present").length;
    const lateLogs = empLogs.filter(
      (a) => a.status === "Late" || a.status === "Half Day",
    ).length;
    const absentLogs = empLogs.filter(
      (a) => a.status === "Absent" || a.status === "On Leave",
    ).length;

    const present = (presentLogs > 0 ? 19 + presentLogs : 20) * multiplier;
    const late = lateLogs * multiplier;
    const absent = absentLogs * multiplier;
    const total = present + late + absent;
    const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 0;

    return {
      employeeId: emp.id,
      name: emp.name,
      department: emp.department,
      present,
      late,
      absent,
      rate,
    };
  });

  const totalCompanyPayroll = state.employees.reduce(
    (sum, emp) => sum + (Number(emp.salary) || 0),
    0,
  );

  const departmentPayroll = db.DEPARTMENTS.filter(
    (dept) => department === "All" || dept === department,
  )
    .map((dept) => {
      const staff = state.employees.filter((e) => e.department === dept);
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
        avgSalary: Math.round(avgSalary),
        totalAnnual,
        monthlyBurn: Math.round(monthlyBurn),
        share,
      };
    })
    .filter((row) => matchesSearch([row.department], search));

  const employeeMap = new Map(state.employees.map((e) => [e.id, e]));
  const projectDelivery = state.projects
    .filter((proj) => {
      if (department !== "All" && proj.department !== department) return false;
      const leadName = employeeMap.get(proj.leadId)?.name || "";
      return matchesSearch(
        [proj.name, proj.department, leadName, proj.status],
        search,
      );
    })
    .map((proj) => ({
      id: proj.id,
      name: proj.name,
      department: proj.department,
      lead: employeeMap.get(proj.leadId)?.name || "Unassigned",
      teamSize: proj.teamIds.length,
      budget: proj.budget,
      completion: proj.progress,
      status: proj.status,
    }));

  const avgAttendanceRate =
    attendanceSummary.length > 0
      ? Math.round(
          attendanceSummary.reduce((sum, item) => sum + item.rate, 0) /
            attendanceSummary.length,
        )
      : 0;

  const scopedPayroll = scopedEmployees.reduce(
    (sum, emp) => sum + (Number(emp.salary) || 0),
    0,
  );

  const avgProjectCompletion =
    projectDelivery.length > 0
      ? Math.round(
          projectDelivery.reduce((sum, proj) => sum + proj.completion, 0) /
            projectDelivery.length,
        )
      : 0;

  res.json({
    success: true,
    timeframe,
    kpis: {
      avgAttendanceRate,
      annualPayroll: scopedPayroll,
      monthlyPayrollEstimate: Math.round(scopedPayroll / 12),
      avgProjectCompletion,
      activeHeadcount: scopedEmployees.filter((e) => e.status === "Active")
        .length,
    },
    attendanceSummary,
    departmentPayroll,
    projectDelivery,
  });
}

module.exports = {
  getReportsSummary,
};
