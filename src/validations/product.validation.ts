import { z } from "zod";

const booleanField = z.preprocess((val) => {
  if (val === "true") return true;
  if (val === "false") return false;
  return val;
}, z.boolean());

export const createProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Nama produk minimal 3 karakter")
    .max(150, "Nama produk maksimal 150 karakter"),
  description: z.string().trim().max(1000).optional(),
  pointsCost: z.coerce
    .number()
    .int("Poin produk harus bilangan bulat")
    .positive("Poin produk harus lebih dari 0"),
  stock: z.coerce
    .number()
    .int("Stok harus bilangan bulat")
    .min(0, "Stok tidak boleh negatif")
    .default(0),
});

export const updateProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Nama produk minimal 3 karakter")
    .max(150, "Nama produk maksimal 150 karakter")
    .optional(),
  description: z.string().trim().max(1000).optional(),
  pointsCost: z.coerce
    .number()
    .int("Poin produk harus bilangan bulat")
    .positive("Poin produk harus lebih dari 0")
    .optional(),
  stock: z.coerce
    .number()
    .int("Stok harus bilangan bulat")
    .min(0, "Stok tidak boleh negatif")
    .optional(),
  isActive: booleanField.optional(),
});
