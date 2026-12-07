import { Router } from "express";
import wasteDepositController from "../../controllers/waste-deposit/waste-deposit.controller";
import {
  authenticate,
  authorizeRoles,
} from "../../middleware/auth.middleware";
import { uploadSingleImage } from "../../middleware/upload.middleware";

const router = Router();

// Customer & Admin (Customer only sees their own, Admin sees all)
router.get("/", authenticate, wasteDepositController.getAll);
router.get("/:id", authenticate, wasteDepositController.getById);

// Customer submits waste deposit with image upload
router.post(
  "/",
  authenticate,
  authorizeRoles("customer", "admin"),
  uploadSingleImage("image"),
  wasteDepositController.create
);

// Admin verifies weight and approves/rejects deposit
router.patch(
  "/:id/verify",
  authenticate,
  authorizeRoles("admin"),
  wasteDepositController.verify
);

export default router;
