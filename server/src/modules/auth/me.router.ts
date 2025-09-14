import { Router } from "express";
export const meRouter = Router();
meRouter.get("/me", (req, res) => {
const user = (res.locals as any).user || null;
res.json({ user });
});