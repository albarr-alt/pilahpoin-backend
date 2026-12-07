import dotenv from "dotenv";
dotenv.config();

import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import authRouter from "./routes/auth/auth.route";
import wasteCategoryRoute from "./routes/waste-category/waste-category.route";
import wasteDepositRoute from "./routes/waste-deposit/waste-deposit.route";
import productRoute from "./routes/product/product.route";
import pointRoute from "./routes/point/point.route";
import redemptionRoute from "./routes/redemption/redemption.route";

const app = express();
const PORT = Number(process.env.PORT ?? 3000);

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", (_req: Request, res: Response) => {
  res.json({
    success: true,
    message: "Waste Bank API is running",
  });
});

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/waste-categories", wasteCategoryRoute);
app.use("/api/v1/waste-deposits", wasteDepositRoute);
app.use("/api/v1/products", productRoute);
app.use("/api/v1/points", pointRoute);
app.use("/api/v1/redemptions", redemptionRoute);

// 404 Handler
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// Global Error Handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error("Unhandled error:", err);
  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
