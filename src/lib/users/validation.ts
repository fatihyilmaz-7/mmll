import { z } from "zod";

export const USER_ROLES = ["STUDENT", "TEACHER", "SUPER_ADMIN"] as const;
export const USER_STATUSES = ["pending", "active", "suspended"] as const;

export const listUsersQuerySchema = z.object({
  role: z.enum(USER_ROLES).optional(),
  status: z.enum(USER_STATUSES).optional(),
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0),
});

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;

export const BULK_USER_ACTIONS = ["ASSIGN_ROLE", "REMOVE_ROLE", "SUSPEND", "ACTIVATE"] as const;

export const bulkUserOperationSchema = z
  .object({
    userIds: z
      .array(z.string().uuid("Geçersiz kullanıcı ID'si."))
      .min(1, "En az bir kullanıcı seçilmelidir.")
      .max(100, "Tek işlemde en fazla 100 kullanıcı seçilebilir."),
    action: z.enum(BULK_USER_ACTIONS, {
      errorMap: () => ({
        message: "İşlem ASSIGN_ROLE, REMOVE_ROLE, SUSPEND veya ACTIVATE olmalıdır.",
      }),
    }),
    role: z.enum(USER_ROLES).optional(),
  })
  .refine(
    (value) =>
      (value.action === "ASSIGN_ROLE" || value.action === "REMOVE_ROLE") === Boolean(value.role),
    {
      message: "Rol işlemlerinde 'role' zorunlu, durum işlemlerinde gönderilmemelidir.",
      path: ["role"],
    }
  );

export type BulkUserOperationInput = z.infer<typeof bulkUserOperationSchema>;
