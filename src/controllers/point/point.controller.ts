import { Request, Response } from "express";
import { and, desc, eq } from "drizzle-orm";

import { db } from "../../config/db";
import {
  POINT_TRANSACTION_TYPES,
  pointTransactionsTable,
  usersTable,
} from "../../config/schema";
import {
  handleControllerError,
  HttpError,
  parsePositiveInt,
} from "../../utils/http";

type PointTransactionType = (typeof POINT_TRANSACTION_TYPES)[number];

// GET MY POINTS BALANCE & HISTORY (Admin can optionally filter ?userId=)
const getPointsSummary = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      throw new HttpError(401, "Unauthorized");
    }

    let targetUserId = req.user.id;
    if (req.user.role === "admin" && req.query.userId !== undefined) {
      const parsed = parsePositiveInt(req.query.userId as string);
      if (!parsed) {
        throw new HttpError(400, "Invalid userId filter");
      }
      targetUserId = parsed;
    }

    const [user] = await db
      .select({
        id: usersTable.id,
        username: usersTable.username,
        pointsBalance: usersTable.pointsBalance,
      })
      .from(usersTable)
      .where(eq(usersTable.id, targetUserId));

    if (!user) {
      throw new HttpError(404, "User not found");
    }

    const conditions = [eq(pointTransactionsTable.userId, targetUserId)];

    if (req.query.type !== undefined) {
      const type = String(req.query.type) as PointTransactionType;
      if (!POINT_TRANSACTION_TYPES.includes(type)) {
        throw new HttpError(400, "Invalid point transaction type filter");
      }
      conditions.push(eq(pointTransactionsTable.type, type));
    }

    const transactions = await db
      .select()
      .from(pointTransactionsTable)
      .where(and(...conditions))
      .orderBy(desc(pointTransactionsTable.createdAt));

    return res.status(200).json({
      success: true,
      message: "Points summary retrieved successfully",
      data: {
        userId: user.id,
        username: user.username,
        pointsBalance: user.pointsBalance,
        transactions,
      },
    });
  } catch (error) {
    return handleControllerError(res, error, "Get points summary error");
  }
};

export default {
  getPointsSummary,
};
