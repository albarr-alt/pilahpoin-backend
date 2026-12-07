
import { Router } from "express";

import wasteCategoryController from "../../controllers/waste-category/waste-category.controller";

import {
  authenticate,
  authorizeRoles,
} from "../../middleware/auth.middleware";

const router = Router();

// Customer & Admin
router.get("/", authenticate, wasteCategoryController.getAll);
router.get("/:id", authenticate, wasteCategoryController.getById);

// Admin only
router.post(
  "/",
  authenticate,
  authorizeRoles("admin"),
  wasteCategoryController.create
);

router.patch(
  "/:id",
  authenticate,
  authorizeRoles("admin"),
  wasteCategoryController.update
);

router.delete(
  "/:id",
  authenticate,
  authorizeRoles("admin"),
  wasteCategoryController.remove
);

export default router;
