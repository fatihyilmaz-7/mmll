import { z } from "zod";

export const PERMISSION_TEMPLATE_NAMES = ["Junior", "Standard", "Lead"] as const;

export const assignPermissionProfileSchema = z
  .object({
    profileId: z.string().uuid("Geçerli bir profil ID'si giriniz.").optional(),
    templateName: z
      .enum(PERMISSION_TEMPLATE_NAMES, {
        errorMap: () => ({ message: "Şablon 'Junior', 'Standard' veya 'Lead' olmalıdır." }),
      })
      .optional(),
    customPermissions: z
      .record(z.unknown(), {
        invalid_type_error: "customPermissions bir nesne olmalıdır.",
      })
      .optional(),
  })
  .refine((value) => Boolean(value.profileId || value.templateName || value.customPermissions), {
    message: "profileId, templateName veya customPermissions alanlarından biri zorunludur.",
    path: ["profileId"],
  });

export type AssignPermissionProfileInput = z.infer<typeof assignPermissionProfileSchema>;
