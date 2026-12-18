import React, { ReactNode } from 'react';
// Harness stub: signed in unless the test explicitly selects a guest.
export const AuthProvider = ({ children }: { children: ReactNode }) => <>{children}</>;
export const useAuth = () => ({
  user: (window as Window & { __makeGuest?: boolean }).__makeGuest
    ? null : { id: 'verify-user', email: 'verify@example.invalid' },
  loading: false,
  mode: 'sign-in' as const,
  error: null,
  setMode: () => {},
  clearError: () => {},
  signIn: async () => {},
  signUp: async () => true,
  signOut: async () => {},
});
