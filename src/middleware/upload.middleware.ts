import { Request, Response, NextFunction } from "express";
import multer, { FileFilterCallback } from "multer";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const storage = multer.memoryStorage();

const fileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback
) => {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    cb(new Error("Invalid file type. Only JPEG, PNG, and WebP images are allowed."));
    return;
  }
  cb(null, true);
};

export const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
  },
  fileFilter,
});

/**
 * Middleware wrapper for single image upload that returns clean 400 JSON errors.
 */
export const uploadSingleImage = (fieldName = "image") => {
  const middleware = upload.single(fieldName);

  return (req: Request, res: Response, next: NextFunction) => {
    middleware(req, res, (err: unknown) => {
      if (err) {
        const message =
          err instanceof multer.MulterError
            ? err.code === "LIMIT_FILE_SIZE"
              ? "File size exceeds 5MB limit"
              : err.message
            : err instanceof Error
              ? err.message
              : "File upload failed";

        return res.status(400).json({
          success: false,
          message,
        });
      }
      next();
    });
  };
};
