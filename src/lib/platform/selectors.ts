import type { EventItem, GameResult, PlatformUser, SpeakingRoom } from "@/types/platform";

/** Audience resolution for the demo UI (mirrors the T-0070 service contract). */
export function isEventVisibleTo(user: PlatformUser, event: EventItem) {
  if (user.role === "SUPER_ADMIN") return true;

  const classMatch = event.allowedClassIds?.some((classId) => user.classIds.includes(classId)) ?? false;
  const studentMatch = event.allowedStudentIds?.includes(user.id) ?? false;

  if (user.role === "TEACHER") {
    return event.createdBy === user.id || classMatch;
  }

  return classMatch || studentMatch;
}

export function topSpeakingRooms(rooms: SpeakingRoom[], limit = 3) {
  return [...rooms].sort((a, b) => b.activeUsersCount - a.activeUsersCount).slice(0, limit);
}

export function gameStatsFor(results: GameResult[], userId: string) {
  const mine = results.filter((result) => result.studentId === userId);
  const totalQuestions = mine.reduce((sum, result) => sum + result.totalQuestions, 0);
  const totalCorrect = mine.reduce((sum, result) => sum + result.score, 0);

  return {
    attempts: mine.length,
    accuracy: totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0,
    totalMinutes: Math.round(mine.reduce((sum, result) => sum + result.durationSeconds, 0) / 60),
    mistakes: mine.flatMap((result) => result.mistakes),
    results: mine,
  };
}

/** Students a teacher may see: own classes plus explicitly created cross-class groups. */
export function visibleStudentsFor(user: PlatformUser, users: PlatformUser[]) {
  if (user.role === "SUPER_ADMIN") {
    return users.filter((candidate) => candidate.role === "STUDENT");
  }
  if (user.role === "TEACHER") {
    return users.filter(
      (candidate) =>
        candidate.role === "STUDENT" &&
        (candidate.classIds.some((classId) => user.classIds.includes(classId)) ||
          candidate.groupIds.some((groupId) => user.groupIds.includes(groupId)))
    );
  }
  return users.filter((candidate) => candidate.id === user.id);
}
