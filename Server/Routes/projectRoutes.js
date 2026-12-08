const express = require("express");
const projectController = require("../Controllers/projectController");

const router = express.Router();

router.get("/", projectController.listProjects);
router.get("/:id", projectController.getProjectById);
router.post("/", projectController.createProject);
router.put("/:id", projectController.updateProject);
router.patch("/:id/progress", projectController.adjustProjectProgress);
router.delete("/:id", projectController.deleteProject);

module.exports = router;
