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

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().url("Geçerli bir endpoint URL'si giriniz.").max(2048),
  keys: z.object({
    p256dh: z.string().min(1, "p256dh anahtarı zorunludur."),
    auth: z.string().min(1, "auth anahtarı zorunludur."),
  }),
  platform: z.enum(["web", "ios", "android"]).default("web"),
});

export const pushEndpointSchema = z.object({
  endpoint: z.string().url("Geçerli bir endpoint URL'si giriniz.").max(2048),
});

export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;
export type PushEndpointInput = z.infer<typeof pushEndpointSchema>;

export const updateNotificationPreferencesSchema = z.object({
  in_app: z.boolean().optional(),
  push: z.boolean().optional(),
  email: z.boolean().optional(),
  types: z
    .record(
      z.object({
        in_app: z.boolean().optional(),
        push: z.boolean().optional(),
        email: z.boolean().optional(),
      })
    )
    .optional(),
});

export type UpdateNotificationPreferencesInput = z.infer<
  typeof updateNotificationPreferencesSchema
>;
