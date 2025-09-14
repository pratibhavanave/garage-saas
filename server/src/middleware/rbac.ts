// server/src/middleware/rbac.ts
import { RequestHandler } from "express";

/**
 * requireRoles("OWNER","MANAGER",...)
 * - Normalizes to UPPERCASE to avoid casing mismatches
 * - 401 if no role at all
 * - 403 if role present but not allowed
 * - Set RBAC_DEBUG=1 to log decisions
 */
export function requireRoles(...roles: string[]): RequestHandler {
  const allowed = roles.map(r => String(r).toUpperCase());

  return (req, res, next) => {
    const roleRaw = res.locals.role;
    const current = (roleRaw ? String(roleRaw) : "").toUpperCase();

    if (!current) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const ok = allowed.includes(current);

    if (process.env.RBAC_DEBUG === "1") {
      console.log(
        `[RBAC] ${req.method} ${req.path} role=${current} allowed=[${allowed.join(", ")}] ok=${ok}`
      );
    }

    if (!ok) {
      return res
        .status(403)
        .json({ error: `Forbidden: requires one of [${allowed.join(", ")}]; you are ${current}` });
    }

    next();
  };
}
