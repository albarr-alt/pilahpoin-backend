import { z } from "zod";

export const createWasteDepositSchema = z.object({
  categoryId: z.coerce
    .number()
    .int()
    .positive("ID kategori sampah harus berupa angka positif"),
  estimatedWeightKg: z.coerce
    .number()
    .positive("Estimasi berat harus lebih dari 0")
    .max(10000, "Estimasi berat terlalu besar")
    .optional(),
  customerNotes: z
    .string()
    .trim()
    .max(500, "Catatan maksimal 500 karakter")
    .optional(),
});

export const verifyWasteDepositSchema = z
  .object({
    status: z.enum(["approved", "rejected"]),
    actualWeightKg: z.coerce
      .number()
      .positive("Berat aktual harus lebih dari 0")
      .max(10000, "Berat aktual terlalu besar")
      .optional(),
    adminNotes: z
      .string()
      .trim()
      .max(500, "Catatan admin maksimal 500 karakter")
      .optional(),
  })
  .refine(
    (data) => data.status !== "approved" || data.actualWeightKg !== undefined,
    {
      message: "Berat aktual wajib diisi saat menyetujui setoran",
      path: ["actualWeightKg"],
    }
  );
