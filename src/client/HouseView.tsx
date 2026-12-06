import { useEffect, useRef, useState } from 'react';
import type { DailyBoard } from '../shared/types';
import type { HouseScene } from './scene3d';
import { THEME_NAMES } from './themes';
import type { EffectPing } from './useGame';

type Props = {
  board: DailyBoard;
  pos: number;
  effect: EffectPing | null;
  reduceMotion: boolean;
  /** Called when 3D cannot run (no WebGL, import failure, or too slow). The game continues in 2D. */
  onUnavailable: (reason: string) => void;
};

export function HouseView({ board, pos, effect, reduceMotion, onUnavailable }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<HouseScene | null>(null);
  const [ready, setReady] = useState(false);
  const unavailable = useRef(onUnavailable);
  useEffect(() => {
    unavailable.current = onUnavailable;
  });
  const startPos = useRef(pos);

  // Create the scene once. Three.js is loaded on demand so the 2D game never waits for it.
  useEffect(() => {
    let cancelled = false;
    let scene: HouseScene | null = null;
    const canvas = canvasRef.current;
    if (!canvas) return;
    import('./scene3d')
      .then((m) => {
        if (cancelled) return;
        try {
          scene = m.createHouseScene(canvas, board, { reduceMotion, onSlow: () => unavailable.current('The 3D view was slow, so Low-GFX mode is on. Tap Low-GFX to try 3D again.') });
          scene.setPos(startPos.current);
          sceneRef.current = scene;
          setReady(true);
        } catch (e) {
          console.warn('3D unavailable', e);
          unavailable.current('3D is not available here, so Low-GFX mode is on.');
        }
      })
      .catch((e) => {
        console.warn('3D failed to load', e);
        if (!cancelled) unavailable.current('3D could not load, so Low-GFX mode is on.');
      });
    return () => {
      cancelled = true;
      sceneRef.current = null;
      scene?.dispose();
    };
  }, [board, reduceMotion]);

  useEffect(() => {
    sceneRef.current?.setPos(pos);
  }, [pos, ready]);

  useEffect(() => {
    if (effect) sceneRef.current?.effect(effect.kind);
  }, [effect]);

  const floor = Math.min(8, Math.ceil(pos / 8));

  return (
    <div className="house" role="img" aria-label={`3D view of the haunted hallway, floor ${floor}. The board above shows the same position.`}>
      <canvas ref={canvasRef} />
      <span className="house-tag left">{`FLOOR ${floor} · ${THEME_NAMES[board.theme].toUpperCase()}`}</span>
      <span className="house-tag right">{`TILE ${pos} / 64`}</span>
    </div>
  );
}
