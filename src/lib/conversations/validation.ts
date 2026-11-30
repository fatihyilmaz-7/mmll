import { z } from "zod";
import { CONVERSATION_TYPES } from "@/lib/conversations/constants";

export const createConversationSchema = z
  .object({
    type: z.enum(CONVERSATION_TYPES, {
      errorMap: () => ({ message: "Tip DIRECT, GROUP, CLASS veya EVENT olmalıdır." }),
    }),
    refId: z.string().uuid("Geçerli bir kaynak ID'si giriniz.").optional(),
    memberIds: z
      .array(z.string().uuid("Geçersiz kullanıcı ID'si."))
      .max(50, "En fazla 50 üye eklenebilir.")
      .optional()
      .default([]),
  })
  .superRefine((value, ctx) => {
    if (value.type === "DIRECT" && value.memberIds.length !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["memberIds"],
        message: "Direkt mesaj için tam olarak bir alıcı (memberIds) gereklidir.",
      });
    }
    if (value.type !== "DIRECT" && !value.refId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["refId"],
        message: "GROUP, CLASS ve EVENT konuşmalarında refId zorunludur.",
      });
    }
  });

export const listMessagesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  before: z.string().datetime({ message: "Geçerli bir imleç (ISO tarih) giriniz." }).optional(),
});

export const sendMessageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Mesaj boş olamaz.")
    .max(4000, "Mesaj en fazla 4000 karakter olabilir."),
  kind: z.enum(["TEXT", "PDF"]).default("TEXT"),
  fileId: z.string().uuid("Geçerli bir dosya ID'si giriniz.").optional(),
});

export const editMessageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Mesaj boş olamaz.")
    .max(4000, "Mesaj en fazla 4000 karakter olabilir."),
});

export const markReadSchema = z.object({
  messageId: z.string().uuid("Geçerli bir mesaj ID'si giriniz."),
});

export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type ListMessagesQuery = z.infer<typeof listMessagesQuerySchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type EditMessageInput = z.infer<typeof editMessageSchema>;
export type MarkReadInput = z.infer<typeof markReadSchema>;
