import { Request, Response } from "express";
import { and, desc, eq, sql } from "drizzle-orm";

import { db } from "../../config/db";
import {
  DEPOSIT_STATUSES,
  pointTransactionsTable,
  usersTable,
  wasteCategoriesTable,
  wasteDepositsTable,
} from "../../config/schema";
import {
  deleteFromCloudinary,
  uploadToCloudinary,
} from "../../services/cloudinary.service";
import {
  createWasteDepositSchema,
  verifyWasteDepositSchema,
} from "../../validations/waste-deposit.validation";
import {
  handleControllerError,
  HttpError,
  parsePositiveInt,
} from "../../utils/http";

type DepositStatus = (typeof DEPOSIT_STATUSES)[number];

const depositSelectFields = {
  id: wasteDepositsTable.id,
  userId: wasteDepositsTable.userId,
  categoryId: wasteDepositsTable.categoryId,
  imageUrl: wasteDepositsTable.imageUrl,
  imagePublicId: wasteDepositsTable.imagePublicId,
  estimatedWeightKg: wasteDepositsTable.estimatedWeightKg,
  actualWeightKg: wasteDepositsTable.actualWeightKg,
  pointsAwarded: wasteDepositsTable.pointsAwarded,
  status: wasteDepositsTable.status,
  customerNotes: wasteDepositsTable.customerNotes,
  adminNotes: wasteDepositsTable.adminNotes,
  verifiedBy: wasteDepositsTable.verifiedBy,
  verifiedAt: wasteDepositsTable.verifiedAt,
  createdAt: wasteDepositsTable.createdAt,
  updatedAt: wasteDepositsTable.updatedAt,
  categoryName: wasteCategoriesTable.name,
  categoryPointsPerKg: wasteCategoriesTable.pointsPerKg,
  customerUsername: usersTable.username,
  customerEmail: usersTable.email,
};

// CREATE DEPOSIT (Customer)
const create = async (req: Request, res: Response) => {
  let uploadedPublicId: string | null = null;

  try {
    if (!req.user) {
      throw new HttpError(401, "Unauthorized");
    }

    if (!req.file) {
      throw new HttpError(400, "Waste photo (image) is required");
    }

    const validatedData = createWasteDepositSchema.parse(req.body);

    const [category] = await db
      .select()
      .from(wasteCategoriesTable)
      .where(eq(wasteCategoriesTable.id, validatedData.categoryId));

    if (!category || !category.isActive) {
      throw new HttpError(404, "Active waste category not found");
    }

    const uploaded = await uploadToCloudinary(
      req.file.buffer,
      "waste-bank/deposits"
    );
    uploadedPublicId = uploaded.publicId;

    const [deposit] = await db
      .insert(wasteDepositsTable)
      .values({
        userId: req.user.id,
        categoryId: validatedData.categoryId,
        imageUrl: uploaded.url,
        imagePublicId: uploaded.publicId,
        estimatedWeightKg:
          validatedData.estimatedWeightKg !== undefined
            ? validatedData.estimatedWeightKg.toFixed(2)
            : null,
        customerNotes: validatedData.customerNotes,
        status: "pending",
      })
      .returning();

    return res.status(201).json({
      success: true,
      message: "Waste deposit submitted successfully",
      data: deposit,
    });
  } catch (error) {
    if (uploadedPublicId) {
      await deleteFromCloudinary(uploadedPublicId).catch((cleanupErr) =>
        console.error("Failed to cleanup Cloudinary image:", cleanupErr)
      );
    }

    return handleControllerError(res, error, "Create waste deposit error");
  }
};

// GET ALL DEPOSITS (Customer sees own, Admin sees all)
const getAll = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      throw new HttpError(401, "Unauthorized");
    }

    const conditions = [];

    if (req.user.role !== "admin") {
      conditions.push(eq(wasteDepositsTable.userId, req.user.id));
    } else if (req.query.userId !== undefined) {
      const targetUserId = parsePositiveInt(req.query.userId as string);
      if (!targetUserId) {
        throw new HttpError(400, "Invalid userId filter");
      }
      conditions.push(eq(wasteDepositsTable.userId, targetUserId));
    }

    if (req.query.status !== undefined) {
      const status = String(req.query.status) as DepositStatus;
      if (!DEPOSIT_STATUSES.includes(status)) {
        throw new HttpError(400, "Invalid status filter");
      }
      conditions.push(eq(wasteDepositsTable.status, status));
    }

    const baseQuery = db
      .select(depositSelectFields)
      .from(wasteDepositsTable)
      .leftJoin(
        wasteCategoriesTable,
        eq(wasteDepositsTable.categoryId, wasteCategoriesTable.id)
      )
      .leftJoin(usersTable, eq(wasteDepositsTable.userId, usersTable.id));

    const deposits =
      conditions.length > 0
        ? await baseQuery
            .where(and(...conditions))
            .orderBy(desc(wasteDepositsTable.createdAt))
        : await baseQuery.orderBy(desc(wasteDepositsTable.createdAt));

    return res.status(200).json({
      success: true,
      message: "Waste deposits retrieved successfully",
      data: deposits,
    });
  } catch (error) {
    return handleControllerError(res, error, "Get waste deposits error");
  }
};

// GET DEPOSIT BY ID
const getById = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      throw new HttpError(401, "Unauthorized");
    }

    const id = parsePositiveInt(req.params.id);
    if (!id) {
      throw new HttpError(400, "Invalid deposit ID");
    }

    const [deposit] = await db
      .select(depositSelectFields)
      .from(wasteDepositsTable)
      .leftJoin(
        wasteCategoriesTable,
        eq(wasteDepositsTable.categoryId, wasteCategoriesTable.id)
      )
      .leftJoin(usersTable, eq(wasteDepositsTable.userId, usersTable.id))
      .where(eq(wasteDepositsTable.id, id));

    if (!deposit) {
      throw new HttpError(404, "Waste deposit not found");
    }

    if (req.user.role !== "admin" && deposit.userId !== req.user.id) {
      throw new HttpError(403, "You don't have permission");
    }

    return res.status(200).json({
      success: true,
      message: "Waste deposit retrieved successfully",
      data: deposit,
    });
  } catch (error) {
    return handleControllerError(res, error, "Get waste deposit error");
  }
};

// VERIFY DEPOSIT (Admin only: determine actual weight & award points, or reject)
const verify = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      throw new HttpError(401, "Unauthorized");
    }

    const id = parsePositiveInt(req.params.id);
    if (!id) {
      throw new HttpError(400, "Invalid deposit ID");
    }

    const validatedData = verifyWasteDepositSchema.parse(req.body);
    const adminId = req.user.id;

    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(wasteDepositsTable)
        .where(eq(wasteDepositsTable.id, id));

      if (!existing) {
        throw new HttpError(404, "Waste deposit not found");
      }

      if (existing.status !== "pending") {
        throw new HttpError(400, "Waste deposit has already been verified");
      }

      if (validatedData.status === "rejected") {
        const [rejected] = await tx
          .update(wasteDepositsTable)
          .set({
            status: "rejected",
            pointsAwarded: 0,
            adminNotes: validatedData.adminNotes,
            verifiedBy: adminId,
            verifiedAt: new Date(),
          })
          .where(
            and(
              eq(wasteDepositsTable.id, id),
              eq(wasteDepositsTable.status, "pending")
            )
          )
          .returning();

        if (!rejected) {
          throw new HttpError(409, "Waste deposit was modified concurrently");
        }

        return { deposit: rejected, newPointsBalance: null };
      }

      const [category] = await tx
        .select()
        .from(wasteCategoriesTable)
        .where(eq(wasteCategoriesTable.id, existing.categoryId));

      if (!category) {
        throw new HttpError(404, "Waste category not found");
      }

      const actualWeightKg = validatedData.actualWeightKg!;
      const pointsAwarded = Math.round(actualWeightKg * category.pointsPerKg);

      const [approved] = await tx
        .update(wasteDepositsTable)
        .set({
          status: "approved",
          actualWeightKg: actualWeightKg.toFixed(2),
          pointsAwarded,
          adminNotes: validatedData.adminNotes,
          verifiedBy: adminId,
          verifiedAt: new Date(),
        })
        .where(
          and(
            eq(wasteDepositsTable.id, id),
            eq(wasteDepositsTable.status, "pending")
          )
        )
        .returning();

      if (!approved) {
        throw new HttpError(409, "Waste deposit was modified concurrently");
      }

      const [updatedUser] = await tx
        .update(usersTable)
        .set({
          pointsBalance: sql`${usersTable.pointsBalance} + ${pointsAwarded}`,
        })
        .where(eq(usersTable.id, existing.userId))
        .returning({ pointsBalance: usersTable.pointsBalance });

      if (!updatedUser) {
        throw new HttpError(404, "Deposit owner not found");
      }

      await tx.insert(pointTransactionsTable).values({
        userId: existing.userId,
        type: "earn",
        amount: pointsAwarded,
        balanceAfter: updatedUser.pointsBalance,
        description: `Setoran ${category.name} (${actualWeightKg.toFixed(2)} kg)`,
        depositId: approved.id,
      });

      return {
        deposit: approved,
        newPointsBalance: updatedUser.pointsBalance,
      };
    });

    return res.status(200).json({
      success: true,
      message:
        validatedData.status === "approved"
          ? "Waste deposit approved and points awarded"
          : "Waste deposit rejected",
      data: result,
    });
  } catch (error) {
    return handleControllerError(res, error, "Verify waste deposit error");
  }
};

export default {
  create,
  getAll,
  getById,
  verify,
};
