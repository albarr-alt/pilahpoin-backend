import { Router } from "express";
import pointController from "../../controllers/point/point.controller";
import { authenticate } from "../../middleware/auth.middleware";

const router = Router();

router.get("/", authenticate, pointController.getPointsSummary);

export default router;
