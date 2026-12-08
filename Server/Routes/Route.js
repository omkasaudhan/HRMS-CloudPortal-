const express = require("express");
const { getDataApi, getHealth } = require("../Controllers/controller");
const authRoutes = require("./authRoutes");
const employeeRoutes = require("./employeeRoutes");
const attendanceRoutes = require("./attendanceRoutes");
const projectRoutes = require("./projectRoutes");
const reportRoutes = require("./reportRoutes");
const settingsRoutes = require("./settingsRoutes");

const router = express.Router();

router.get("/getdata", getDataApi);
router.get("/api/health", getHealth);

router.use("/api/auth", authRoutes);
router.use("/api/employees", employeeRoutes);
router.use("/api/attendance", attendanceRoutes);
router.use("/api/projects", projectRoutes);
router.use("/api/reports", reportRoutes);
router.use("/api/settings", settingsRoutes);

module.exports = router;
