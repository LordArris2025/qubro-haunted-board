import { Hono } from 'hono';
import { createDailyPost } from '../core/post';
import { todayUtc } from '../core/time';

export const scheduler = new Hono();

/** Runs from the cron entry in devvit.json (`0 0 * * *`). Idempotent, so a repeat run does nothing. */
scheduler.post('/daily-post', async (c) => {
  try {
    const result = await createDailyPost(todayUtc());
    return c.json({ status: 'ok', created: result.created, postId: result.postId }, 200);
  } catch (error) {
    console.error(`Daily post failed: ${error}`);
    return c.json({ status: 'error', message: 'Failed to create the daily post' }, 500);
  }
});
