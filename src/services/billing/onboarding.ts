import "@tanstack/react-start/server-only";

import {
  ONBOARDING_EMAIL_DELIVERY_STATUS,
  OnboardingEmailDeliveryRepository,
} from "@/lib/db/repositories/onboarding-email-delivery.repository";
import { UserRepository } from "@/lib/db/repositories/user.repository";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { emailService, resolveEmailDeliveryMode } from "@/services/email";
import { getURL } from "@/utils/helpers";

const AUTH_USER_LOOKUP_PAGE_SIZE = 1000;
const AUTH_USER_LOOKUP_MAX_PAGES = 50;

const upsertPublicUserFromAuthUser = async (
  user: {
    email?: string | null;
    id: string;
    user_metadata?: Record<string, unknown>;
  },
  fallbackEmail: string,
) => {
  const email = user.email?.trim() || fallbackEmail.trim();

  if (!email) {
    throw new Error(`Supabase auth user ${user.id} is missing an email.`);
  }

  return UserRepository.upsert({
    id: user.id,
    avatarUrl:
      typeof user.user_metadata?.avatar_url === "string"
        ? user.user_metadata.avatar_url
        : null,
    email,
    fullName:
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : null,
  });
};

const findAuthUserByEmail = async (email: string) => {
  const admin = createSupabaseAdminClient();
  const normalizedEmail = email.toLowerCase();

  for (let page = 1; page <= AUTH_USER_LOOKUP_MAX_PAGES; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: AUTH_USER_LOOKUP_PAGE_SIZE,
    });

    if (error) {
      throw error;
    }

    const users = data.users ?? [];
    const existingUser = users.find(
      (user) => user.email?.toLowerCase() === normalizedEmail,
    );

    if (existingUser) {
      return existingUser;
    }

    if (users.length < AUTH_USER_LOOKUP_PAGE_SIZE) {
      return null;
    }
  }

  throw new Error(
    `Supabase auth user lookup exceeded ${AUTH_USER_LOOKUP_MAX_PAGES} pages.`,
  );
};

export const findOrCreateGuestCheckoutUser = async (email: string) => {
  const existingUser = await findAuthUserByEmail(email);

  if (existingUser) {
    await upsertPublicUserFromAuthUser(existingUser, email);
    return existingUser.id;
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: false,
  });

  if (error) {
    const racedUser = await findAuthUserByEmail(email);
    if (!racedUser) throw error;
    await upsertPublicUserFromAuthUser(racedUser, email);
    return racedUser.id;
  }

  if (!data.user) {
    throw new Error("Supabase user creation returned no user.");
  }

  await upsertPublicUserFromAuthUser(data.user, email);
  return data.user.id;
};

export const sendCheckoutOnboardingEmail = async ({
  checkoutSessionId,
  email,
  e2eRunId,
}: {
  checkoutSessionId: string;
  email: string;
  e2eRunId?: string;
}) => {
  const delivery = await OnboardingEmailDeliveryRepository.findOrCreatePending({
    checkoutSessionId,
    deliveryMode: resolveEmailDeliveryMode(),
    e2eRunId,
    email,
    idempotencyKey:
      OnboardingEmailDeliveryRepository.idempotencyKey(checkoutSessionId),
  });

  if (delivery.status === ONBOARDING_EMAIL_DELIVERY_STATUS.sent) {
    return;
  }

  let passwordSetupLink = delivery.passwordSetupLink;

  if (!passwordSetupLink) {
    const generatedLink = await generatePasswordSetupLink(email);
    const updated =
      await OnboardingEmailDeliveryRepository.storePasswordSetupLinkIfMissing(
        checkoutSessionId,
        generatedLink,
      );
    passwordSetupLink = updated.passwordSetupLink;
  }

  if (!passwordSetupLink) {
    throw new Error("Onboarding email setup link is missing.");
  }

  const sending =
    await OnboardingEmailDeliveryRepository.claimForSending(checkoutSessionId);

  if (!sending) {
    const current =
      await OnboardingEmailDeliveryRepository.findByCheckoutSessionId(
        checkoutSessionId,
      );

    if (current?.status === ONBOARDING_EMAIL_DELIVERY_STATUS.sent) {
      return;
    }

    if (current?.status === ONBOARDING_EMAIL_DELIVERY_STATUS.sending) {
      throw new Error("Onboarding email delivery is already sending.");
    }

    throw new Error("Onboarding email delivery could not be claimed.");
  }

  const emailResult = await emailService.sendOnboardingEmail({
    checkoutSessionId,
    e2eRunId: sending.e2eRunId ?? undefined,
    idempotencyKey: sending.idempotencyKey,
    passwordSetupLink,
    to: email,
  });

  if (!emailResult.success) {
    await OnboardingEmailDeliveryRepository.markFailed(
      checkoutSessionId,
      emailResult.error ?? "Failed to send onboarding email.",
    );
    throw new Error(emailResult.error ?? "Failed to send onboarding email.");
  }

  await OnboardingEmailDeliveryRepository.markSent({
    checkoutSessionId,
    providerMessageId: emailResult.messageId ?? null,
  });
};

export const generatePasswordSetupLink = async (email: string) => {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.auth.admin.generateLink({
    email,
    options: {
      redirectTo: getURL("/auth/reset-password"),
    },
    type: "recovery",
  });

  if (error) {
    throw error;
  }

  const passwordSetupLink = data.properties?.action_link;

  if (!passwordSetupLink) {
    throw new Error("Supabase recovery link response is missing action_link.");
  }

  return passwordSetupLink;
};
