
import { z } from "zod";

export const createWasteCategorySchema = z.object({
  name: z.string().trim().min(3).max(100),
  description: z.string().trim().optional(),
  pointsPerKg: z.number().int().positive(),
});

export const updateWasteCategorySchema = z.object({
  name: z.string().trim().min(3).max(100).optional(),
  description: z.string().trim().optional(),
  pointsPerKg: z.number().int().positive().optional(),
  isActive: z.boolean().optional(),
});
