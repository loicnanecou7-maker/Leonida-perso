import RAPIER from '@dimforge/rapier3d-compat';
import { Game } from './core/Game';
import { TouchControls } from './ui/TouchControls';

async function boot(): Promise<void> {
  // The compat build embeds the WASM; it must be initialised before any world exists.
  await RAPIER.init();
  const canvas = document.getElementById('game') as HTMLCanvasElement | null;
  if (!canvas) throw new Error('missing #game canvas');
  const game = new Game(canvas);
  (window as unknown as { __game: Game }).__game = game;
  await game.start();

  // Mount after every gameplay/UI system has finished booting. Some systems rebuild
  // their page shell during init; mounting before start allowed that rebuild to
  // detach the overlay before the first playable frame.
  const touchControls = new TouchControls(game);
  (window as unknown as { __TOUCH_CONTROLS__?: TouchControls }).__TOUCH_CONTROLS__ = touchControls;
  touchControls.ensureMounted();
  requestAnimationFrame(() => requestAnimationFrame(() => touchControls.ensureMounted()));
  console.info('[mobile] touch controls mounted after game boot', Boolean(document.querySelector('.mobile-controls')), {
    maxTouchPoints: navigator.maxTouchPoints,
    width: window.innerWidth,
    userAgent: navigator.userAgent,
  });
}

boot().catch((err) => {
  console.error('[boot]', err);
  const el = document.createElement('div');
  el.className = 'hint';
  el.textContent = `LEONIDA failed to start: ${err instanceof Error ? err.message : String(err)}`;
  document.body.appendChild(el);
});
