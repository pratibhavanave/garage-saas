// server/src/modules/auth/auth.router.ts
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { RegisterTenantSchema, LoginSchema } from "./auth.schema";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)+/g, "");
}

export const authRouter = Router();

/**
 * POST /public/auth/register-tenant
 * body: { name, ownerEmail, password, slug? }
 */
authRouter.post("/register-tenant", async (req, res) => {
  const parsed = RegisterTenantSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { name, ownerEmail, password } = parsed.data;
  const slug = parsed.data.slug || slugify(name);

  const existing = await prisma.tenant.findUnique({ where: { slug } });
  if (existing) return res.status(409).json({ error: "Tenant slug already exists" });

  const tenant = await prisma.tenant.create({ data: { name, slug } });

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      email: ownerEmail.toLowerCase(),
      passwordHash,
      role: "OWNER", // Prisma Role enum; string literal is fine
    },
  });

  const token = jwt.sign(
    { sub: user.id, tenantId: tenant.id, email: user.email, role: user.role },
    process.env.JWT_SECRET!,
    { expiresIn: "7d" }
  );

  res.status(201).json({
    token,
    tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug },
    user: { id: user.id, email: user.email, role: user.role },
  });
});

/**
 * POST /public/auth/login
 * body: { tenantSlug, email, password }
 */
authRouter.post("/login", async (req, res) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { tenantSlug, email, password } = parsed.data;

  const tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug } });
  if (!tenant) return res.status(404).json({ error: "Tenant not found" });

  // ⬇️ FIX: use findFirst with filters (no compound unique required)
  const user = await prisma.user.findFirst({
    where: { tenantId: tenant.id, email: email.toLowerCase() },
  });
  if (!user) return res.status(401).json({ error: "Invalid credentials" });

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: "Invalid credentials" });

  const token = jwt.sign(
    { sub: user.id, tenantId: tenant.id, email: user.email, role: user.role },
    process.env.JWT_SECRET!,
    { expiresIn: "7d" }
  );

  res.json({
    token,
    tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug },
    user: { id: user.id, email: user.email, role: user.role },
  });
});
