import { Router } from "express";
import productController from "../../controllers/product/product.controller";
import {
  authenticate,
  authorizeRoles,
} from "../../middleware/auth.middleware";
import { uploadSingleImage } from "../../middleware/upload.middleware";

const router = Router();

// Customer & Admin
router.get("/", authenticate, productController.getAll);
router.get("/:id", authenticate, productController.getById);

// Admin only
router.post(
  "/",
  authenticate,
  authorizeRoles("admin"),
  uploadSingleImage("image"),
  productController.create
);

router.patch(
  "/:id",
  authenticate,
  authorizeRoles("admin"),
  uploadSingleImage("image"),
  productController.update
);

router.delete(
  "/:id",
  authenticate,
  authorizeRoles("admin"),
  productController.remove
);

export default router;
