import "@tanstack/react-start/server-only";

import { createPolar } from "@polar-sh/sdk/2026-10";

import { getPolarEnvironment } from "@/config/payments";

// Lazy creation keeps Stripe-only projects independent of Polar credentials.
export const getPolar = () => {
  const accessToken = process.env.POLAR_ACCESS_TOKEN?.trim();
  if (!accessToken) throw new Error("Polar is not configured.");
  return createPolar({
    accessToken,
    environment: getPolarEnvironment(),
    timeout: 5,
  });
};
