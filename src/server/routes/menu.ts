import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { createDailyPost } from '../core/post';
import { todayUtc } from '../core/time';

export const menu = new Hono();

menu.post('/post-create', async (c) => {
  try {
    const result = await createDailyPost(todayUtc());
    if (!result.created) {
      return c.json<UiResponse>({ showToast: "Today's post already exists." }, 200);
    }
    return c.json<UiResponse>({ navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${result.postId}` }, 200);
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>({ showToast: 'Failed to create post' }, 400);
  }
});

// Moderator-only escape hatch: always makes a new post for today (the normal item makes one per day).
menu.post('/post-create-new', async (c) => {
  try {
    const result = await createDailyPost(todayUtc(), { force: true });
    return c.json<UiResponse>({ navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${result.postId}` }, 200);
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>({ showToast: 'Failed to create post' }, 400);
  }
});
