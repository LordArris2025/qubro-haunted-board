import { Hono } from 'hono';
import type { OnAppInstallRequest, TriggerResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { createDailyPost } from '../core/post';
import { todayUtc } from '../core/time';

export const triggers = new Hono();

triggers.post('/on-app-install', async (c) => {
  try {
    const input = await c.req.json<OnAppInstallRequest>();
    const result = await createDailyPost(todayUtc());
    return c.json<TriggerResponse>(
      {
        status: 'success',
        message: result.created
          ? `Post ${result.postId} created in ${context.subredditName} (trigger: ${input.type})`
          : `Today's post already exists in ${context.subredditName}`,
      },
      200,
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<TriggerResponse>({ status: 'error', message: 'Failed to create post' }, 400);
  }
});
