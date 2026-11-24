import { create } from "zustand";

export interface LessonCallAlert {
  callId: string;
  eventId: string;
  eventTitle: string;
  teacherName: string;
  teacherAvatarUrl?: string;
  ringingStartedAt: string;
}

interface CallState {
  incomingCall: LessonCallAlert | null;
  isRinging: boolean;
  setIncomingCall: (call: LessonCallAlert | null) => void;
  dismissCall: () => void;
}

export const useCallStore = create<CallState>((set) => ({
  incomingCall: null,
  isRinging: false,
  setIncomingCall: (call) => set({ incomingCall: call, isRinging: !!call }),
  dismissCall: () => set({ incomingCall: null, isRinging: false }),
}));
