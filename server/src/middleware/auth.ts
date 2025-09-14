// server/src/middleware/auth.ts
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export type Claims = {
  sub: string;
  tenantId: string;
  role: string;
  email?: string;
};

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const hdr = req.headers.authorization || "";
  const token = hdr.startsWith("Bearer ") ? hdr.slice(7) : "";
  if (!token) return res.status(401).json({ error: "Unauthorized" });

  try {
    const secret = process.env.JWT_SECRET || "dev-secret";
    const payload = jwt.verify(token, secret) as Claims;

    // make claims available to downstream handlers
    res.locals.userId = payload.sub;
    res.locals.tenantId = payload.tenantId;
    res.locals.role = payload.role;
    res.locals.email = payload.email;

    next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
}

// ALSO export as default so either import style works
export default requireAuth;
