import { z } from "zod";
import {
  EVENT_LINK_KINDS,
  EVENT_STATUSES,
  EVENT_TOPIC_TYPES,
} from "@/lib/events/constants";
import type { EventStatus, LinkKind, TopicType } from "@/types/database.types";

const topicTypeSchema = z.enum(EVENT_TOPIC_TYPES as [TopicType, ...TopicType[]], {
  errorMap: () => ({ message: "Konu tipi GAME, FILM, SPEAKING_CLUB veya LESSON olmalıdır." }),
});

const linkKindSchema = z.enum(EVENT_LINK_KINDS as [LinkKind, ...LinkKind[]], {
  errorMap: () => ({ message: "Bağlantı tipi INTERNAL_GAME, SPEAKING_ROOM veya GOOGLE_MEET olmalıdır." }),
});

export const createEventSchema = z
  .object({
    title: z.string().trim().min(3, "Başlık en az 3 karakter olmalıdır.").max(200),
    topicType: topicTypeSchema,
    linkKind: linkKindSchema,
    linkTarget: z.string().trim().min(1, "Bağlantı hedefi zorunludur.").max(500),
    coverImageUrl: z.string().url("Geçerli bir görsel URL'si giriniz.").optional().nullable(),
    description: z.string().trim().max(2000).optional().nullable(),
    startsAt: z.string().datetime("Geçerli bir başlangıç tarihi giriniz (ISO)."),
    endsAt: z.string().datetime("Geçerli bir bitiş tarihi giriniz (ISO).").optional().nullable(),
    maxParticipants: z.number().int().positive().max(500).optional().nullable(),
    status: z.enum(["draft", "scheduled"]).default("scheduled"),
  })
  .refine((value) => !value.endsAt || new Date(value.endsAt) > new Date(value.startsAt), {
    message: "Bitiş tarihi başlangıçtan sonra olmalıdır.",
    path: ["endsAt"],
  })
  .superRefine((value, ctx) => {
    if (value.linkKind === "GOOGLE_MEET") {
      try {
        const url = new URL(value.linkTarget);
        if (url.protocol !== "https:") {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["linkTarget"],
            message: "Google Meet bağlantısı https olmalıdır.",
          });
        }
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["linkTarget"],
          message: "Google Meet için geçerli bir URL giriniz.",
        });
      }
    }
  });

export const updateEventSchema = z
  .object({
    title: z.string().trim().min(3).max(200).optional(),
    topicType: topicTypeSchema.optional(),
    linkKind: linkKindSchema.optional(),
    linkTarget: z.string().trim().min(1).max(500).optional(),
    coverImageUrl: z.string().url().nullable().optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    startsAt: z.string().datetime().optional(),
    endsAt: z.string().datetime().nullable().optional(),
    maxParticipants: z.number().int().positive().max(500).nullable().optional(),
    status: z.enum(EVENT_STATUSES as [EventStatus, ...EventStatus[]]).optional(),
  })
  .refine((value) => Object.values(value).some((v) => v !== undefined), {
    message: "Güncellenecek en az bir alan gönderilmelidir.",
  });

export const listEventsQuerySchema = z.object({
  status: z.enum(["upcoming", "live", "past", "all"]).default("all"),
  topicType: topicTypeSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;

export const setEventAudiencesSchema = z
  .object({
    audiences: z
      .array(
        z.object({
          type: z.enum(["USER", "GROUP", "CLASS", "ALL"], {
            errorMap: () => ({ message: "Hedef tipi USER, GROUP, CLASS veya ALL olmalıdır." }),
          }),
          id: z.string().uuid("Geçerli bir hedef ID'si giriniz.").optional(),
        })
      )
      .max(50, "En fazla 50 hedef kitle kuralı eklenebilir."),
  })
  .superRefine((value, ctx) => {
    value.audiences.forEach((rule, index) => {
      if (rule.type === "ALL" && rule.id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["audiences", index, "id"],
          message: "ALL hedefinde id gönderilmemelidir.",
        });
      }
      if (rule.type !== "ALL" && !rule.id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["audiences", index, "id"],
          message: "USER, GROUP ve CLASS hedeflerinde id zorunludur.",
        });
      }
    });
  });

export type SetEventAudiencesInput = z.infer<typeof setEventAudiencesSchema>;
