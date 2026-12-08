const express = require("express");
const authController = require("../Controllers/authController");
const { requireAuth } = require("../Middleware/authMiddleware");

const router = express.Router();

router.post("/signup", authController.signup);
router.post("/login", authController.login);
router.get("/me", requireAuth, authController.getMe);
router.post("/change-password", requireAuth, authController.changePassword);

module.exports = router;
