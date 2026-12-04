"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export type PlatformRole = "STUDENT" | "TEACHER" | "SUPER_ADMIN";

export interface PlatformUser {
  id: string;
  email: string;
  name: string;
  roles: PlatformRole[];
  avatarUrl: string | null;
  targetLevel: string;
  currentLevel: string;
  targetLanguage: string;
  threeMonthGoal: string;
  streakDays: number;
  xpPoints: number;
  status: string;
}

export interface TeacherPermissionDTO {
  profileName: string;
  canViewGameMetrics: boolean;
  canViewSpeakingStats: boolean;
  canViewErrorDetails: boolean;
  canSendPdf: boolean;
  canStartLessonCall: boolean;
  maxStudentsVisible: number;
  metricsWindowDays: number;
}

export interface SpeakingRoomDTO {
  id: string;
  title: string;
  topic: string;
  level: string;
  meetingUrl: string | null;
  meetingPasscode: string | null;
  createdBy?: string;
  isRecordingActive: boolean;
  activeCount: number;
  teachers: Array<{ id: string; name: string; avatarUrl: string | null; isMuted: boolean }>;
  participants: Array<{ id: string; label: string; isMe: boolean; isMuted: boolean }>;
  spamReports: Array<{
    id: string;
    reporterName: string;
    targetName: string;
    reason: string;
    createdAt: string;
  }>;
}

export interface HomeworkSubmissionDTO {
  id: string;
  studentId: string;
  studentName: string;
  answerText: string;
  attachmentUrl: string | null;
  attachmentName: string | null;
  grade: number | null;
  teacherFeedback: string | null;
  submittedAt: string;
}

export interface EventDTO {
  id: string;
  title: string;
  description: string;
  topic: "GAME" | "FILM" | "SPEAKING_CLUB" | "LESSON";
  delivery: "INTERNAL_GAME" | "SPEAKING_ROOM" | "GOOGLE_MEET";
  targetLink: string;
  meetingPasscode?: string | null;
  coverImageUrl: string | null;
  startsAt: string;
  status: "draft" | "scheduled" | "live" | "ended" | "cancelled" | string;
  createdBy: string;
  creatorName: string;
  audienceScope: string;
  audienceClassId: string | null;
  audienceGroupId: string | null;
  audienceStudentIds: string[];
  homework: { title: string; pdfUrl: string | null; pdfName: string | null } | null;
  submissions: HomeworkSubmissionDTO[];
  participantCount: number;
  attended: boolean;
  canManage: boolean;
}

export interface GameResultDTO {
  id: string;
  userId: string;
  userName: string;
  gameSlug: string;
  gameTitle: string;
  topic: string;
  cefrLevel?: string;
  score: number;
  totalQuestions: number;
  accuracyPct: number;
  durationSeconds: number;
  mistakes: string[];
  summaryText: string;
  createdAt: string;
}

export interface VocabularyItemDTO {
  word: string;
  translation: string;
  exampleSentence: string;
  cefrLevel: string;
  masteryScore: number;
  reviewCount: number;
  nextReviewAt: string;
}

export interface CompletedLessonDTO {
  lessonSlug: string;
  cefrLevel: string;
  score: number;
  maxScore: number;
  completedAt: string;
}

export interface ConversationDTO {
  key: string;
  scope: "DIRECT" | "CLASS" | "GROUP";
  targetId: string;
  name: string;
  subtitle: string;
  avatarUrl: string | null;
  isOnline: boolean;
  lastMessage: string | null;
  lastAt: string | null;
}

export interface IncomingCallDTO {
  id: string;
  eventId: string;
  eventTitle: string;
  callerName: string;
  delivery: string;
  targetLink: string;
  expiresAt: string;
}

export interface ClassDTO {
  id: string;
  name: string;
  level: string;
  description: string;
  createdBy: string;
  teacherIds: string[];
  studentIds: string[];
}

export interface GroupDTO {
  id: string;
  name: string;
  createdBy: string;
  memberIds: string[];
}

export interface PersonSummaryDTO {
  id: string;
  email: string;
  name: string;
  roles: string[];
  avatarUrl: string | null;
  targetLevel: string;
  currentLevel?: string;
  xpPoints?: number;
  streakDays?: number;
  isOnline: boolean;
  lastSeenAt: string;
}

export interface LeaderboardStudentDTO {
  id: string;
  name: string;
  avatarUrl: string | null;
  xpPoints: number;
  currentLevel: string;
  targetLevel: string;
}

export interface PlatformSnapshot {
  user: PlatformUser;
  permissions: TeacherPermissionDTO;
  speakingRooms: SpeakingRoomDTO[];
  activeSpeakingRoomId: string | null;
  myMicMuted: boolean;
  events: EventDTO[];
  classes: ClassDTO[];
  groups: GroupDTO[];
  teachers: PersonSummaryDTO[];
  visibleStudents: PersonSummaryDTO[];
  studentLeaderboard: LeaderboardStudentDTO[];
  myGameResults: GameResultDTO[];
  staffGameResults: GameResultDTO[];
  vocabulary: VocabularyItemDTO[];
  completedLessons: CompletedLessonDTO[];
  conversations: ConversationDTO[];
  incomingCall: IncomingCallDTO | null;
  recentLogs: Array<{ id: string; event_type: string; details: string; created_at: string }>;
}

interface PlatformContextValue {
  data: PlatformSnapshot | null;
  loading: boolean;
  speakingSheetOpen: boolean;
  setSpeakingSheetOpen: (open: boolean) => void;
  preJoinMicMuted: boolean;
  setPreJoinMicMuted: (muted: boolean) => void;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
  isStaff: boolean;
  isTeacher: boolean;
  isSuperAdmin: boolean;
}

const PlatformContext = React.createContext<PlatformContextValue | null>(null);

const AUTH_ROUTES = ["/login", "/register", "/auth"];

export function PlatformProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isAuthPage = AUTH_ROUTES.some((prefix) => pathname.startsWith(prefix));

  const [data, setData] = React.useState<PlatformSnapshot | null>(null);
  const [loading, setLoading] = React.useState(!isAuthPage);
  const [speakingSheetOpen, setSpeakingSheetOpen] = React.useState(false);
  const [preJoinMicMuted, setPreJoinMicMuted] = React.useState(true);

  const inFlightRef = React.useRef(false);
  const pendingRef = React.useRef(false);
  const debounceTimerRef = React.useRef<number | null>(null);

  const refresh = React.useCallback(async () => {
    if (isAuthPage) return;
    if (inFlightRef.current) {
      pendingRef.current = true;
      return;
    }
    inFlightRef.current = true;
    try {
      const res = await fetch("/api/platform/state", { cache: "no-store" });
      if (res.status === 401 || res.status === 503) {
        setData(null);
        router.replace("/login");
        return;
      }
      if (res.ok) {
        const snapshot = (await res.json()) as PlatformSnapshot;
        setData(snapshot);
      }
    } catch {
      // Transient network error ignored
    } finally {
      inFlightRef.current = false;
      setLoading(false);
      if (pendingRef.current) {
        pendingRef.current = false;
        window.setTimeout(() => void refresh(), 250);
      }
    }
  }, [isAuthPage, router]);

  const scheduleRefresh = React.useCallback(
    (delayMs = 800) => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        void refresh();
      }, delayMs);
    },
    [refresh]
  );

  // Initial fetch + debounced Supabase Realtime sync + calm 30s fallback + tab-focus refresh
  React.useEffect(() => {
    if (isAuthPage) {
      setLoading(false);
      return;
    }

    void refresh();

    let cleanupRealtime: (() => void) | undefined;
    try {
      if (isSupabaseConfigured()) {
        const supabase = createClient();
        const channel = supabase
          .channel("langroom-live-sync")
          .on("postgres_changes", { event: "*", schema: "public", table: "speaking_rooms" }, () => {
            scheduleRefresh(600);
          })
          .on("postgres_changes", { event: "*", schema: "public", table: "events" }, () => {
            scheduleRefresh(600);
          })
          .on("postgres_changes", { event: "*", schema: "public", table: "lesson_calls" }, () => {
            scheduleRefresh(300);
          })
          .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" }, () => {
            scheduleRefresh(1500);
          })
          .subscribe();

        cleanupRealtime = () => {
          void supabase.removeChannel(channel);
        };
      }
    } catch {
      // Realtime optional fallback
    }

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        scheduleRefresh(400);
      }
    };
    window.addEventListener("focus", onVisibilityOrFocus);
    document.addEventListener("visibilitychange", onVisibilityOrFocus);

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    }, 30_000);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onVisibilityOrFocus);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      cleanupRealtime?.();
    };
  }, [isAuthPage, refresh, scheduleRefresh]);

  const logout = React.useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    setData(null);
    setSpeakingSheetOpen(false);
    window.location.href = "/login";
  }, []);

  const roles = data?.user.roles || [];
  const isSuperAdmin = roles.includes("SUPER_ADMIN");
  const isTeacher = roles.includes("TEACHER");
  const isStaff = isTeacher || isSuperAdmin;

  return (
    <PlatformContext.Provider
      value={{
        data,
        loading,
        speakingSheetOpen,
        setSpeakingSheetOpen,
        preJoinMicMuted,
        setPreJoinMicMuted,
        refresh,
        logout,
        isStaff,
        isTeacher,
        isSuperAdmin,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
}

export function usePlatform(): PlatformContextValue {
  const ctx = React.useContext(PlatformContext);
  if (!ctx) {
    throw new Error("usePlatform must be used within PlatformProvider");
  }
  return ctx;
}
