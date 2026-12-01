/**
 * UI-facing domain types for the mobile platform skeleton.
 *
 * These types mirror the database schema (see docs/ERD.md) closely enough that
 * the demo store can later be swapped for API calls without touching the views.
 */

export type UserRole = "STUDENT" | "TEACHER" | "SUPER_ADMIN";

export type CefrLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

/** Event category — drives the mandatory default SVG cover. */
export type EventTopic = "GAME" | "FILM" | "SPEAKING_CLUB" | "LESSON";

/** How the event is delivered when the student taps "join". */
export type EventDelivery = "IN_APP_GAME" | "SPEAKING_ROOM" | "GOOGLE_MEET";

export interface PlatformUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl: string | null;
  targetLanguage: string;
  targetLevel: CefrLevel;
  threeMonthGoal: string;
  classIds: string[];
  groupIds: string[];
  isOnline: boolean;
}

export interface ClassRoom {
  id: string;
  name: string;
  level: string;
  teacherIds: string[];
  studentIds: string[];
  createdAt: string;
}

export interface PlatformGroup {
  id: string;
  name: string;
  createdBy: string;
  studentIds: string[];
  eventId?: string;
}

export interface PdfAttachment {
  id: string;
  name: string;
  url: string;
  size: string;
}

export interface EventItem {
  id: string;
  title: string;
  topic: EventTopic;
  delivery: EventDelivery;
  description: string;
  /** Optional custom cover; when absent the topic SVG is used. */
  coverImage?: string | null;
  meetLink?: string;
  gameId?: string;
  speakingRoomId?: string;
  allowedClassIds?: string[];
  allowedStudentIds?: string[];
  createdBy: string;
  startTime: string;
  homework?: PdfAttachment;
}

export interface SpamReport {
  reportedUserId: string;
  reportedByUserId: string;
  timestamp: string;
  reason: string;
}

export interface SpeakingRoom {
  id: string;
  title: string;
  topic: string;
  activeUsersCount: number;
  teacherIds: string[];
  participantIds: string[];
  isRecordingActive: boolean;
  spamReports: SpamReport[];
}

export interface GameResult {
  id: string;
  studentId: string;
  studentName: string;
  gameTitle: string;
  topic: string;
  score: number;
  totalQuestions: number;
  durationSeconds: number;
  mistakes: string[];
  timestamp: string;
}

export interface LessonCall {
  eventId: string;
  eventTitle: string;
  topic: EventTopic;
  delivery: EventDelivery;
  isActive: boolean;
}

export type ChatScope = "DIRECT" | "GROUP" | "CLASS";

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  senderAvatarUrl: string | null;
  receiverId?: string;
  groupId?: string;
  classId?: string;
  text?: string;
  pdfAttachment?: PdfAttachment;
  lessonCall?: LessonCall;
  createdAt: string;
}

export type ActivityEventType =
  | "PAGE_VIEW"
  | "LOGIN"
  | "LOGOUT"
  | "GAME_COMPLETED"
  | "SPEAKING_JOIN"
  | "SPEAKING_LEAVE"
  | "SPEAKING_MUTE_TOGGLE"
  | "SPAM_REPORTED"
  | "LESSON_RECORDING_STARTED"
  | "LESSON_CALL_INITIATED"
  | "LESSON_CALL_JOINED"
  | "PDF_UPLOADED"
  | "EVENT_CREATED"
  | "CLASS_CREATED"
  | "PROFILE_UPDATED";

export interface ActivityLog {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  eventType: ActivityEventType;
  details: string;
  metadata?: Record<string, unknown>;
  timestamp: string;
}

export interface TeacherPermissionConfig {
  teacherId: string;
  canViewAllMetrics: boolean;
  maxStudentMetricsLimit: number;
  canCreateCrossClassEvents: boolean;
  canExportReports: boolean;
}

export interface GameDefinition {
  id: string;
  title: string;
  topic: string;
  description: string;
  level: CefrLevel;
  icon: "match" | "quiz" | "sentence" | "listening" | "spelling";
  accent: "primary" | "accent" | "warning" | "danger" | "indigo";
}

export interface GameQuestion {
  prompt: string;
  options: string[];
  answerIndex: number;
  vocabulary: string;
}
