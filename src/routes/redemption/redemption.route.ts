import { Router } from "express";
import redemptionController from "../../controllers/redemption/redemption.controller";
import {
  authenticate,
  authorizeRoles,
} from "../../middleware/auth.middleware";

const router = Router();

// Customer & Admin
router.get("/", authenticate, redemptionController.getAll);
router.get("/:id", authenticate, redemptionController.getById);

// Customer redeems points for product
router.post(
  "/",
  authenticate,
  authorizeRoles("customer", "admin"),
  redemptionController.create
);

// Admin updates redemption status (approved / completed / rejected)
router.patch(
  "/:id/status",
  authenticate,
  authorizeRoles("admin"),
  redemptionController.updateStatus
);

export default router;
