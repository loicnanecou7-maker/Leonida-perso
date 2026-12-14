import type { Game } from '../core/Game';
import './touch-controls.css';

type TouchAction = {
  label: string;
  title: string;
  down: () => void;
  up?: () => void;
};

const MENU_SELECTOR = [
  '.title:not([hidden])',
  '.pause-menu:not([hidden])',
  '.full-map:not([hidden])',
  '.phone:not([hidden])',
  '.dialogue:not([hidden])',
].join(',');

/**
 * Optional mobile layer. Desktop keyboard/mouse input remains untouched.
 * The virtual stick feeds the same WASD input layer; the right side is a camera swipe zone.
 */
export class TouchControls {
  private readonly root: HTMLDivElement;
  private readonly stick: HTMLDivElement;
  private readonly knob: HTMLDivElement;
  private readonly lookZone: HTMLDivElement;
  private readonly held = new Set<string>();
  private stickPointer: number | null = null;
  private lookPointer: number | null = null;
  private lookX = 0;
  private lookY = 0;
  private readonly observer: MutationObserver;

  constructor(private readonly game: Game) {
    const touchCapable =
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches ||
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
      window.innerWidth <= 900;
    this.root = document.createElement('div');
    this.root.className = 'mobile-controls';
    this.root.hidden = !touchCapable;

    this.lookZone = document.createElement('div');
    this.lookZone.className = 'mobile-look-zone';
    this.lookZone.setAttribute('aria-label', 'Glisser pour tourner la caméra');

    this.stick = document.createElement('div');
    this.stick.className = 'mobile-stick';
    this.stick.setAttribute('aria-label', 'Joystick de déplacement');
    this.knob = document.createElement('div');
    this.knob.className = 'mobile-stick-knob';
    this.stick.append(this.knob);

    const actions = document.createElement('div');
    actions.className = 'mobile-action-grid';
    const makeAction = (action: TouchAction, extraClass = '') => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `mobile-action ${extraClass}`.trim();
      button.textContent = action.label;
      button.setAttribute('aria-label', action.title);
      button.title = action.title;
      button.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        event.stopPropagation();
        button.setPointerCapture(event.pointerId);
        action.down();
      });
      const release = (event: PointerEvent) => {
        event.preventDefault();
        event.stopPropagation();
        action.up?.();
      };
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', () => action.up?.());
      actions.append(button);
    };

    makeAction({ label: 'FIRE', title: 'Tirer / frapper', down: () => game.input.setFire(true), up: () => game.input.setFire(false) }, 'mobile-fire');
    makeAction({ label: 'AIM', title: 'Viser', down: () => game.input.setAim(true), up: () => game.input.setAim(false) }, 'mobile-aim');
    makeAction({ label: 'JUMP', title: 'Sauter', down: () => game.input.hold('Space'), up: () => game.input.release('Space') });
    makeAction({ label: 'RUN', title: 'Courir', down: () => game.input.hold('ShiftLeft'), up: () => game.input.release('ShiftLeft') });
    makeAction({ label: 'USE', title: 'Interagir', down: () => game.input.press('KeyE') });
    makeAction({ label: 'CAR', title: 'Entrer / sortir du véhicule', down: () => game.input.press('KeyF') });
    makeAction({ label: 'MAP', title: 'Ouvrir la carte', down: () => game.input.press('KeyM') });
    makeAction({ label: 'PHONE', title: 'Ouvrir le téléphone', down: () => game.input.press('ArrowUp') });
    makeAction({ label: 'HORN', title: 'Klaxon du véhicule', down: () => game.input.press('KeyH') });
    makeAction({ label: 'LIGHTS', title: 'Phares du véhicule', down: () => game.input.press('KeyL') });
    makeAction({ label: 'Ⅱ', title: 'Pause', down: () => game.input.press('Escape') }, 'mobile-pause');

    this.root.append(this.lookZone, this.stick, actions);
    // Mount into the stable UI root after the UI system has initialized.
    // This keeps the touch layer in the same persistent overlay tree as menus/HUD.
    const mount = document.getElementById('ui') ?? document.body;
    mount.append(this.root);

    this.bindStick();
    this.bindLook();
    this.syncVisibility();
    this.observer = new MutationObserver(() => {
      // Some overlay transitions rebuild the page shell. Recover if that detaches
      // the touch layer instead of leaving mobile input silently unavailable.
      if (!this.root.isConnected) {
        const mount = document.getElementById('ui') ?? document.body;
        mount.append(this.root);
      }
      this.syncVisibility();
    });
    // Observe the whole UI document: #ui itself can be rebuilt by screen transitions.
    // The menu-open class is the UI system's authoritative modal state.
    this.observer.observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['hidden', 'class', 'style'],
    });
    window.addEventListener('resize', this.syncVisibility);
  }

  /** Reattach after any page-shell mutation that may have removed the overlay. */
  ensureMounted(): void {
    if (!this.root.isConnected) {
      const mount = document.getElementById('ui') ?? document.body;
      mount.append(this.root);
    }
    this.syncVisibility();
  }

  private readonly syncVisibility = (): void => {
    if (this.root.hidden) return;
    const uiMenuOpen = document.getElementById('ui')?.classList.contains('menu-open') ?? false;
    this.root.classList.toggle('mobile-controls-in-menu', uiMenuOpen || Boolean(document.querySelector(MENU_SELECTOR)));
  };

  private bindStick(): void {
    const update = (event: PointerEvent) => {
      const rect = this.stick.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = event.clientX - cx;
      const dy = event.clientY - cy;
      const radius = rect.width * 0.34;
      const distance = Math.hypot(dx, dy);
      const scale = distance > radius ? radius / distance : 1;
      const x = dx * scale;
      const y = dy * scale;
      this.knob.style.transform = `translate(${x}px, ${y}px)`;
      const next = new Set<string>();
      if (x > radius * 0.22) next.add('KeyD');
      if (x < -radius * 0.22) next.add('KeyA');
      if (y < -radius * 0.22) next.add('KeyW');
      if (y > radius * 0.22) next.add('KeyS');
      for (const key of this.held) if (!next.has(key)) this.game.input.release(key);
      for (const key of next) if (!this.held.has(key)) this.game.input.hold(key);
      this.held.clear();
      for (const key of next) this.held.add(key);
    };

    this.stick.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.stickPointer = event.pointerId;
      this.stick.setPointerCapture(event.pointerId);
      update(event);
    });
    this.stick.addEventListener('pointermove', (event) => {
      if (event.pointerId === this.stickPointer) {
        event.preventDefault();
        update(event);
      }
    });
    const release = (event: PointerEvent) => {
      if (event.pointerId !== this.stickPointer) return;
      this.stickPointer = null;
      for (const key of this.held) this.game.input.release(key);
      this.held.clear();
      this.knob.style.transform = 'translate(0, 0)';
    };
    this.stick.addEventListener('pointerup', release);
    this.stick.addEventListener('pointercancel', release);
    this.stick.addEventListener('lostpointercapture', release);
  }

  private bindLook(): void {
    this.lookZone.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.lookPointer = event.pointerId;
      this.lookX = event.clientX;
      this.lookY = event.clientY;
      this.lookZone.setPointerCapture(event.pointerId);
    });
    this.lookZone.addEventListener('pointermove', (event) => {
      if (event.pointerId !== this.lookPointer) return;
      event.preventDefault();
      const dx = event.clientX - this.lookX;
      const dy = event.clientY - this.lookY;
      this.lookX = event.clientX;
      this.lookY = event.clientY;
      this.game.input.look(dx * 1.6, dy * 1.6);
    });
    const release = (event: PointerEvent) => {
      if (event.pointerId === this.lookPointer) this.lookPointer = null;
    };
    this.lookZone.addEventListener('pointerup', release);
    this.lookZone.addEventListener('pointercancel', release);
    this.lookZone.addEventListener('lostpointercapture', release);
  }

  dispose(): void {
    this.observer.disconnect();
    window.removeEventListener('resize', this.syncVisibility);
    for (const key of this.held) this.game.input.release(key);
    this.root.remove();
  }
}
