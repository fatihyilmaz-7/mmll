import { create } from "zustand";

export interface SpeakingParticipant {
  id: string;
  alias: string;
  isTeacher: boolean;
  isSpeaking: boolean;
  isMuted: boolean;
  avatarUrl?: string;
}

interface SpeakingState {
  activeRoomId: string | null;
  activeRoomTitle: string | null;
  isInRoom: boolean;
  isMuted: boolean;
  myAlias: string | null;
  speakingSeconds: number;
  participants: SpeakingParticipant[];
  enterRoom: (roomId: string, title: string, alias: string) => void;
  leaveRoom: () => void;
  toggleMute: () => void;
  incrementSpeakingSeconds: (delta: number) => void;
  setParticipants: (participants: SpeakingParticipant[]) => void;
}

export const useSpeakingStore = create<SpeakingState>((set) => ({
  activeRoomId: null,
  activeRoomTitle: null,
  isInRoom: false,
  isMuted: true, // Default muted upon entering room (§8.1)
  myAlias: null,
  speakingSeconds: 0,
  participants: [],
  enterRoom: (roomId, title, alias) =>
    set({
      activeRoomId: roomId,
      activeRoomTitle: title,
      myAlias: alias,
      isInRoom: true,
      isMuted: true,
    }),
  leaveRoom: () =>
    set({
      activeRoomId: null,
      activeRoomTitle: null,
      myAlias: null,
      isInRoom: false,
      isMuted: true,
    }),
  toggleMute: () => set((state) => ({ isMuted: !state.isMuted })),
  incrementSpeakingSeconds: (delta) =>
    set((state) => ({ speakingSeconds: state.speakingSeconds + delta })),
  setParticipants: (participants) => set({ participants }),
}));
