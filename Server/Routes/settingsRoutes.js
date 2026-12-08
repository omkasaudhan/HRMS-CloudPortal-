const express = require("express");
const settingsController = require("../Controllers/settingsController");

const router = express.Router();

router.get("/", settingsController.getSettings);
router.put("/", settingsController.updateSettings);
router.post("/reset", settingsController.resetSettings);

module.exports = router;
