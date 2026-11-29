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
