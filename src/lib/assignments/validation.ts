import { z } from "zod";

export const createAssignmentSchema = z.object({
  title: z.string().trim().min(3, "Başlık en az 3 karakter olmalıdır.").max(200),
  description: z.string().trim().max(4000, "Açıklama en fazla 4000 karakter olabilir.").optional().nullable(),
  dueAt: z.string().datetime("Geçerli bir teslim tarihi giriniz (ISO).").optional().nullable(),
  pdfFileId: z.string().uuid("Geçerli bir dosya ID'si giriniz.").optional().nullable(),
});

export const updateAssignmentSchema = z
  .object({
    title: z.string().trim().min(3).max(200).optional(),
    description: z.string().trim().max(4000).nullable().optional(),
    dueAt: z.string().datetime().nullable().optional(),
    pdfFileId: z.string().uuid().nullable().optional(),
  })
  .refine((value) => Object.values(value).some((v) => v !== undefined), {
    message: "Güncellenecek en az bir alan gönderilmelidir.",
  });

export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;
export type UpdateAssignmentInput = z.infer<typeof updateAssignmentSchema>;
