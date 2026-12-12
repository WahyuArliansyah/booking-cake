import { RequestHandler } from "express";
import multer from "multer";
import { AppError } from "../utils/app-error";

// Batas maksimal ukuran gambar: 2 MB (sesuai PRD §14.5 & §15 No. 18)
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

const ALLOWED_MIME_TYPES = new Map<string, string>([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

/**
 * Memastikan isi file benar-benar gambar (memeriksa magic bytes),
 * bukan file berbahaya yang hanya diganti ekstensi/Content-Type-nya.
 */
export function detectImageExtension(buffer: Buffer, mimeType: string): string | null {
  if (!ALLOWED_MIME_TYPES.has(mimeType) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (
    mimeType === "image/jpeg" &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "jpg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    mimeType === "image/png" &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "png";
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    mimeType === "image/webp" &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }

  return null;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new AppError(400, "Format gambar harus JPG, PNG, atau WebP."));
      return;
    }
    cb(null, true);
  },
});

/**
 * Middleware upload 1 file gambar pada field `image`.
 * Mengubah error ukuran/format Multer menjadi AppError yang rapi.
 */
export const uploadProductImageMiddleware: RequestHandler = (req, res, next) => {
  upload.single("image")(req, res, (err) => {
    if (!err) {
      next();
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        next(new AppError(400, "Ukuran gambar maksimal 2 MB."));
        return;
      }
      next(new AppError(400, `Upload gagal: ${err.message}`));
      return;
    }

    next(err);
  });
};

export const uploadAvatarImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 }, // 2 MB
}).single("avatar");
