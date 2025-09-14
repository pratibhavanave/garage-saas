import { z } from "zod";


export const RegisterTenantSchema = z.object({
name: z.string().min(2),
slug: z.string().regex(/^[a-z0-9-]+$/).optional(),
ownerEmail: z.string().email(),
password: z.string().min(6)
});
export type RegisterTenantInput = z.infer<typeof RegisterTenantSchema>;


export const LoginSchema = z.object({
tenantSlug: z.string().min(1),
email: z.string().email(),
password: z.string().min(1)
});
export type LoginInput = z.infer<typeof LoginSchema>;