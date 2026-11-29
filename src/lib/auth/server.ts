import '@tanstack/react-start/server-only';
import { hasServerAccounts } from '@/lib/supabase/available.server';
import { fetchAuthenticatedUserStatus } from '@/services/user/service';

export async function getUserPurchaseStatus(): Promise<{
  authenticated: boolean;
  hasPurchase: boolean;
} | null> {
  if (!hasServerAccounts()) return null;
  try {
    const userStatus = await fetchAuthenticatedUserStatus();

    if (!userStatus) {
      return null;
    }

    return {
      authenticated: true,
      hasPurchase: userStatus.hasPurchase,
    };
  } catch (error) {
    console.error('Failed to check user purchase:', error);
    return null;
  }
}
