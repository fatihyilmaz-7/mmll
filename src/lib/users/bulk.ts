import { assignRoleToUser, removeRoleFromUser } from "@/lib/auth/rbac";
import { setUserStatus } from "@/lib/db/users";
import type { BulkUserOperationInput } from "@/lib/users/validation";
import type { UserRole } from "@/types/database.types";

export interface BulkOperationResultItem {
  userId: string;
  success: boolean;
  error?: string;
}

export interface BulkOperationSummary {
  results: BulkOperationResultItem[];
  succeeded: number;
  failed: number;
}

/**
 * Toplu kullanıcı işlemleri (SUPER_ADMIN).
 * Kullanıcı bazında izole çalışır: bir kayıt hata verirse diğerleri sürer.
 */
export async function runBulkUserOperation(
  actorUserId: string,
  input: BulkUserOperationInput
): Promise<BulkOperationSummary> {
  const results: BulkOperationResultItem[] = [];

  for (const userId of input.userIds) {
    try {
      switch (input.action) {
        case "ASSIGN_ROLE":
          await assignRoleToUser(userId, input.role as UserRole);
          break;
        case "REMOVE_ROLE":
          if (userId === actorUserId && input.role === "SUPER_ADMIN") {
            throw new Error("Kendi SUPER_ADMIN rolünüzü kaldıramazsınız.");
          }
          await removeRoleFromUser(userId, input.role as UserRole);
          break;
        case "SUSPEND":
          if (userId === actorUserId) {
            throw new Error("Kendi hesabınızı askıya alamazsınız.");
          }
          await setUserStatus(userId, "suspended");
          break;
        case "ACTIVATE":
          await setUserStatus(userId, "active");
          break;
      }
      results.push({ userId, success: true });
    } catch (err: unknown) {
      results.push({
        userId,
        success: false,
        error: err instanceof Error ? err.message : "İşlem başarısız.",
      });
    }
  }

  return {
    results,
    succeeded: results.filter((r) => r.success).length,
    failed: results.filter((r) => !r.success).length,
  };
}
