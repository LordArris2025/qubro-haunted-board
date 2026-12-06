import type { ThemeId } from '../shared/types';

/** Kept apart from scene3d.ts so reading a theme name never pulls Three.js into the main bundle. */
export const THEME_NAMES: Record<ThemeId, string> = {
  'stair-shadows': 'Stair Shadows',
  'attic-haunt': 'Attic Haunt',
  'cellar-claws': 'Cellar Claws',
};
