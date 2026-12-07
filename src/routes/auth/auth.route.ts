import { Router } from "express";
import AuthController from "../../controllers/auth/auth.controller";
import {
  authenticate,
  authorizeRoles,
} from "../../middleware/auth.middleware";


const router = Router();

router.post("/register", AuthController.register);
router.post("/login", AuthController.login);

router.get("/me", authenticate, AuthController.me);

// Khusus customer
router.get(
  "/customer-check",
  authenticate,
  authorizeRoles("customer"),
  (_req, res) => {
    res.status(200).json({
      success: true,
      message: "Customer access granted",
    });
  }
);

// Khusus admin
router.get(
  "/admin-check",
  authenticate,
  authorizeRoles("admin"),
  (_req, res) => {
    res.status(200).json({
      success: true,
      message: "Admin access granted",
    });
  }
);

export default router;