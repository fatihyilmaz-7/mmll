"use client";

import * as React from "react";
import {
  ArrowLeft,
  FileText,
  Paperclip,
  PhoneCall,
  Send,
  Users,
} from "lucide-react";
import { Avatar, Badge, Button, Card } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { usePlatformStore } from "@/stores/platform-store";
import { visibleStudentsFor } from "@/lib/platform/selectors";
import type { ChatMessage, EventItem } from "@/types/platform";
import { cn } from "@/lib/utils";

type ConversationKind = "DIRECT" | "GROUP" | "CLASS";

interface Conversation {
  key: string;
  kind: ConversationKind;
  id: string;
  name: string;
  subtitle: string;
  online?: boolean;
}

export default function ContactPage() {
  const { t } = useI18n();
  const currentUser = usePlatformStore((state) => state.currentUser);
  const users = usePlatformStore((state) => state.users);
  const groups = usePlatformStore((state) => state.groups);
  const classes = usePlatformStore((state) => state.classes);
  const messages = usePlatformStore((state) => state.messages);
  const events = usePlatformStore((state) => state.events);
  const sendMessage = usePlatformStore((state) => state.sendChatMessage);
  const initiateCall = usePlatformStore((state) => state.initiateLessonCall);
  const joinRoom = usePlatformStore((state) => state.joinSpeakingRoom);
  const openLobby = usePlatformStore((state) => state.setSpeakingSheetOpen);

  const [tab, setTab] = React.useState<"people" | "groups">("people");
  const [activeKey, setActiveKey] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState("");
  const [callPickerOpen, setCallPickerOpen] = React.useState(false);
  const [callEventId, setCallEventId] = React.useState(events[0]?.id ?? "");
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const isTeacher = currentUser.role === "TEACHER" || currentUser.role === "SUPER_ADMIN";
  const scopedStudents = visibleStudentsFor(currentUser, users);
  const scopedStudentIds = scopedStudents.map((student) => student.id);

  const teachers = users.filter((user) => user.role === "TEACHER");
  const visibleGroups = groups.filter(
    (group) =>
      currentUser.role === "SUPER_ADMIN" ||
      group.createdBy === currentUser.id ||
      group.studentIds.includes(currentUser.id) ||
      group.studentIds.some((id) => scopedStudentIds.includes(id))
  );
  const visibleClasses = classes.filter(
    (classRoom) =>
      currentUser.role === "SUPER_ADMIN" ||
      classRoom.teacherIds.includes(currentUser.id) ||
      classRoom.studentIds.includes(currentUser.id)
  );

  const conversations: Conversation[] = [
    ...teachers
      .filter((teacher) => teacher.id !== currentUser.id)
      .map<Conversation>((teacher) => ({
        key: `DIRECT:${teacher.id}`,
        kind: "DIRECT",
        id: teacher.id,
        name: teacher.name,
        subtitle: t("chat.teacherRole"),
        online: teacher.isOnline,
      })),
    ...visibleGroups.map<Conversation>((group) => ({
      key: `GROUP:${group.id}`,
      kind: "GROUP",
      id: group.id,
      name: group.name,
      subtitle: t("chat.memberCount", { count: group.studentIds.length }),
    })),
    ...visibleClasses.map<Conversation>((classRoom) => ({
      key: `CLASS:${classRoom.id}`,
      kind: "CLASS",
      id: classRoom.id,
      name: classRoom.name,
      subtitle: t("chat.memberCount", { count: classRoom.studentIds.length }),
    })),
  ];

  const list = tab === "people" ? conversations.filter((item) => item.kind === "DIRECT") : conversations.filter((item) => item.kind !== "DIRECT");
  const active = conversations.find((item) => item.key === activeKey) ?? null;

  const threadMessages = React.useMemo(() => {
    if (!active) return [];
    return messages.filter((message) => {
      if (active.kind === "DIRECT") {
        return (
          (message.receiverId === active.id && message.senderId === currentUser.id) ||
          (message.senderId === active.id && message.receiverId === currentUser.id)
        );
      }
      if (active.kind === "GROUP") return message.groupId === active.id;
      return message.classId === active.id;
    });
  }, [active, messages, currentUser.id]);

  const lastMessageFor = (conversation: Conversation) =>
    [...messages]
      .reverse()
      .find((message) => {
        if (conversation.kind === "DIRECT") {
          return (
            (message.receiverId === conversation.id && message.senderId === currentUser.id) ||
            (message.senderId === conversation.id && message.receiverId === currentUser.id)
          );
        }
        if (conversation.kind === "GROUP") return message.groupId === conversation.id;
        return message.classId === conversation.id;
      });

  const handleSend = () => {
    if (!active || !draft.trim()) return;
    sendMessage({ scope: active.kind, targetId: active.id, text: draft.trim() });
    setDraft("");
  };

  const handlePdf = (file: File | null) => {
    if (!active || !file) return;
    sendMessage({
      scope: active.kind,
      targetId: active.id,
      text: t("chat.pdfSent"),
      pdf: { name: file.name, url: "#", size: `${Math.max(1, Math.round(file.size / 1024))} KB` },
    });
  };

  const handleStartCall = () => {
    if (!active) return;
    initiateCall({ scope: active.kind, targetId: active.id, eventId: callEventId });
    setCallPickerOpen(false);
  };

  const joinEvent = (event: EventItem) => {
    if (event.delivery === "GOOGLE_MEET" && event.meetLink) {
      window.open(event.meetLink, "_blank", "noopener,noreferrer");
    } else if (event.delivery === "SPEAKING_ROOM" && event.speakingRoomId) {
      joinRoom(event.speakingRoomId);
      openLobby(true);
    }
  };

  const activeEventFor = (message: ChatMessage) =>
    message.lessonCall ? events.find((event) => event.id === message.lessonCall?.eventId) : undefined;

  if (active) {
    return (
      <div className="flex min-h-[calc(100vh-9rem)] flex-col">
        <div className="mb-2 flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => setActiveKey(null)} aria-label={t("common.back")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Avatar fallback={active.name} size="sm" isOnline={active.online} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{active.name}</p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">{active.subtitle}</p>
          </div>
          {isTeacher ? (
            <Button size="sm" variant="outline" className="gap-1" onClick={() => setCallPickerOpen((value) => !value)}>
              <PhoneCall className="h-3.5 w-3.5" />
              {t("chat.startCall")}
            </Button>
          ) : null}
        </div>

        {callPickerOpen ? (
          <Card className="mb-2 space-y-2 border-primary-200 p-2.5 dark:border-primary-900">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-primary-600 dark:text-primary-300">
              {t("chat.callEventPick")}
            </p>
            <select
              value={callEventId}
              onChange={(event) => setCallEventId(event.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.title}
                </option>
              ))}
            </select>
            <div className="flex gap-1.5">
              <Button size="sm" className="flex-1 gap-1" onClick={handleStartCall}>
                <PhoneCall className="h-3.5 w-3.5" />
                {t("chat.ringStudents")}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setCallPickerOpen(false)}>
                {t("common.cancel")}
              </Button>
            </div>
            <p className="text-[10px] text-slate-400">{t("chat.callHint")}</p>
          </Card>
        ) : null}

        <div className="flex-1 space-y-2 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/40">
          {threadMessages.length === 0 ? (
            <p className="py-10 text-center text-[11px] text-slate-400">{t("chat.emptyThread")}</p>
          ) : (
            threadMessages.map((message) => {
              const mine = message.senderId === currentUser.id;
              const event = activeEventFor(message);

              return (
                <div key={message.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                  <div
                    className={cn(
                      "max-w-[85%] rounded-2xl px-3 py-2 text-[11px] shadow-sm",
                      mine
                        ? "bg-primary-600 text-white rounded-br-md"
                        : "bg-white text-slate-700 dark:bg-slate-800 dark:text-slate-100 rounded-bl-md"
                    )}
                  >
                    {!mine ? (
                      <p className="mb-0.5 text-[9px] font-bold text-primary-600 dark:text-primary-300">
                        {message.senderName}
                      </p>
                    ) : null}

                    {message.text ? <p className="whitespace-pre-wrap leading-relaxed">{message.text}</p> : null}

                    {message.pdfAttachment ? (
                      <div className="mt-1 flex items-center gap-2 rounded-lg bg-black/10 px-2 py-1.5 dark:bg-white/10">
                        <FileText className="h-4 w-4 shrink-0" />
                        <div className="min-w-0">
                          <p className="truncate text-[10px] font-semibold">{message.pdfAttachment.name}</p>
                          <p className="text-[9px] opacity-70">{message.pdfAttachment.size}</p>
                        </div>
                      </div>
                    ) : null}

                    {message.lessonCall ? (
                      <div className="mt-1 rounded-xl border border-emerald-300/60 bg-emerald-50 p-2 text-slate-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100">
                        <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                          <PhoneCall className="h-3 w-3" />
                          {t("chat.lessonCall")}
                        </p>
                        <p className="mt-0.5 text-[11px] font-semibold">{message.lessonCall.eventTitle}</p>
                        <button
                          type="button"
                          onClick={() => event && joinEvent(event)}
                          className="mt-1.5 w-full rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white"
                        >
                          {t("call.join")}
                        </button>
                      </div>
                    ) : null}

                    <p className={cn("mt-1 text-right text-[8px] opacity-60")}>{message.createdAt}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="mt-2 flex items-center gap-1.5">
          {isTeacher ? (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(event) => handlePdf(event.target.files?.[0] ?? null)}
              />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => fileInputRef.current?.click()}
                title={t("chat.attachPdf")}
                aria-label={t("chat.attachPdf")}
              >
                <Paperclip className="h-4 w-4" />
              </Button>
            </>
          ) : null}

          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                handleSend();
              }
            }}
            placeholder={isTeacher ? t("chat.typePlaceholder") : t("chat.studentPlaceholder")}
            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 focus:border-primary-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          <Button size="icon" onClick={handleSend} disabled={!draft.trim()} aria-label={t("chat.send")}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
        <p className="mt-1 text-center text-[9px] text-slate-400">{t("chat.textOnlyNote")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-lg font-bold text-slate-900 dark:text-white">{t("chat.title")}</h1>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">{t("chat.subtitle")}</p>
      </div>

      <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        <button
          type="button"
          onClick={() => setTab("people")}
          className={cn(
            "flex-1 rounded-lg py-1.5 text-[11px] font-semibold transition",
            tab === "people" ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white" : "text-slate-500"
          )}
        >
          {t("chat.teachers")}
        </button>
        <button
          type="button"
          onClick={() => setTab("groups")}
          className={cn(
            "flex-1 rounded-lg py-1.5 text-[11px] font-semibold transition",
            tab === "groups" ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white" : "text-slate-500"
          )}
        >
          {t("chat.groups")}
        </button>
      </div>

      <div className="space-y-1.5">
        {list.length === 0 ? (
          <Card className="border-dashed p-5 text-center text-[11px] text-slate-400">
            {t("chat.emptyList")}
          </Card>
        ) : (
          list.map((conversation) => {
            const last = lastMessageFor(conversation);
            return (
              <button
                key={conversation.key}
                type="button"
                onClick={() => setActiveKey(conversation.key)}
                className="flex w-full items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-2.5 text-left transition active:scale-[0.99] dark:border-slate-800 dark:bg-slate-900"
              >
                {conversation.kind === "DIRECT" ? (
                  <Avatar fallback={conversation.name} size="md" isOnline={conversation.online} />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-50 text-primary-600 dark:bg-primary-950 dark:text-primary-300">
                    <Users className="h-5 w-5" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{conversation.name}</p>
                    {conversation.kind === "GROUP" ? <Badge variant="outline">{t("chat.group")}</Badge> : null}
                    {conversation.kind === "CLASS" ? <Badge variant="outline">{t("chat.class")}</Badge> : null}
                  </div>
                  <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                    {last?.pdfAttachment
                      ? `📎 ${last.pdfAttachment.name}`
                      : last?.lessonCall
                        ? `📞 ${t("chat.lessonCall")}: ${last.lessonCall.eventTitle}`
                        : last?.text ?? conversation.subtitle}
                  </p>
                </div>
                {last ? <span className="shrink-0 text-[9px] text-slate-400">{last.createdAt}</span> : null}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
