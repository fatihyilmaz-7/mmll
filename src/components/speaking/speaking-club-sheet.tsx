"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Award,
  ChevronDown,
  ChevronUp,
  LogOut,
  Mic,
  MicOff,
  Radio,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { usePlatformStore } from "@/stores/platform-store";
import { cn } from "@/lib/utils";
import type { SpeakingRoom } from "@/types/platform";

export function SpeakingClubSheet() {
  const { t } = useI18n();
  const open = usePlatformStore((state) => state.speakingSheetOpen);
  const setOpen = usePlatformStore((state) => state.setSpeakingSheetOpen);
  const rooms = usePlatformStore((state) => state.speakingRooms);
  const users = usePlatformStore((state) => state.users);
  const currentUser = usePlatformStore((state) => state.currentUser);
  const activeRoomId = usePlatformStore((state) => state.activeSpeakingRoomId);
  const joinRoom = usePlatformStore((state) => state.joinSpeakingRoom);
  const leaveRoom = usePlatformStore((state) => state.leaveSpeakingRoom);
  const isMicMuted = usePlatformStore((state) => state.isMicMuted);
  const toggleMic = usePlatformStore((state) => state.toggleMicMute);
  const reportSpam = usePlatformStore((state) => state.reportSpam);

  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [reportingUserId, setReportingUserId] = React.useState<string | null>(null);
  const [reason, setReason] = React.useState("disruptive");

  if (!open) return null;

  const activeRoom = rooms.find((room) => room.id === activeRoomId);
  const isStaff = currentUser.role === "TEACHER" || currentUser.role === "SUPER_ADMIN";
  const reasons = [
    { id: "disruptive", label: t("speaking.reasonDisruptive") },
    { id: "interrupting", label: t("speaking.reasonInterrupting") },
    { id: "rules", label: t("speaking.reasonRules") },
  ];

  const teachersOf = (room: SpeakingRoom) =>
    users.filter((user) => room.teacherIds.includes(user.id));

  const studentsOf = (room: SpeakingRoom) =>
    users.filter((user) => room.participantIds.includes(user.id) && user.role === "STUDENT");

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true">
      <button
        type="button"
        aria-label={t("common.close")}
        onClick={() => setOpen(false)}
        className="absolute inset-0 bg-slate-950/40"
      />

      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        transition={{ type: "spring", damping: 32, stiffness: 320 }}
        className="relative w-full h-[90vh] bg-white dark:bg-slate-900 rounded-t-[28px] border-t border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="pt-2.5 pb-1 flex justify-center">
          <div className="w-12 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        <div className="px-4 py-2.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Radio className="h-5 w-5 animate-pulse" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                {t("speaking.lobbyTitle")}
                <Badge variant="success">{t("speaking.liveAudio")}</Badge>
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{t("speaking.lobbySubtitle")}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 flex items-center justify-center"
            aria-label={t("common.close")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {activeRoom ? (
          <div className="mx-4 mt-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 dark:border-emerald-900 dark:bg-emerald-950/50 p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                {t("speaking.inRoom")}
              </span>
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{activeRoom.title}</p>
              <p className="text-[11px] text-emerald-800/80 dark:text-emerald-200/80 truncate">
                {t("speaking.topicLabel")}: {activeRoom.topic}
              </p>
            </div>
            <Button variant="danger" size="sm" onClick={leaveRoom} className="gap-1">
              <LogOut className="h-3.5 w-3.5" />
              {t("common.leave")}
            </Button>
          </div>
        ) : null}

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 pb-28">
          <p className="px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {t("speaking.allRooms", { count: rooms.length })}
          </p>

          {rooms.map((room) => {
            const joined = activeRoomId === room.id;
            const expanded = expandedId === room.id || joined;
            const teachers = teachersOf(room);
            const students = studentsOf(room);

            return (
              <Card
                key={room.id}
                className={cn(
                  "p-0 overflow-hidden transition-colors",
                  joined
                    ? "border-emerald-400 dark:border-emerald-700"
                    : "border-slate-200 dark:border-slate-800"
                )}
              >
                <button
                  type="button"
                  onClick={() => setExpandedId((current) => (current === room.id ? null : room.id))}
                  className="w-full text-left p-3.5 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {t("speaking.activeSpeakers", { count: room.activeUsersCount })}
                      </span>
                      {room.isRecordingActive ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 dark:bg-rose-950 px-2 py-0.5 text-[10px] font-mono font-bold text-rose-700 dark:text-rose-300 animate-pulse">
                          <Radio className="h-3 w-3" />
                          {t("speaking.recordingActive")}
                        </span>
                      ) : null}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{room.title}</h3>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      <span className="font-medium text-slate-600 dark:text-slate-300">
                        {t("speaking.topicLabel")}:
                      </span>{" "}
                      {room.topic}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {joined ? (
                      <Badge variant="success">{t("speaking.joined")}</Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant="accent"
                        onClick={(event) => {
                          event.stopPropagation();
                          joinRoom(room.id);
                        }}
                      >
                        {t("common.join")}
                      </Button>
                    )}
                    {expanded ? (
                      <ChevronUp className="h-4 w-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    )}
                  </div>
                </button>

                {expanded ? (
                  <div className="border-t border-slate-100 dark:border-slate-800 px-3.5 py-3 space-y-3">
                    <div>
                      <p className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        <Award className="h-3.5 w-3.5 text-amber-500" />
                        {t("speaking.teachers", { count: teachers.length })}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {teachers.length > 0 ? (
                          teachers.map((teacher) => (
                            <span
                              key={teacher.id}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200"
                            >
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-950 text-[9px] font-bold text-amber-700 dark:text-amber-300">
                                {teacher.name.slice(0, 2).toUpperCase()}
                              </span>
                              {teacher.name}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] italic text-slate-400">{t("speaking.noTeacher")}</span>
                        )}
                      </div>
                    </div>

                    {isStaff ? (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5">
                        <p className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          <span>{t("speaking.studentsInRoom", { count: students.length })}</span>
                          <span className="font-normal normal-case text-slate-400">
                            {t("speaking.privacyOn")}
                          </span>
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {students.map((student) => (
                            <span
                              key={student.id}
                              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300"
                            >
                              {student.name}
                            </span>
                          ))}
                          {students.length === 0 ? (
                            <span className="text-[11px] italic text-slate-400">
                              {t("speaking.noStudents")}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5">
                        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          {t("speaking.anonymousParticipants")}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {students.filter((student) => student.id !== currentUser.id).map((student, index) => (
                            <span
                              key={student.id}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300"
                            >
                              <ShieldAlert className="h-3 w-3 text-slate-400" />
                              {t("speaking.participantLabel", { index: index + 1 })}
                              <button
                                type="button"
                                onClick={() => setReportingUserId(student.id)}
                                className="text-amber-600 dark:text-amber-400 underline"
                              >
                                {t("common.report")}
                              </button>
                            </span>
                          ))}
                          {students.filter((student) => student.id !== currentUser.id).length === 0 ? (
                            <span className="text-[11px] italic text-slate-400">
                              {t("speaking.noOtherStudents")}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    )}

                    {reportingUserId ? (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40 p-3 space-y-2">
                        <p className="flex items-start gap-1.5 text-[11px] text-amber-800 dark:text-amber-200">
                          <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                          {t("speaking.reportHint")}
                        </p>
                        <div className="flex gap-1.5">
                          <select
                            value={reason}
                            onChange={(event) => setReason(event.target.value)}
                            className="min-w-0 flex-1 rounded-lg border border-amber-200 dark:border-amber-900 bg-white dark:bg-slate-900 px-2 py-1.5 text-[11px] text-slate-700 dark:text-slate-200"
                          >
                            {reasons.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.label}
                              </option>
                            ))}
                          </select>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => {
                              reportSpam(room.id, reportingUserId, reasons.find((r) => r.id === reason)?.label ?? reason);
                              setReportingUserId(null);
                            }}
                          >
                            {t("speaking.reportSubmit")}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setReportingUserId(null)}>
                            {t("common.cancel")}
                          </Button>
                        </div>
                      </div>
                    ) : null}

                    {isStaff && room.spamReports.length > 0 ? (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40 p-2.5">
                        <p className="mb-1 flex items-center gap-1 text-[10px] font-bold text-rose-700 dark:text-rose-300">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          {t("speaking.teacherInbox", { count: room.spamReports.length })}
                        </p>
                        {room.spamReports.map((report, index) => (
                          <p key={`${report.timestamp}-${index}`} className="text-[11px] text-rose-800/90 dark:text-rose-200/90">
                            • {report.reason} —{" "}
                            {new Date(report.timestamp).toLocaleTimeString("tr-TR", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>

        {/* Mic FAB — centered over the area occupied by the bottom navbar. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center z-50">
          <button
            type="button"
            onClick={toggleMic}
            disabled={!activeRoom}
            aria-pressed={!isMicMuted}
            title={activeRoom ? t("speaking.micHint") : t("speaking.joinFirst")}
            className={cn(
              "pointer-events-auto h-16 w-16 rounded-full flex items-center justify-center shadow-2xl transition-all active:scale-95",
              !activeRoom && "opacity-40 cursor-not-allowed",
              isMicMuted
                ? "bg-rose-600 text-white shadow-rose-600/40 ring-4 ring-rose-200 dark:ring-rose-950"
                : "bg-emerald-500 text-white shadow-emerald-500/40 ring-4 ring-emerald-200 dark:ring-emerald-950"
            )}
          >
            {isMicMuted ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
