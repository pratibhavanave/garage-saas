import { z } from "zod";

export const CreateApptSchema = z.object({
  customerId: z.string().min(1),
  vehicleId: z.string().min(1),
  startsAt: z.string().datetime(),
  // You can send either endsAt OR durationMin
  endsAt: z.string().datetime().optional(),
  durationMin: z.number().int().positive().max(8 * 60).optional(),
  type: z.string().min(1),
  notes: z.string().optional(),
  technicianId: z.string().optional(),
  bayId: z.string().optional(),
}).refine(d => !!d.endsAt || !!d.durationMin, {
  message: "Provide endsAt or durationMin",
  path: ["endsAt"],
});

export type CreateApptInput = z.infer<typeof CreateApptSchema>;

export const UpdateApptSchema = z.object({
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
  durationMin: z.number().int().positive().max(8 * 60).optional(),
  status: z.enum(["SCHEDULED","IN_BAY","DONE","CANCELLED"]).optional(),
  type: z.string().optional(),
  notes: z.string().optional(),
  technicianId: z.string().optional(),
  bayId: z.string().optional(),
}).refine(d => !(d.startsAt || d.endsAt) || (!!d.endsAt || !!d.durationMin), {
  message: "If changing time, provide endsAt or durationMin",
  path: ["endsAt"],
});
export type UpdateApptInput = z.infer<typeof UpdateApptSchema>;
