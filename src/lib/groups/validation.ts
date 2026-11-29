import { z } from "zod";
import { GROUP_TYPES } from "@/lib/groups/constants";

export { GROUP_TYPES } from "@/lib/groups/constants";

export const createGroupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Grup adı en az 2 karakter olmalıdır.")
    .max(100, "Grup adı en fazla 100 karakter olabilir."),
  description: z
    .string()
    .trim()
    .max(2000, "Açıklama en fazla 2000 karakter olabilir.")
    .optional()
    .nullable(),
  type: z
    .enum(GROUP_TYPES, {
      errorMap: () => ({ message: "Grup tipi 'custom' veya 'class_auto' olmalıdır." }),
    })
    .default("custom"),
});

export const updateGroupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Grup adı en az 2 karakter olmalıdır.")
      .max(100, "Grup adı en fazla 100 karakter olabilir.")
      .optional(),
    description: z
      .string()
      .trim()
      .max(2000, "Açıklama en fazla 2000 karakter olabilir.")
      .nullable()
      .optional(),
    type: z
      .enum(GROUP_TYPES, {
        errorMap: () => ({ message: "Grup tipi 'custom' veya 'class_auto' olmalıdır." }),
      })
      .optional(),
  })
  .refine((value) => Object.values(value).some((v) => v !== undefined), {
    message: "Güncellenecek en az bir alan gönderilmelidir.",
  });

export const listGroupsQuerySchema = z.object({
  type: z.enum(GROUP_TYPES).optional(),
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const addGroupMemberSchema = z
  .object({
    userId: z.string().uuid("Geçerli bir kullanıcı ID'si giriniz.").optional(),
    email: z.string().trim().email("Geçerli bir e-posta adresi giriniz.").optional(),
  })
  .refine((value) => Boolean(value.userId || value.email), {
    message: "userId veya email alanlarından biri zorunludur.",
    path: ["email"],
  });

export type CreateGroupInput = z.infer<typeof createGroupSchema>;
export type UpdateGroupInput = z.infer<typeof updateGroupSchema>;
export type ListGroupsQuery = z.infer<typeof listGroupsQuerySchema>;
export type AddGroupMemberInput = z.infer<typeof addGroupMemberSchema>;
