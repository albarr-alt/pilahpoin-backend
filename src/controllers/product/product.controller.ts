import { Request, Response } from "express";
import { and, asc, eq, gt } from "drizzle-orm";

import { db } from "../../config/db";
import { productsTable } from "../../config/schema";
import {
  deleteFromCloudinary,
  uploadToCloudinary,
} from "../../services/cloudinary.service";
import {
  createProductSchema,
  updateProductSchema,
} from "../../validations/product.validation";
import {
  handleControllerError,
  HttpError,
  parsePositiveInt,
} from "../../utils/http";

// GET ALL PRODUCTS
const getAll = async (req: Request, res: Response) => {
  try {
    const isAdmin = req.user?.role === "admin";
    const conditions = [];

    if (!isAdmin) {
      conditions.push(eq(productsTable.isActive, true));
    } else if (req.query.active === "true") {
      conditions.push(eq(productsTable.isActive, true));
    } else if (req.query.active === "false") {
      conditions.push(eq(productsTable.isActive, false));
    }

    if (req.query.inStock === "true") {
      conditions.push(gt(productsTable.stock, 0));
    }

    const baseQuery = db.select().from(productsTable);
    const products =
      conditions.length > 0
        ? await baseQuery
            .where(and(...conditions))
            .orderBy(asc(productsTable.id))
        : await baseQuery.orderBy(asc(productsTable.id));

    return res.status(200).json({
      success: true,
      message: "Products retrieved successfully",
      data: products,
    });
  } catch (error) {
    return handleControllerError(res, error, "Get products error");
  }
};

// GET PRODUCT BY ID
const getById = async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      throw new HttpError(400, "Invalid product ID");
    }

    const [product] = await db
      .select()
      .from(productsTable)
      .where(eq(productsTable.id, id));

    if (!product || (req.user?.role !== "admin" && !product.isActive)) {
      throw new HttpError(404, "Product not found");
    }

    return res.status(200).json({
      success: true,
      message: "Product retrieved successfully",
      data: product,
    });
  } catch (error) {
    return handleControllerError(res, error, "Get product error");
  }
};

// CREATE PRODUCT (Admin only, requires image upload to Cloudinary)
const create = async (req: Request, res: Response) => {
  let uploadedPublicId: string | null = null;

  try {
    if (!req.file) {
      throw new HttpError(400, "Product image is required");
    }

    const validatedData = createProductSchema.parse(req.body);

    const uploaded = await uploadToCloudinary(
      req.file.buffer,
      "waste-bank/products"
    );
    uploadedPublicId = uploaded.publicId;

    const [product] = await db
      .insert(productsTable)
      .values({
        name: validatedData.name,
        description: validatedData.description,
        pointsCost: validatedData.pointsCost,
        stock: validatedData.stock,
        imageUrl: uploaded.url,
        imagePublicId: uploaded.publicId,
      })
      .returning();

    return res.status(201).json({
      success: true,
      message: "Product created successfully",
      data: product,
    });
  } catch (error) {
    if (uploadedPublicId) {
      await deleteFromCloudinary(uploadedPublicId).catch((cleanupErr) =>
        console.error("Failed to cleanup Cloudinary image:", cleanupErr)
      );
    }

    return handleControllerError(res, error, "Create product error");
  }
};

// UPDATE PRODUCT (Admin only, optional image replacement)
const update = async (req: Request, res: Response) => {
  let newImagePublicId: string | null = null;

  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      throw new HttpError(400, "Invalid product ID");
    }

    const validatedData = updateProductSchema.parse(req.body ?? {});

    if (Object.keys(validatedData).length === 0 && !req.file) {
      throw new HttpError(400, "At least one field or image must be updated");
    }

    const [existing] = await db
      .select()
      .from(productsTable)
      .where(eq(productsTable.id, id));

    if (!existing) {
      throw new HttpError(404, "Product not found");
    }

    let imageUpdate: { imageUrl?: string; imagePublicId?: string } = {};
    if (req.file) {
      const uploaded = await uploadToCloudinary(
        req.file.buffer,
        "waste-bank/products"
      );
      newImagePublicId = uploaded.publicId;
      imageUpdate = {
        imageUrl: uploaded.url,
        imagePublicId: uploaded.publicId,
      };
    }

    const [updated] = await db
      .update(productsTable)
      .set({
        ...validatedData,
        ...imageUpdate,
      })
      .where(eq(productsTable.id, id))
      .returning();

    if (newImagePublicId && existing.imagePublicId) {
      await deleteFromCloudinary(existing.imagePublicId).catch((cleanupErr) =>
        console.error("Failed to delete old product image:", cleanupErr)
      );
    }

    return res.status(200).json({
      success: true,
      message: "Product updated successfully",
      data: updated,
    });
  } catch (error) {
    if (newImagePublicId) {
      await deleteFromCloudinary(newImagePublicId).catch((cleanupErr) =>
        console.error("Failed to cleanup new Cloudinary image:", cleanupErr)
      );
    }

    return handleControllerError(res, error, "Update product error");
  }
};

// SOFT DELETE PRODUCT (Admin only)
const remove = async (req: Request, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      throw new HttpError(400, "Invalid product ID");
    }

    const [product] = await db
      .update(productsTable)
      .set({ isActive: false })
      .where(eq(productsTable.id, id))
      .returning();

    if (!product) {
      throw new HttpError(404, "Product not found");
    }

    return res.status(200).json({
      success: true,
      message: "Product deactivated successfully",
      data: product,
    });
  } catch (error) {
    return handleControllerError(res, error, "Delete product error");
  }
};

export default {
  getAll,
  getById,
  create,
  update,
  remove,
};
