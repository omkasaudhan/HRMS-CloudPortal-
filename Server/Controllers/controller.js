const db = require("../Database/db");

const getDataApi = (_req, res) => {
  res.json("Hello from getDataApi");
};

const getHealth = (_req, res) => {
  const data = db.readData();
  res.json({
    success: true,
    status: "ok",
    timestamp: new Date().toISOString(),
    counts: {
      employees: data.employees.length,
      attendance: data.attendance.length,
      projects: data.projects.length,
      users: data.users.length,
    },
  });
};

module.exports = {
  getDataApi,
  getHealth,
};
