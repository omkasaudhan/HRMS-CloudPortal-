const express = require("express");
const reportController = require("../Controllers/reportController");

const router = express.Router();

router.get("/summary", reportController.getReportsSummary);

module.exports = router;
