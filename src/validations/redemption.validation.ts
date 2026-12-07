import { z } from "zod";

export const createRedemptionSchema = z.object({
  productId: z.coerce
    .number()
    .int("ID produk harus bilangan bulat")
    .positive("ID produk harus berupa angka positif"),
  quantity: z.coerce
    .number()
    .int("Jumlah harus bilangan bulat")
    .positive("Jumlah minimal 1")
    .max(100, "Jumlah maksimal 100 per transaksi")
    .default(1),
  notes: z.string().trim().max(500, "Catatan maksimal 500 karakter").optional(),
});

export const updateRedemptionStatusSchema = z.object({
  status: z.enum(["approved", "completed", "rejected"]),
  adminNotes: z
    .string()
    .trim()
    .max(500, "Catatan admin maksimal 500 karakter")
    .optional(),
});
