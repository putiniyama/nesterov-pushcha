import { unlockAudio } from './sfx';
import { dpadDirections, isMobileTouch, isRotatedLandscape, mapDpadDelta, type DirKey } from './mobileLandscape';

const ALL_DIRS: DirKey[] = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

let userOverride: boolean | null = null;

function dispatchKey(code: string, pressed: boolean): void {
  window.dispatchEvent(
    new KeyboardEvent(pressed ? 'keydown' : 'keyup', {
      code,
      bubbles: true,
      cancelable: true,
    }),
  );
}

export function isTouchPadVisible(): boolean {
  const shell = document.getElementById('game-shell');
  if (!shell) return false;
  if (userOverride !== null) return userOverride;
  return isMobileTouch();
}

export function setTouchPadVisible(visible: boolean): void {
  userOverride = visible;
  const shell = document.getElementById('game-shell');
  if (!shell) return;
  shell.classList.toggle('touch-show', visible);
  shell.classList.toggle('touch-hide', !visible);
}

/**
 * Сенсорное управление поверх игры:
 * - Левый палец: плавная 8-направленная крестовина (можно скользить пальцем без отрыва).
 * - Правый палец: независимые кнопки ОК (Пробел), C (точный шаг), B (альбом), Esc (назад/меню).
 * Все события останавливаются на панели, чтобы не проваливаться в холст Phaser под кнопками.
 */
export function setupTouch(): void {
  const pad = document.getElementById('touch-pad');
  const dpad = document.getElementById('touch-dpad');
  if (!pad || !dpad) return;

  const dirEls: Record<DirKey, HTMLElement | null> = {
    ArrowUp: dpad.querySelector('[data-dir="ArrowUp"]'),
    ArrowDown: dpad.querySelector('[data-dir="ArrowDown"]'),
    ArrowLeft: dpad.querySelector('[data-dir="ArrowLeft"]'),
    ArrowRight: dpad.querySelector('[data-dir="ArrowRight"]'),
  };

  let dpadPointerId: number | null = null;
  const activeDirs = new Set<DirKey>();

  const setDirs = (next: DirKey[]) => {
    const nextSet = new Set(next);
    for (const d of ALL_DIRS) {
      const was = activeDirs.has(d);
      const now = nextSet.has(d);
      if (was && !now) {
        activeDirs.delete(d);
        dirEls[d]?.classList.remove('pressed');
        dispatchKey(d, false);
      } else if (!was && now) {
        activeDirs.add(d);
        dirEls[d]?.classList.add('pressed');
        dispatchKey(d, true);
      }
    }
    dpad.classList.toggle('active', activeDirs.size > 0);
  };

  const updateDpadFromPoint = (clientX: number, clientY: number) => {
    const rect = dpad.getBoundingClientRect();
    const { dx, dy } = mapDpadDelta(clientX, clientY, rect, isRotatedLandscape());
    const radius = Math.min(rect.width, rect.height) / 2;
    setDirs(dpadDirections(dx, dy, radius));
  };

  const releaseDpad = () => {
    dpadPointerId = null;
    setDirs([]);
  };

  dpad.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    event.stopPropagation();
    unlockAudio();
    dpadPointerId = event.pointerId;
    try {
      dpad.setPointerCapture(event.pointerId);
    } catch {
      /* synthetic pointer in tests */
    }
    updateDpadFromPoint(event.clientX, event.clientY);
  });

  dpad.addEventListener('pointermove', (event) => {
    if (dpadPointerId !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    updateDpadFromPoint(event.clientX, event.clientY);
  });

  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    dpad.addEventListener(name, (event) => {
      if (dpadPointerId !== event.pointerId) return;
      event.stopPropagation();
      releaseDpad();
    });
  }

  // Правые кнопки действий: мультитач, каждая отслеживается по своему pointerId.
  const heldButtons = new Map<number, HTMLButtonElement>();
  const actionWrap = pad.querySelector<HTMLElement>('.touch-actions');

  const releaseAction = (id: number) => {
    const button = heldButtons.get(id);
    if (!button) return;
    heldButtons.delete(id);
    if (![...heldButtons.values()].includes(button)) {
      button.classList.remove('pressed');
      if (button.dataset.code) dispatchKey(button.dataset.code, false);
    }
  };

  actionWrap?.addEventListener('pointerdown', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button[data-code]');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    unlockAudio();
    try {
      button.setPointerCapture(event.pointerId);
    } catch {
      /* synthetic pointer in tests */
    }
    if (![...heldButtons.values()].includes(button)) {
      button.classList.add('pressed');
      if (button.dataset.code) dispatchKey(button.dataset.code, true);
    }
    heldButtons.set(event.pointerId, button);
  });

  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    actionWrap?.addEventListener(name, (event) => {
      event.stopPropagation();
      releaseAction((event as PointerEvent).pointerId);
    });
  }

  // Не пропускаем лишние мышиные события с тач-кнопок в Phaser.
  for (const type of ['mousedown', 'mouseup', 'mousemove', 'click']) {
    dpad.addEventListener(type, (e) => e.stopPropagation());
    actionWrap?.addEventListener(type, (e) => e.stopPropagation());
  }

  pad.addEventListener('contextmenu', (event) => event.preventDefault());

  const releaseAll = () => {
    releaseDpad();
    for (const id of [...heldButtons.keys()]) releaseAction(id);
  };
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', releaseAll);
}
