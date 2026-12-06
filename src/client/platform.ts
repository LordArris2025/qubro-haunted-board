// Thin, safe wrappers around @devvit/web/client. Outside Reddit (local preview,
// screenshots) `devvit` does not exist, so every call is guarded and falls back.

import { context, navigateTo, requestExpandedMode, showLoginPrompt, showToast } from '@devvit/web/client';

export function inDevvit(): boolean {
  return Boolean((globalThis as { devvit?: unknown }).devvit);
}

export function currentUsername(): string | null {
  try {
    return context?.username ?? null;
  } catch {
    return null;
  }
}

/** Open the expanded game from the inline splash. Must be called from a real click. */
export function openGame(event: MouseEvent): void {
  if (inDevvit()) {
    try {
      requestExpandedMode(event, 'game');
      return;
    } catch (e) {
      console.error('requestExpandedMode failed', e);
    }
  }
  window.location.href = 'game.html'; // local preview only
}

export function toast(text: string): void {
  try {
    if (inDevvit()) {
      showToast(text);
      return;
    }
  } catch {
    // fall through
  }
  console.info(`[toast] ${text}`);
}

export function promptLogin(): void {
  try {
    if (inDevvit()) {
      showLoginPrompt();
      return;
    }
  } catch {
    // fall through
  }
  toast('Log in to Reddit to join the leaderboard.');
}

export function openUrl(url: string): void {
  try {
    if (inDevvit()) {
      navigateTo(url);
      return;
    }
  } catch {
    // fall through
  }
  window.open(url, '_blank', 'noopener');
}

/** Copy text. Clipboard API first, a hidden textarea as the fallback inside restrictive iframes. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // fall back below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/** localStorage can throw or be empty (private windows, blocked storage). Never rely on it. */
export function readPref(name: string): string | null {
  try {
    return localStorage.getItem(`qubro:${name}`);
  } catch {
    return null;
  }
}

export function writePref(name: string, value: string): void {
  try {
    localStorage.setItem(`qubro:${name}`, value);
  } catch {
    // ignore
  }
}

export function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}
