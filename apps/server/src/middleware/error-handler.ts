import type { Request, Response, NextFunction } from "express";

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  const errObj = error as { status?: number; type?: string; message?: string } | null;

  if (errObj?.type === "entity.parse.failed") {
    res.status(400).json({ success: false, message: "Malformed JSON payload" });
    return;
  }

  if (errObj?.message?.startsWith("CORS Policy:")) {
    res.status(403).json({ success: false, message: "Forbidden: Cross-origin request denied" });
    return;
  }

  console.error("[LYRA API Error]:", errObj?.message || "Unknown server error");
  res.status(500).json({ success: false, message: "Internal server error" });
}
