"use client";

import * as React from "react";
import { FileText, Plus, Upload } from "lucide-react";
import { Button, Modal, useToast } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { usePlatformStore } from "@/stores/platform-store";
import { visibleStudentsFor } from "@/lib/platform/selectors";
import type { EventDelivery, EventTopic } from "@/types/platform";

type Audience = "CLASS" | "STUDENTS" | "GROUP";

const TOPICS: EventTopic[] = ["GAME", "FILM", "SPEAKING_CLUB", "LESSON"];
const DELIVERIES: EventDelivery[] = ["GOOGLE_MEET", "SPEAKING_ROOM", "IN_APP_GAME"];

export function EventCreateModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const { addToast } = useToast();

  const currentUser = usePlatformStore((state) => state.currentUser);
  const users = usePlatformStore((state) => state.users);
  const classes = usePlatformStore((state) => state.classes);
  const groups = usePlatformStore((state) => state.groups);
  const rooms = usePlatformStore((state) => state.speakingRooms);
  const games = usePlatformStore((state) => state.games);
  const createEvent = usePlatformStore((state) => state.createEvent);

  const myClasses =
    currentUser.role === "SUPER_ADMIN"
      ? classes
      : classes.filter((classRoom) => classRoom.teacherIds.includes(currentUser.id));
  const students = visibleStudentsFor(currentUser, users);
  const studentIds = students.map((student) => student.id);
  const myGroups =
    currentUser.role === "SUPER_ADMIN"
      ? groups
      : groups.filter(
          (group) =>
            group.createdBy === currentUser.id || group.studentIds.some((id) => studentIds.includes(id))
        );

  const [title, setTitle] = React.useState("");
  const [topic, setTopic] = React.useState<EventTopic>("LESSON");
  const [delivery, setDelivery] = React.useState<EventDelivery>("GOOGLE_MEET");
  const [meetLink, setMeetLink] = React.useState("");
  const [roomId, setRoomId] = React.useState(rooms[0]?.id ?? "");
  const [gameId, setGameId] = React.useState(games[0]?.id ?? "");
  const [startTime, setStartTime] = React.useState("Bugün 20:00");
  const [description, setDescription] = React.useState("");
  const [audience, setAudience] = React.useState<Audience>("CLASS");
  const [classId, setClassId] = React.useState(myClasses[0]?.id ?? "");
  const [selectedStudentIds, setSelectedStudentIds] = React.useState<string[]>([]);
  const [groupId, setGroupId] = React.useState(myGroups[0]?.id ?? "");
  const [pdfName, setPdfName] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const reset = () => {
    setTitle("");
    setDescription("");
    setMeetLink("");
    setStartTime("Bugün 20:00");
    setError(null);
    setPdfName(null);
    setSelectedStudentIds([]);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError(t("events.errorTitle"));
      return;
    }
    if (delivery === "GOOGLE_MEET") {
      try {
        const url = new URL(meetLink);
        if (!["http:", "https:"].includes(url.protocol)) throw new Error("protocol");
      } catch {
        setError(t("events.errorLink"));
        return;
      }
    }
    if (audience === "CLASS" && !classId) {
      setError(t("events.errorAudience"));
      return;
    }
    if (audience === "STUDENTS" && selectedStudentIds.length === 0) {
      setError(t("events.errorStudents"));
      return;
    }
    if (audience === "GROUP" && !groupId) {
      setError(t("events.errorGroup"));
      return;
    }

    const group = myGroups.find((candidate) => candidate.id === groupId);
    const allowedClassIds = audience === "CLASS" ? [classId] : undefined;
    const allowedStudentIds =
      audience === "STUDENTS"
        ? selectedStudentIds
        : audience === "GROUP"
          ? group?.studentIds
          : undefined;

    createEvent({
      title: title.trim(),
      topic,
      delivery,
      description: description.trim() || t("events.defaultDescription"),
      startTime,
      meetLink: delivery === "GOOGLE_MEET" ? meetLink : undefined,
      speakingRoomId: delivery === "SPEAKING_ROOM" ? roomId : undefined,
      gameId: delivery === "IN_APP_GAME" ? gameId : undefined,
      allowedClassIds,
      allowedStudentIds,
      homework: pdfName
        ? { id: `pdf-${Date.now()}`, name: pdfName, url: "#", size: "PDF" }
        : undefined,
    });

    addToast(t("events.createdToast"), "success", t("events.createdToastTitle"));
    reset();
    onClose();
  };

  return (
    <Modal isOpen={open} onClose={onClose} title={t("events.createTitle")} description={t("events.createSubtitle")}>
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <div>
          <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-200">
            {t("events.fieldTitle")}
          </label>
          <input
            required
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={t("events.fieldTitlePlaceholder")}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-primary-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>

        <div>
          <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-200">
            {t("events.fieldTopic")}
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            {TOPICS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setTopic(item)}
                className={`rounded-xl border px-2 py-2 text-[11px] font-bold transition ${
                  topic === item
                    ? "border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300"
                    : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                }`}
              >
                {t(`events.topic.${item}`)}
              </button>
            ))}
          </div>
          <p className="mt-1 text-[10px] text-slate-400">{t("events.topicHint")}</p>
        </div>

        <div>
          <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-200">
            {t("events.fieldDelivery")}
          </label>
          <select
            value={delivery}
            onChange={(event) => setDelivery(event.target.value as EventDelivery)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            {DELIVERIES.map((item) => (
              <option key={item} value={item}>
                {t(`events.delivery.${item}`)}
              </option>
            ))}
          </select>
        </div>

        {delivery === "GOOGLE_MEET" ? (
          <div>
            <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-200">
              {t("events.fieldLink")}
            </label>
            <input
              required
              type="url"
              value={meetLink}
              onChange={(event) => setMeetLink(event.target.value)}
              placeholder="https://meet.google.com/..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
        ) : null}

        {delivery === "SPEAKING_ROOM" ? (
          <div>
            <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-200">
              {t("events.fieldRoom")}
            </label>
            <select
              value={roomId}
              onChange={(event) => setRoomId(event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.title}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {delivery === "IN_APP_GAME" ? (
          <div>
            <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-200">
              {t("events.fieldGame")}
            </label>
            <select
              value={gameId}
              onChange={(event) => setGameId(event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {games.map((game) => (
                <option key={game.id} value={game.id}>
                  {game.title}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div>
          <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-200">
            {t("events.fieldStart")}
          </label>
          <input
            required
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>

        <div>
          <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-200">
            {t("events.fieldAudience")}
          </label>
          <div className="mb-1.5 grid grid-cols-3 gap-1.5">
            {(["CLASS", "STUDENTS", "GROUP"] as Audience[]).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setAudience(item)}
                className={`rounded-lg border px-1 py-1.5 text-[10px] font-semibold ${
                  audience === item
                    ? "border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300"
                    : "border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400"
                }`}
              >
                {t(`events.audience.${item}`)}
              </button>
            ))}
          </div>

          {audience === "CLASS" ? (
            <select
              value={classId}
              onChange={(event) => setClassId(event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {myClasses.map((classRoom) => (
                <option key={classRoom.id} value={classRoom.id}>
                  {classRoom.name} ({classRoom.studentIds.length})
                </option>
              ))}
            </select>
          ) : null}

          {audience === "GROUP" ? (
            <select
              value={groupId}
              onChange={(event) => setGroupId(event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {myGroups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name} ({group.studentIds.length})
                </option>
              ))}
            </select>
          ) : null}

          {audience === "STUDENTS" ? (
            <div className="max-h-32 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2 dark:border-slate-700">
              {students.map((student) => (
                <label key={student.id} className="flex items-center gap-2 text-[11px] text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={selectedStudentIds.includes(student.id)}
                    onChange={(event) =>
                      setSelectedStudentIds((current) =>
                        event.target.checked
                          ? [...current, student.id]
                          : current.filter((id) => id !== student.id)
                      )
                    }
                  />
                  <span>{student.name}</span>
                  <span className="text-slate-400">({student.targetLevel})</span>
                </label>
              ))}
            </div>
          ) : null}
          <p className="mt-1 text-[10px] text-slate-400">{t("events.audienceHint")}</p>
        </div>

        <div>
          <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-200">
            {t("events.fieldDescription")}
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={t("events.fieldDescriptionPlaceholder")}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>

        <div className="rounded-xl border border-dashed border-slate-300 p-2.5 dark:border-slate-700">
          <label className="mb-1 flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
            <Upload className="h-3.5 w-3.5" />
            {t("events.fieldHomework")}
          </label>
          <input
            type="file"
            accept="application/pdf"
            onChange={(event) => setPdfName(event.target.files?.[0]?.name ?? null)}
            className="block w-full text-[10px] text-slate-500 file:mr-2 file:rounded-lg file:border-0 file:bg-primary-50 file:px-2 file:py-1 file:text-[10px] file:font-semibold file:text-primary-700 dark:file:bg-primary-950 dark:file:text-primary-300"
          />
          {pdfName ? (
            <p className="mt-1 flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400">
              <FileText className="h-3 w-3" />
              {pdfName}
            </p>
          ) : null}
        </div>

        {error ? (
          <p role="alert" className="rounded-lg bg-red-50 px-2.5 py-2 text-[11px] font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
            {error}
          </p>
        ) : null}

        <div className="flex gap-2 pt-1">
          <Button type="button" variant="outline" className="flex-1" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" className="flex-1 gap-1">
            <Plus className="h-4 w-4" />
            {t("events.publish")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
