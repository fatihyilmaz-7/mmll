import { z } from "zod";

export const CLASS_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export const CLASS_STATUSES = ["active", "archived"] as const;

export type ClassLevelInput = (typeof CLASS_LEVELS)[number];
export type ClassStatusInput = (typeof CLASS_STATUSES)[number];

/**
 * POST /api/classes — sınıf oluşturma girdisi (ERD.md "classes").
 */
export const createClassSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Sınıf adı en az 2 karakter olmalıdır.")
    .max(100, "Sınıf adı en fazla 100 karakter olabilir."),
  level: z.enum(CLASS_LEVELS, {
    errorMap: () => ({ message: "Seviye A1, A2, B1, B2, C1 veya C2 olmalıdır." }),
  }).default("B1"),
  description: z
    .string()
    .trim()
    .max(2000, "Açıklama en fazla 2000 karakter olabilir.")
    .optional()
    .nullable(),
});

/**
 * PATCH /api/classes/[id] — kısmi güncelleme; en az bir alan zorunlu.
 */
export const updateClassSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Sınıf adı en az 2 karakter olmalıdır.")
      .max(100, "Sınıf adı en fazla 100 karakter olabilir.")
      .optional(),
    level: z
      .enum(CLASS_LEVELS, {
        errorMap: () => ({ message: "Seviye A1, A2, B1, B2, C1 veya C2 olmalıdır." }),
      })
      .optional(),
    description: z
      .string()
      .trim()
      .max(2000, "Açıklama en fazla 2000 karakter olabilir.")
      .nullable()
      .optional(),
    status: z
      .enum(CLASS_STATUSES, {
        errorMap: () => ({ message: "Durum 'active' veya 'archived' olmalıdır." }),
      })
      .optional(),
  })
  .refine((value) => Object.values(value).some((v) => v !== undefined), {
    message: "Güncellenecek en az bir alan gönderilmelidir.",
  });

/**
 * GET /api/classes — filtre ve sayfalama parametreleri.
 */
export const listClassesQuerySchema = z.object({
  status: z.enum([...CLASS_STATUSES, "all"]).optional().default("all"),
  level: z.enum(CLASS_LEVELS).optional(),
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export type CreateClassInput = z.infer<typeof createClassSchema>;
export type UpdateClassInput = z.infer<typeof updateClassSchema>;
export type ListClassesQuery = z.infer<typeof listClassesQuerySchema>;

/**
 * POST /api/classes/[id]/members — üye ekleme (userId veya email ile).
 */
export const addClassMemberSchema = z
  .object({
    userId: z.string().uuid("Geçerli bir kullanıcı ID'si giriniz.").optional(),
    email: z.string().trim().email("Geçerli bir e-posta adresi giriniz.").optional(),
    role: z.enum(["TEACHER", "STUDENT"], {
      errorMap: () => ({ message: "Rol 'TEACHER' veya 'STUDENT' olmalıdır." }),
    }),
  })
  .refine((value) => Boolean(value.userId || value.email), {
    message: "userId veya email alanlarından biri zorunludur.",
    path: ["email"],
  });

export type AddClassMemberInput = z.infer<typeof addClassMemberSchema>;
