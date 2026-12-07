import { UploadApiResponse } from "cloudinary";
import cloudinary from "../config/cloudinary";

export interface CloudinaryUploadResult {
  url: string;
  publicId: string;
}

/**
 * Upload an image buffer to Cloudinary via stream.
 */
export const uploadToCloudinary = (
  fileBuffer: Buffer,
  folder = "waste-bank"
): Promise<CloudinaryUploadResult> => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
      },
      (error, result?: UploadApiResponse) => {
        if (error || !result) {
          return reject(error ?? new Error("Cloudinary upload failed"));
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    stream.end(fileBuffer);
  });
};

/**
 * Delete an image from Cloudinary by its publicId.
 */
export const deleteFromCloudinary = async (publicId: string): Promise<void> => {
  await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
};
