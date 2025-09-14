// server/src/app.ts
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import jwt from "jsonwebtoken";

// Routers that actually exist
import { authRouter } from "./modules/auth/auth.router";
import { appointmentRouter } from "./modules/appointments/appointment.router";
import { customersRouter } from "./modules/customers/customer.router";
import { vehiclesRouter } from "./modules/vehicles/vehicle.router";
import { techRouter } from "./modules/techs/tech.router";
import { bayRouter } from "./modules/bays/bay.router";
import { estimateRouter } from "./modules/estimates/estimate.router";
import { woRouter } from "./modules/workorders/wo.router"; // << correct file
import { invoiceRouter } from "./modules/invoices/invoice.router";
import { settingsRouter } from "./modules/settings/settings.router";
import { partRouter } from "./modules/parts/part.router";
import { supplierRouter } from "./modules/suppliers/supplier.router";
import { poRouter } from "./modules/purchasing/po.router";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// tiny logger
app.use((req, _res, next) => {
  console.log(req.method, req.path);
  next();
});

// auth gate
type Claims = { sub: string; tenantId: string; role: string; email?: string };
const authGate: express.RequestHandler = (req, res, next) => {
  const hdr = req.headers.authorization || "";
  const token = hdr.startsWith("Bearer ") ? hdr.slice(7) : "";
  if (!token) return res.status(401).json({ error: "Unauthorized" });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || "dev-secret") as Claims;
    res.locals.userId = payload.sub;
    res.locals.tenantId = payload.tenantId;
    res.locals.role = payload.role;
    res.locals.email = payload.email;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
};

// helper to validate routers
function ensureRouter<T>(name: string, r: T): T {
  if (typeof r !== "function") {
    throw new Error(`${name} is not an Express Router/function. Check its export.`);
  }
  return r;
}

// health (optional)
app.get("/health", (_req, res) => res.json({ ok: true }));

// public
app.use("/public/auth", ensureRouter("authRouter", authRouter));

// protected
app.use("/api", authGate);
app.use("/api/customers", ensureRouter("customersRouter", customersRouter));
app.use("/api/vehicles", ensureRouter("vehiclesRouter", vehiclesRouter));
app.use("/api/techs", ensureRouter("techRouter", techRouter));
app.use("/api/bays", ensureRouter("bayRouter", bayRouter));
app.use("/api/appointments", ensureRouter("appointmentRouter", appointmentRouter));
app.use("/api/estimates", ensureRouter("estimateRouter", estimateRouter));
app.use("/api/workorders", ensureRouter("woRouter", woRouter));
app.use("/api/invoices", ensureRouter("invoiceRouter", invoiceRouter));
app.use("/api/parts", ensureRouter("partRouter", partRouter));
app.use("/api/settings", ensureRouter("settingsRouter", settingsRouter));
app.use("/api/suppliers", ensureRouter("supplierRouter", supplierRouter));
app.use("/api/pos", ensureRouter("poRouter", poRouter));

export default app;
