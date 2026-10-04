import { create } from "zustand";

export type User = {
  id: string;
  fullName: string;
  email: string;
  role: string;
  tenantId?: string;
  department?: string | null;
  designation?: string | null;
  employeeCode?: string | null;
  employeeId?: string | null;
};

type AuthState = {
  accessToken: string | null;
  user: User | null;
  isAuthenticated: boolean;

  login: (token: string, user: User) => void;
  updateUser: (user: Partial<User>) => void;
  logout: () => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: localStorage.getItem("accessToken"),

  user: JSON.parse(localStorage.getItem("user") || "null"),

  isAuthenticated: !!localStorage.getItem("accessToken"),

  login: (token, user) => {
    localStorage.setItem("accessToken", token);
    localStorage.setItem("user", JSON.stringify(user));

    set({
      accessToken: token,
      user,
      isAuthenticated: true,
    });
  },

  updateUser: (partialUser) => {
    set((state) => {
      if (!state.user) return state;
      const updated = { ...state.user, ...partialUser };
      localStorage.setItem("user", JSON.stringify(updated));
      return { user: updated };
    });
  },

  logout: () => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("user");

    set({
      accessToken: null,
      user: null,
      isAuthenticated: false,
    });
  },
}));