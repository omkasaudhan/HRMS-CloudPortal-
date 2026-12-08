const express = require("express");
const employeeController = require("../Controllers/employeeController");

const router = express.Router();

router.get("/", employeeController.listEmployees);
router.get("/:id", employeeController.getEmployeeById);
router.post("/", employeeController.createEmployee);
router.put("/:id", employeeController.updateEmployee);
router.patch("/:id/status", employeeController.toggleEmployeeStatus);
router.delete("/:id", employeeController.deleteEmployee);

module.exports = router;
