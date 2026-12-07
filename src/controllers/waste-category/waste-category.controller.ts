import { Request, Response } from "express";
import { eq, asc } from "drizzle-orm";
import { ZodError } from "zod";

import { db } from "../../config/db";
import { wasteCategoriesTable } from "../../config/schema";

import {
  createWasteCategorySchema,
  updateWasteCategorySchema,
} from "../../validations/waste-category.validation";

const isUniqueViolation = (error: unknown): boolean => {
  const err = error as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
};

// GET ALL CATEGORIES
const getAll = async (req: Request, res: Response) => {
  try {
    const isAdmin = req.user?.role === "admin";
    const activeParam = req.query.active;

    const filterActive = !isAdmin
      ? true
      : activeParam === "true"
        ? true
        : activeParam === "false"
          ? false
          : undefined;

    const query = db.select().from(wasteCategoriesTable);
    const categories =
      filterActive !== undefined
        ? await query
            .where(eq(wasteCategoriesTable.isActive, filterActive))
            .orderBy(asc(wasteCategoriesTable.id))
        : await query.orderBy(asc(wasteCategoriesTable.id));

    return res.status(200).json({
      success: true,
      message: "Waste categories retrieved successfully",
      data: categories,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// GET CATEGORY BY ID
const getById = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid category ID",
      });
    }

    const [category] = await db
      .select()
      .from(wasteCategoriesTable)
      .where(eq(wasteCategoriesTable.id, id));

    if (!category || (req.user?.role !== "admin" && !category.isActive)) {
      return res.status(404).json({
        success: false,
        message: "Waste category not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Waste category retrieved successfully",
      data: category,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// CREATE CATEGORY
const create = async (req: Request, res: Response) => {
  try {
    const validatedData = createWasteCategorySchema.parse(req.body);

    const [category] = await db
      .insert(wasteCategoriesTable)
      .values(validatedData)
      .returning();

    return res.status(201).json({
      success: true,
      message: "Waste category created successfully",
      data: category,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return res.status(400).json({
        success: false,
        message: "Validation error",
        errors: error.issues,
      });
    }

    if (isUniqueViolation(error)) {
      return res.status(409).json({
        success: false,
        message: "Category name already exists",
      });
    }

    console.error(error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// UPDATE CATEGORY
const update = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid category ID",
      });
    }

    const validatedData = updateWasteCategorySchema.parse(req.body);

    if (Object.keys(validatedData).length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one field must be updated",
      });
    }

    const [category] = await db
      .update(wasteCategoriesTable)
      .set(validatedData)
      .where(eq(wasteCategoriesTable.id, id))
      .returning();

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Waste category not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Waste category updated successfully",
      data: category,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return res.status(400).json({
        success: false,
        message: "Validation error",
        errors: error.issues,
      });
    }

    if (isUniqueViolation(error)) {
      return res.status(409).json({
        success: false,
        message: "Category name already exists",
      });
    }

    console.error(error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// DELETE CATEGORY (SOFT DELETE)
const remove = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid category ID",
      });
    }

    const [category] = await db
      .update(wasteCategoriesTable)
      .set({ isActive: false })
      .where(eq(wasteCategoriesTable.id, id))
      .returning();

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Waste category not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Waste category deactivated successfully",
      data: category,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export default {
  getAll,
  getById,
  create,
  update,
  remove,
};
