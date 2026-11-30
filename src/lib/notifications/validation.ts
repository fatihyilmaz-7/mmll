import { z } from "zod";

export const listNotificationsQuerySchema = z.object({
  unread: z.enum(["true", "false"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const markNotificationsReadSchema = z
  .object({
    id: z.string().uuid("Geçerli bir bildirim ID'si giriniz.").optional(),
    all: z.boolean().optional(),
  })
  .refine((value) => Boolean(value.id || value.all), {
    message: "Tek bildirim için 'id', tümü için 'all: true' gönderin.",
    path: ["id"],
  });

export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;
export type MarkNotificationsReadInput = z.infer<typeof markNotificationsReadSchema>;
