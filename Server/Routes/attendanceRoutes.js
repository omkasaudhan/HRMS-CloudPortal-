const express = require("express");
const attendanceController = require("../Controllers/attendanceController");

const router = express.Router();

router.get("/", attendanceController.listAttendance);
router.post("/", attendanceController.markAttendance);
router.post("/initialize", attendanceController.initializeDailyAttendance);
router.put("/:id", attendanceController.updateAttendance);
router.patch("/:id/status", attendanceController.updateAttendanceStatus);
router.delete("/:id", attendanceController.deleteAttendance);

module.exports = router;
