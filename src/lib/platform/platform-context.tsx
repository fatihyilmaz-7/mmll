"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";

export type PlatformRole = "STUDENT" | "TEACHER" | "SUPER_ADMIN";

export interface PlatformUser {
  id: string;
  email: string;
  name: string;
  roles: PlatformRole[];
  avatarUrl: string | null;
  targetLevel: string;
  targetLanguage: string;
  threeMonthGoal: string;
  streakDays: number;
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

export interface EventDTO {
  id: string;
  title: string;
  description: string;
  topic: "GAME" | "FILM" | "SPEAKING_CLUB" | "LESSON";
  delivery: "INTERNAL_GAME" | "SPEAKING_ROOM" | "GOOGLE_MEET";
  targetLink: string;
  coverImageUrl: string | null;
  startsAt: string;
  createdBy: string;
  creatorName: string;
  audienceScope: string;
  audienceClassId: string | null;
  audienceGroupId: string | null;
  audienceStudentIds: string[];
  homework: { title: string; pdfUrl: string | null; pdfName: string | null } | null;
  attended: boolean;
}

export interface GameResultDTO {
  id: string;
  userId: string;
  userName: string;
  gameSlug: string;
  gameTitle: string;
  topic: string;
  score: number;
  totalQuestions: number;
  accuracyPct: number;
  durationSeconds: number;
  mistakes: string[];
  summaryText: string;
  createdAt: string;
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
  isOnline: boolean;
  lastSeenAt: string;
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
  myGameResults: GameResultDTO[];
  staffGameResults: GameResultDTO[];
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

  const refresh = React.useCallback(async () => {
    if (isAuthPage) return;
    try {
      const res = await fetch("/api/platform/state", { cache: "no-store" });
      if (res.status === 401) {
        setData(null);
        router.replace("/login");
        return;
      }
      if (res.ok) {
        const snapshot = (await res.json()) as PlatformSnapshot;
        setData(snapshot);
      }
    } catch {
      // Transient network error ignored on background poll
    } finally {
      setLoading(false);
    }
  }, [isAuthPage, router]);

  React.useEffect(() => {
    if (isAuthPage) {
      setLoading(false);
      return;
    }
    void refresh();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    }, 3500);
    return () => window.clearInterval(interval);
  }, [isAuthPage, refresh]);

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
