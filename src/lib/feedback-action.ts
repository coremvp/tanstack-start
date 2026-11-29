import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

import type { Feedback, ActionResponse } from '@/components/feedback';

const rateDoc = createServerFn({ method: 'POST' })
  .validator(z.object({
    url: z.string(),
    feedback: z.object({ url: z.string(), opinion: z.enum(['good', 'bad']), message: z.string() }),
  }))
  .handler(async ({ data: { url, feedback } }): Promise<ActionResponse> => {
  // Log feedback for now - can be extended to create GitHub issues, store in DB, etc.
  console.log('Feedback received:', {
    url,
    opinion: feedback.opinion,
    message: feedback.message,
  });

  return {};
});

export function onRateAction(url: string, feedback: Feedback): Promise<ActionResponse> {
  return rateDoc({ data: { url, feedback } });
}
