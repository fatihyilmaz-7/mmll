import { create } from "zustand";
import { UserRole } from "@/types/database.types";

export interface UserSession {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  roles: UserRole[];
}

interface AuthState {
  user: UserSession | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setUser: (user: UserSession | null) => void;
  setLoading: (isLoading: boolean) => void;
  hasRole: (role: UserRole) => boolean;
  isTeacher: () => boolean;
  isSuperAdmin: () => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: {
    id: "usr_mock_01",
    email: "fatih@langroom.app",
    displayName: "Fatih Yılmaz",
    avatarUrl: null,
    roles: ["STUDENT", "TEACHER"],
  },
  isAuthenticated: true,
  isLoading: false,
  setUser: (user) => set({ user, isAuthenticated: !!user, isLoading: false }),
  setLoading: (isLoading) => set({ isLoading }),
  hasRole: (role) => {
    const user = get().user;
    return !!user && user.roles.includes(role);
  },
  isTeacher: () => get().hasRole("TEACHER"),
  isSuperAdmin: () => get().hasRole("SUPER_ADMIN"),
}));
