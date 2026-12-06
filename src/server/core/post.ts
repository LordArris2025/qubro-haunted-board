import { reddit } from '@devvit/web/server';
import { dayNumberOf } from '../../shared/dailyGenerator';
import { claimDailyPost, finishDailyPost, getDailyPostId, releaseDailyPost } from './store';

export type DailyPostResult = { created: boolean; postId: string | null };

/**
 * Create the post for one UTC day. Safe to call twice: the second caller
 * (cron plus a moderator click, say) gets the existing post instead of a duplicate.
 */
export async function createDailyPost(date: string, options: { force?: boolean } = {}): Promise<DailyPostResult> {
  // `force` is for moderators who deliberately want another post for the same day (testing, or after deleting the first).
  if (!options.force) {
    const existing = await getDailyPostId(date);
    if (existing) return { created: false, postId: existing };
    if (!(await claimDailyPost(date))) return { created: false, postId: null };
  }

  const n = dayNumberOf(date);
  try {
    const post = await reddit.submitCustomPost({
      title: `Qubro Haunted Board #${n} (${date})`,
      postData: { date },
      textFallback: {
        text: `Qubro Haunted Board, day #${n}. Same haunted board for everyone today: roll the dice, take ladders, dodge ghost hands, duel for treasure. Open this post in the Reddit app or on new Reddit to play. A new board arrives at 00:00 UTC.`,
      },
    });
    await finishDailyPost(date, post.id);
    return { created: true, postId: post.id };
  } catch (error) {
    if (!options.force) await releaseDailyPost(date); // let a retry try again
    throw error;
  }
}
