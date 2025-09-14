// server/src/modules/auth/auth.controller.ts
import { Request, Response } from "express";
import { prisma } from "../../lib/prisma";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { z } from "zod";

/** ------------ Schemas ------------ **/
const RegisterTenantSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  slug: z.string().trim().toLowerCase().optional(),
});

const LoginSchema = z.object({
  tenantSlug: z.string().trim().toLowerCase().min(1),
  email: z.string().email(),
  password: z.string().min(1),
});

/** ------------ Helpers ------------ **/
function slugify(input: string) {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function issueToken(user: { id: string; tenantId: string; role?: string | null }) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET not configured");
  const payload = {
    sub: user.id,
    tenantId: user.tenantId,
    role: user.role ?? undefined, // <-- include role for RBAC
  };
  return jwt.sign(payload, secret, { expiresIn: "7d" });
}

/** ------------ Controllers ------------ **/
export async function registerTenant(req: Request, res: Response) {
  const parsed = RegisterTenantSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const { name, email, password } = parsed.data;
  let slug = parsed.data.slug && parsed.data.slug.length > 0 ? parsed.data.slug : slugify(name);

  try {
    // Ensure unique slug (append numeric suffix if needed)
    let finalSlug = slug;
    let i = 1;
    while (await prisma.tenant.findUnique({ where: { slug: finalSlug } })) {
      finalSlug = `${slug}-${i++}`;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const tenant = await prisma.tenant.create({
      data: {
        name,
        slug: finalSlug,
      },
    });

    const user = await prisma.user.create({
      data: {
        tenantId: tenant.id,
        email: email.toLowerCase(),
        name: "Owner",
        role: "OWNER",
        passwordHash,
      },
    });

    const token = issueToken({ id: user.id, tenantId: user.tenantId, role: user.role });
    return res.status(201).json({ token, tenant: { id: tenant.id, slug: tenant.slug, name: tenant.name } });
  } catch (err: any) {
    // Unique email per tenant or other constraint errors
    if (err?.code === "P2002") {
      return res.status(409).json({ error: "Tenant slug or user email already exists" });
    }
    return res.status(500).json({ error: "Failed to register tenant" });
  }
}

export async function login(req: Request, res: Response) {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const { tenantSlug, email, password } = parsed.data;

  try {
    const tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug } });
    if (!tenant) return res.status(401).json({ error: "Invalid credentials" });

    const user = await prisma.user.findFirst({
      where: { tenantId: tenant.id, email: email.toLowerCase() },
    });
    if (!user) return res.status(401).json({ error: "Invalid credentials" });

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: "Invalid credentials" });

    const token = issueToken({ id: user.id, tenantId: user.tenantId, role: user.role });
    return res.json({ token });
  } catch (_err) {
    return res.status(500).json({ error: "Login failed" });
  }
}
