"use client";

import { create } from "zustand";
import {
  demoActivityLogs,
  demoClasses,
  demoEvents,
  demoGameResults,
  demoGames,
  demoGroups,
  demoMessages,
  demoSpeakingRooms,
  demoTeacherPermissions,
  demoUsers,
} from "@/data/demo";
import { sounds } from "@/lib/audio";
import type {
  ActivityEventType,
  ActivityLog,
  ChatMessage,
  ClassRoom,
  EventItem,
  GameDefinition,
  GameResult,
  PlatformGroup,
  PlatformUser,
  SpeakingRoom,
  TeacherPermissionConfig,
} from "@/types/platform";

export interface IncomingCall {
  callId: string;
  eventId: string;
  eventTitle: string;
  callerName: string;
}

export type MessageScope = "DIRECT" | "GROUP" | "CLASS";

interface PlatformState {
  currentUser: PlatformUser;
  users: PlatformUser[];
  classes: ClassRoom[];
  groups: PlatformGroup[];
  events: EventItem[];
  speakingRooms: SpeakingRoom[];
  gameResults: GameResult[];
  games: GameDefinition[];
  messages: ChatMessage[];
  activityLogs: ActivityLog[];
  teacherPermissions: Record<string, TeacherPermissionConfig>;

  // Mobile shell state
  speakingSheetOpen: boolean;
  activeSpeakingRoomId: string | null;
  isMicMuted: boolean;
  activeIncomingCall: IncomingCall | null;

  // Session
  setCurrentUser: (userId: string) => void;

  // Speaking club
  setSpeakingSheetOpen: (open: boolean) => void;
  joinSpeakingRoom: (roomId: string) => void;
  leaveSpeakingRoom: () => void;
  toggleMicMute: () => void;
  reportSpam: (roomId: string, reportedUserId: string, reason: string) => void;

  // Game space
  submitGameResult: (result: Omit<GameResult, "id" | "timestamp">) => void;

  // Chat
  sendChatMessage: (params: {
    scope: MessageScope;
    targetId: string;
    text?: string;
    pdf?: { name: string; url: string; size: string };
  }) => void;
  initiateLessonCall: (params: {
    scope: MessageScope;
    targetId: string;
    eventId: string;
  }) => void;
  joinActiveCall: () => void;
  dismissIncomingCall: () => void;

  // Events & profile
  createEvent: (event: Omit<EventItem, "id" | "createdBy">) => void;
  updateProfile: (patch: Partial<Pick<PlatformUser, "avatarUrl" | "targetLevel" | "targetLanguage" | "threeMonthGoal">>) => void;

  // Telemetry
  logActivity: (eventType: ActivityEventType, details: string, metadata?: Record<string, unknown>) => void;
}

function clockNow() {
  return new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
}

export const usePlatformStore = create<PlatformState>()((set, get) => ({
  currentUser: demoUsers[0],
  users: demoUsers,
  classes: demoClasses,
  groups: demoGroups,
  events: demoEvents,
  speakingRooms: demoSpeakingRooms,
  gameResults: demoGameResults,
  games: demoGames,
  messages: demoMessages,
  activityLogs: demoActivityLogs,
  teacherPermissions: demoTeacherPermissions,

  speakingSheetOpen: false,
  activeSpeakingRoomId: null,
  isMicMuted: true,
  activeIncomingCall: null,

  setCurrentUser: (userId) => {
    const user = get().users.find((candidate) => candidate.id === userId);
    if (!user) return;
    set({ currentUser: user, activeSpeakingRoomId: null, activeIncomingCall: null });
    get().logActivity("LOGIN", `${user.name} (${user.role}) demo oturumuna geçti.`);
  },

  setSpeakingSheetOpen: (open) => {
    set({ speakingSheetOpen: open });
    if (open) {
      sounds.playClick();
      get().logActivity("PAGE_VIEW", `${get().currentUser.name} Speaking Club lobisini açtı.`);
    }
  },

  joinSpeakingRoom: (roomId) => {
    const room = get().speakingRooms.find((candidate) => candidate.id === roomId);
    if (!room) return;
    const userId = get().currentUser.id;
    const alreadyIn = room.participantIds.includes(userId);

    sounds.playClick();
    set((state) => ({
      activeSpeakingRoomId: roomId,
      isMicMuted: true,
      speakingRooms: state.speakingRooms.map((candidate) =>
        candidate.id === roomId
          ? {
              ...candidate,
              activeUsersCount: candidate.activeUsersCount + (alreadyIn ? 0 : 1),
              participantIds: alreadyIn
                ? candidate.participantIds
                : [...candidate.participantIds, userId],
            }
          : candidate
      ),
    }));

    get().logActivity(
      "SPEAKING_JOIN",
      `${get().currentUser.name}, '${room.title}' odasına katıldı (mikrofon kapalı başladı).`,
      { roomId, topic: room.topic }
    );
  },

  leaveSpeakingRoom: () => {
    const roomId = get().activeSpeakingRoomId;
    if (!roomId) return;
    const room = get().speakingRooms.find((candidate) => candidate.id === roomId);
    const userId = get().currentUser.id;

    set((state) => ({
      activeSpeakingRoomId: null,
      speakingRooms: state.speakingRooms.map((candidate) =>
        candidate.id === roomId
          ? {
              ...candidate,
              activeUsersCount: Math.max(0, candidate.activeUsersCount - 1),
              participantIds: candidate.participantIds.filter((id) => id !== userId),
            }
          : candidate
      ),
    }));

    get().logActivity("SPEAKING_LEAVE", `${get().currentUser.name}, '${room?.title ?? "Ses Odası"}' odasından ayrıldı.`);
  },

  toggleMicMute: () => {
    const muted = !get().isMicMuted;
    sounds.playMicToggle(muted);
    set({ isMicMuted: muted });
    get().logActivity(
      "SPEAKING_MUTE_TOGGLE",
      `${get().currentUser.name} mikrofonunu ${muted ? "kapattı" : "açtı"}.`
    );
  },

  reportSpam: (roomId, reportedUserId, reason) => {
    const reported = get().users.find((candidate) => candidate.id === reportedUserId);
    const room = get().speakingRooms.find((candidate) => candidate.id === roomId);

    set((state) => ({
      speakingRooms: state.speakingRooms.map((candidate) =>
        candidate.id === roomId
          ? {
              ...candidate,
              // Spec: a spam report automatically starts a safety recording.
              isRecordingActive: true,
              spamReports: [
                ...candidate.spamReports,
                {
                  reportedUserId,
                  reportedByUserId: state.currentUser.id,
                  timestamp: new Date().toISOString(),
                  reason,
                },
              ],
            }
          : candidate
      ),
    }));

    get().logActivity(
      "SPAM_REPORTED",
      `SPAM: ${get().currentUser.name}, '${reported?.name ?? "anonim katılımcı"}' kullanıcısını bildirdi (${reason}).`,
      { roomId, reportedUserId, reason }
    );
    get().logActivity(
      "LESSON_RECORDING_STARTED",
      `Güvenlik kaydı başlatıldı: '${room?.title ?? "Ses Odası"}' odasında spam bildirimi alındı.`
    );
  },

  submitGameResult: (result) => {
    const entry: GameResult = {
      ...result,
      id: `result-${Date.now()}`,
      timestamp: new Date().toISOString(),
    };

    set((state) => ({ gameResults: [entry, ...state.gameResults] }));
    get().logActivity(
      "GAME_COMPLETED",
      `${result.studentName} ${result.topic} konusunda ${result.score}/${result.totalQuestions} yaptı (${result.durationSeconds} sn).`,
      {
        studentId: result.studentId,
        gameId: result.gameTitle,
        topic: result.topic,
        score: result.score,
        total: result.totalQuestions,
        mistakes: result.mistakes,
      }
    );
  },

  sendChatMessage: ({ scope, targetId, text, pdf }) => {
    const current = get().currentUser;
    const message: ChatMessage = {
      id: `msg-${Date.now()}`,
      senderId: current.id,
      senderName: current.name,
      senderRole: current.role,
      senderAvatarUrl: current.avatarUrl,
      receiverId: scope === "DIRECT" ? targetId : undefined,
      groupId: scope === "GROUP" ? targetId : undefined,
      classId: scope === "CLASS" ? targetId : undefined,
      text,
      pdfAttachment: pdf
        ? { id: `pdf-${Date.now()}`, name: pdf.name, url: pdf.url, size: pdf.size }
        : undefined,
      createdAt: clockNow(),
    };

    set((state) => ({ messages: [...state.messages, message] }));

    if (pdf) {
      get().logActivity("PDF_UPLOADED", `${current.name}, '${pdf.name}' PDF dosyasını paylaştı.`, {
        scope,
        targetId,
      });
    }
  },

  initiateLessonCall: ({ scope, targetId, eventId }) => {
    const current = get().currentUser;
    const event = get().events.find((candidate) => candidate.id === eventId);
    if (!event) return;

    sounds.playLessonCallChime();

    const message: ChatMessage = {
      id: `msg-${Date.now()}`,
      senderId: current.id,
      senderName: current.name,
      senderRole: current.role,
      senderAvatarUrl: current.avatarUrl,
      receiverId: scope === "DIRECT" ? targetId : undefined,
      groupId: scope === "GROUP" ? targetId : undefined,
      classId: scope === "CLASS" ? targetId : undefined,
      lessonCall: {
        eventId: event.id,
        eventTitle: event.title,
        topic: event.topic,
        delivery: event.delivery,
        isActive: true,
      },
      createdAt: clockNow(),
    };

    set((state) => ({
      messages: [...state.messages, message],
      // In the single-device demo, switching to a student role reveals the ring.
      activeIncomingCall: {
        callId: message.id,
        eventId: event.id,
        eventTitle: event.title,
        callerName: current.name,
      },
    }));

    get().logActivity(
      "LESSON_CALL_INITIATED",
      `${current.name}, '${event.title}' için ders çağrısı başlattı.`,
      { eventId: event.id, scope, targetId }
    );
  },

  joinActiveCall: () => {
    const call = get().activeIncomingCall;
    if (!call) return;
    const event = get().events.find((candidate) => candidate.id === call.eventId);

    if (event?.delivery === "SPEAKING_ROOM" && event.speakingRoomId) {
      get().joinSpeakingRoom(event.speakingRoomId);
      set({ speakingSheetOpen: true });
    }

    get().logActivity("LESSON_CALL_JOINED", `${get().currentUser.name}, '${call.eventTitle}' çağrısına katıldı.`, {
      eventId: call.eventId,
    });
    set({ activeIncomingCall: null });
  },

  dismissIncomingCall: () => set({ activeIncomingCall: null }),

  createEvent: (event) => {
    const current = get().currentUser;
    const created: EventItem = {
      ...event,
      id: `event-${Date.now()}`,
      createdBy: current.id,
    };
    set((state) => ({ events: [created, ...state.events] }));
    get().logActivity("EVENT_CREATED", `${current.name}, '${created.title}' etkinliğini oluşturdu.`, {
      eventId: created.id,
      topic: created.topic,
      delivery: created.delivery,
    });
  },

  updateProfile: (patch) => {
    const current = get().currentUser;
    const updated = { ...current, ...patch };
    set((state) => ({
      currentUser: updated,
      users: state.users.map((user) => (user.id === current.id ? updated : user)),
    }));
    get().logActivity("PROFILE_UPDATED", `${current.name} profil hedeflerini güncelledi.`, {
      ...patch,
    });
  },

  logActivity: (eventType, details, metadata) => {
    const current = get().currentUser;
    const log: ActivityLog = {
      id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: current.id,
      userName: current.name,
      userRole: current.role,
      eventType,
      details,
      metadata,
      timestamp: new Date().toISOString(),
    };
    set((state) => ({ activityLogs: [log, ...state.activityLogs].slice(0, 300) }));
  },
}));
