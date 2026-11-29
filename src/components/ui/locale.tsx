"use client";

import { createContext, useContext } from "react";

export const UiLocaleContext = createContext({
  locale: "en",
  close: "Close",
  notifications: "Notifications",
});

export function useUiLocale() {
  return useContext(UiLocaleContext);
}
