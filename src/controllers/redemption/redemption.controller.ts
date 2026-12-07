import { Request, Response } from "express";
import { and, desc, eq, gte, sql } from "drizzle-orm";

import { db } from "../../config/db";
import {
  pointTransactionsTable,
  productsTable,
  REDEMPTION_STATUSES,
  redemptionsTable,
  usersTable,
} from "../../config/schema";
import {
  createRedemptionSchema,
  updateRedemptionStatusSchema,
} from "../../validations/redemption.validation";
import {
  handleControllerError,
  HttpError,
  parsePositiveInt,
} from "../../utils/http";

type RedemptionStatus = (typeof REDEMPTION_STATUSES)[number];

const ALLOWED_TRANSITIONS: Record<RedemptionStatus, RedemptionStatus[]> = {
  pending: ["approved", "completed", "rejected"],
  approved: ["completed", "rejected"],
  completed: [],
  rejected: [],
};

const redemptionSelectFields = {
  id: redemptionsTable.id,
  userId: redemptionsTable.userId,
  productId: redemptionsTable.productId,
  quantity: redemptionsTable.quantity,
  pointsUsed: redemptionsTable.pointsUsed,
  status: redemptionsTable.status,
  notes: redemptionsTable.notes,
  adminNotes: redemptionsTable.adminNotes,
  handledBy: redemptionsTable.handledBy,
  handledAt: redemptionsTable.handledAt,
  createdAt: redemptionsTable.createdAt,
  updatedAt: redemptionsTable.updatedAt,
  productName: productsTable.name,
  productImageUrl: productsTable.imageUrl,
  productPointsCost: productsTable.pointsCost,
  customerUsername: usersTable.username,
  customerEmail: usersTable.email,
};

// CREATE REDEMPTION (Customer redeems points for a product)
const create = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      throw new HttpError(401, "Unauthorized");
    }

    const validatedData = createRedemptionSchema.parse(req.body);
    const userId = req.user.id;

    const result = await db.transaction(async (tx) => {
      const [product] = await tx
        .select()
        .from(productsTable)
        .where(eq(productsTable.id, validatedData.productId));

      if (!product || !product.isActive) {
        throw new HttpError(404, "Active product not found");
      }

      const [updatedProduct] = await tx
        .update(productsTable)
        .set({
          stock: sql`${productsTable.stock} - ${validatedData.quantity}`,
        })
        .where(
          and(
            eq(productsTable.id, product.id),
            eq(productsTable.isActive, true),
            gte(productsTable.stock, validatedData.quantity)
          )
        )
        .returning();

      if (!updatedProduct) {
        throw new HttpError(400, "Insufficient product stock");
      }

      const pointsUsed = product.pointsCost * validatedData.quantity;

      const [updatedUser] = await tx
        .update(usersTable)
        .set({
          pointsBalance: sql`${usersTable.pointsBalance} - ${pointsUsed}`,
        })
        .where(
          and(
            eq(usersTable.id, userId),
            gte(usersTable.pointsBalance, pointsUsed)
          )
        )
        .returning({ pointsBalance: usersTable.pointsBalance });

      if (!updatedUser) {
        throw new HttpError(400, "Insufficient points balance");
      }

      const [redemption] = await tx
        .insert(redemptionsTable)
        .values({
          userId,
          productId: product.id,
          quantity: validatedData.quantity,
          pointsUsed,
          status: "pending",
          notes: validatedData.notes,
        })
        .returning();

      await tx.insert(pointTransactionsTable).values({
        userId,
        type: "redeem",
        amount: -pointsUsed,
        balanceAfter: updatedUser.pointsBalance,
        description: `Penukaran ${validatedData.quantity}x ${product.name}`,
        redemptionId: redemption.id,
      });

      return {
        redemption,
        remainingPointsBalance: updatedUser.pointsBalance,
      };
    });

    return res.status(201).json({
      success: true,
      message: "Redemption created successfully",
      data: result,
    });
  } catch (error) {
    return handleControllerError(res, error, "Create redemption error");
  }
};

// GET ALL REDEMPTIONS (Customer sees own, Admin sees all)
const getAll = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      throw new HttpError(401, "Unauthorized");
    }

    const conditions = [];

    if (req.user.role !== "admin") {
      conditions.push(eq(redemptionsTable.userId, req.user.id));
    } else if (req.query.userId !== undefined) {
      const targetUserId = parsePositiveInt(req.query.userId as string);
      if (!targetUserId) {
        throw new HttpError(400, "Invalid userId filter");
      }
      conditions.push(eq(redemptionsTable.userId, targetUserId));
    }

    if (req.query.status !== undefined) {
      const status = String(req.query.status) as RedemptionStatus;
      if (!REDEMPTION_STATUSES.includes(status)) {
        throw new HttpError(400, "Invalid status filter");
      }
      conditions.push(eq(redemptionsTable.status, status));
    }

    const baseQuery = db
      .select(redemptionSelectFields)
      .from(redemptionsTable)
      .leftJoin(productsTable, eq(redemptionsTable.productId, productsTable.id))
      .leftJoin(usersTable, eq(redemptionsTable.userId, usersTable.id));

    const redemptions =
      conditions.length > 0
        ? await baseQuery
            .where(and(...conditions))
            .orderBy(desc(redemptionsTable.createdAt))
        : await baseQuery.orderBy(desc(redemptionsTable.createdAt));

    return res.status(200).json({
      success: true,
      message: "Redemptions retrieved successfully",
      data: redemptions,
    });
  } catch (error) {
    return handleControllerError(res, error, "Get redemptions error");
  }
};

// GET REDEMPTION BY ID
const getById = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      throw new HttpError(401, "Unauthorized");
    }

    const id = parsePositiveInt(req.params.id);
    if (!id) {
      throw new HttpError(400, "Invalid redemption ID");
    }

    const [redemption] = await db
      .select(redemptionSelectFields)
      .from(redemptionsTable)
      .leftJoin(productsTable, eq(redemptionsTable.productId, productsTable.id))
      .leftJoin(usersTable, eq(redemptionsTable.userId, usersTable.id))
      .where(eq(redemptionsTable.id, id));

    if (!redemption) {
      throw new HttpError(404, "Redemption not found");
    }

    if (req.user.role !== "admin" && redemption.userId !== req.user.id) {
      throw new HttpError(403, "You don't have permission");
    }

    return res.status(200).json({
      success: true,
      message: "Redemption retrieved successfully",
      data: redemption,
    });
  } catch (error) {
    return handleControllerError(res, error, "Get redemption error");
  }
};

// UPDATE REDEMPTION STATUS (Admin only)
const updateStatus = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      throw new HttpError(401, "Unauthorized");
    }

    const id = parsePositiveInt(req.params.id);
    if (!id) {
      throw new HttpError(400, "Invalid redemption ID");
    }

    const validatedData = updateRedemptionStatusSchema.parse(req.body);
    const adminId = req.user.id;

    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(redemptionsTable)
        .where(eq(redemptionsTable.id, id));

      if (!existing) {
        throw new HttpError(404, "Redemption not found");
      }

      const allowedNext = ALLOWED_TRANSITIONS[existing.status];
      if (!allowedNext.includes(validatedData.status)) {
        throw new HttpError(
          400,
          `Cannot transition redemption from '${existing.status}' to '${validatedData.status}'`
        );
      }

      const [updated] = await tx
        .update(redemptionsTable)
        .set({
          status: validatedData.status,
          adminNotes: validatedData.adminNotes ?? existing.adminNotes,
          handledBy: adminId,
          handledAt: new Date(),
        })
        .where(
          and(
            eq(redemptionsTable.id, id),
            eq(redemptionsTable.status, existing.status)
          )
        )
        .returning();

      if (!updated) {
        throw new HttpError(409, "Redemption was modified concurrently");
      }

      if (validatedData.status === "rejected") {
        await tx
          .update(productsTable)
          .set({
            stock: sql`${productsTable.stock} + ${existing.quantity}`,
          })
          .where(eq(productsTable.id, existing.productId));

        const [refundedUser] = await tx
          .update(usersTable)
          .set({
            pointsBalance: sql`${usersTable.pointsBalance} + ${existing.pointsUsed}`,
          })
          .where(eq(usersTable.id, existing.userId))
          .returning({ pointsBalance: usersTable.pointsBalance });

        if (!refundedUser) {
          throw new HttpError(404, "Redemption owner not found");
        }

        await tx.insert(pointTransactionsTable).values({
          userId: existing.userId,
          type: "refund",
          amount: existing.pointsUsed,
          balanceAfter: refundedUser.pointsBalance,
          description: `Pengembalian poin penukaran #${existing.id}`,
          redemptionId: existing.id,
        });
      }

      return updated;
    });

    return res.status(200).json({
      success: true,
      message: `Redemption status updated to '${validatedData.status}'`,
      data: result,
    });
  } catch (error) {
    return handleControllerError(res, error, "Update redemption status error");
  }
};

export default {
  create,
  getAll,
  getById,
  updateStatus,
};
