import type Phaser from 'phaser';

export interface BoxRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export type DirKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

const COS_SECTOR = Math.cos((Math.PI * 3) / 8); // ~0.3827: 45° сектора для всех 8 направлений

/**
 * Переводит экранные координаты (pageX, pageY) в игровые координаты Phaser
 * для холста, повёрнутого на 90° по часовой стрелке (CSS rotate(90deg)).
 */
export function mapRotatedPointer(
  pageX: number,
  pageY: number,
  rect: BoxRect,
  gameW: number,
  gameH: number,
): { x: number; y: number } {
  const right = rect.left + rect.width;
  const x = rect.height > 0 ? ((pageY - rect.top) / rect.height) * gameW : 0;
  const y = rect.width > 0 ? ((right - pageX) / rect.width) * gameH : 0;
  return { x, y };
}

/**
 * Смещение касания (dx, dy) от центра крестовины в координатах игры
 * (вправо = +dx, вниз = +dy), с учётом поворота сцены на 90° CW.
 */
export function mapDpadDelta(
  clientX: number,
  clientY: number,
  rect: BoxRect,
  rotated: boolean,
): { dx: number; dy: number } {
  const sx = clientX - (rect.left + rect.width / 2);
  const sy = clientY - (rect.top + rect.height / 2);
  return rotated ? { dx: sy, dy: -sx } : { dx: sx, dy: sy };
}

/** 8-направленная крестовина с мёртвой зоной в центре. */
export function dpadDirections(dx: number, dy: number, radius: number): DirKey[] {
  const dist = Math.hypot(dx, dy);
  if (radius <= 0 || dist < radius * 0.2) return [];
  const nx = dx / dist;
  const ny = dy / dist;
  const dirs: DirKey[] = [];
  if (nx > COS_SECTOR) dirs.push('ArrowRight');
  else if (nx < -COS_SECTOR) dirs.push('ArrowLeft');
  if (ny > COS_SECTOR) dirs.push('ArrowDown');
  else if (ny < -COS_SECTOR) dirs.push('ArrowUp');
  return dirs;
}

export function isMobileTouch(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const noHoverSmall =
    (window.matchMedia?.('(hover: none)').matches ?? false) &&
    Math.min(window.innerWidth, window.innerHeight) <= 1024;
  const touchFallback =
    typeof navigator !== 'undefined' &&
    navigator.maxTouchPoints > 0 &&
    !(window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? false);
  return coarse || noHoverSmall || touchFallback;
}

export function isRotatedLandscape(): boolean {
  const shell = document.getElementById('game-shell');
  return Boolean(shell?.classList.contains('mobile-portrait'));
}

export async function lockLandscapeOrientation(): Promise<void> {
  const orientation = screen.orientation as (ScreenOrientation & { lock?: (mode: string) => Promise<void> }) | undefined;
  try {
    await orientation?.lock?.('landscape');
  } catch {
    /* iOS Safari или браузер вне fullscreen не поддерживает lock — работает CSS-поворот */
  }
}

let activeGame: Phaser.Game | null = null;

function syncStage(): void {
  const shell = document.getElementById('game-shell');
  if (!shell) return;
  const vv = window.visualViewport;
  const vw = Math.round(vv ? vv.width : window.innerWidth);
  const vh = Math.round(vv ? vv.height : window.innerHeight);
  shell.style.setProperty('--vw', `${vw}px`);
  shell.style.setProperty('--vh', `${vh}px`);

  const mobile = isMobileTouch();
  const portrait = mobile && vh > vw;
  shell.classList.toggle('mobile-mode', mobile);
  shell.classList.toggle('mobile-portrait', portrait);

  if (activeGame) {
    // Меняем только размер вывода. Координаты сцен и разрешение текстур постоянны.
    const scale = activeGame.scale;
    const size = scale.displaySize;
    if (mobile && size.aspectMode !== 0) size.setAspectMode(0);
    if (!mobile && size.aspectMode === 0) {
      size.setAspectMode(scale.scaleMode).setAspectRatio(scale.width / scale.height);
    }
    scale.refresh();
    requestAnimationFrame(() => activeGame?.scale.refresh());
  }
}

/**
 * Держит игру в альбомной ориентации на мобилках на весь экран:
 * - синхронизирует --vw/--vh с visualViewport (без обрезки адресной строкой Safari/Chrome);
 * - при вертикальном положении телефона поворачивает сцену на 90° в альбомный режим;
 * - при первом касании на Android/поддерживаемых браузерах мягко запрашивает fullscreen + lock('landscape').
 */
export function setupMobileViewport(): void {
  syncStage();
  window.addEventListener('resize', syncStage);
  window.addEventListener('orientationchange', () => {
    syncStage();
    setTimeout(syncStage, 120);
    setTimeout(syncStage, 350);
  });
  window.visualViewport?.addEventListener('resize', syncStage);
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement && isMobileTouch()) void lockLandscapeOrientation();
    syncStage();
    setTimeout(syncStage, 120);
  });

  // На мобилках, где браузер поддерживает Fullscreen API (Android Chrome и др.),
  // первый осознанный тап по игре или кнопкам переводит её в настоящий полноэкранный альбомный режим.
  let autoRequested = false;
  const shell = document.getElementById('game-shell');
  const settingsRoot = document.getElementById('game-settings');
  shell?.addEventListener(
    'pointerup',
    (event) => {
      if (autoRequested || !isMobileTouch() || !document.fullscreenEnabled || document.fullscreenElement) return;
      if (settingsRoot && event.target instanceof Node && settingsRoot.contains(event.target)) return;
      autoRequested = true;
      // В fullscreen браузер отменяет transform самого элемента.
      // Разворачиваем документ, чтобы контейнер игры сохранил поворот.
      void document.documentElement.requestFullscreen({navigationUI:'hide'}).catch(() => {
        // Ручное переключение остаётся доступным в настройках.
      });
    },
    { capture: true, passive: true },
  );
}

/**
 * Подключает Phaser ScaleManager и InputManager к CSS-повороту 90°:
 * - ScaleManager читает реальные неповёрнутые clientWidth/clientHeight родителя,
 *   поэтому игра растягивается на всю альбомную ширину/высоту экрана;
 * - InputManager пересчитывает экранные касания в точные игровые координаты (включая рисование в Sketch).
 */
export function attachPhaserLandscape(game: Phaser.Game): void {
  activeGame = game;

  const scale = game.scale as Phaser.Scale.ScaleManager & {
    parent?: HTMLElement;
    getParentBounds: () => boolean;
    updateCenter: () => void;
  };
  const origParentBounds = scale.getParentBounds.bind(scale);
  scale.getParentBounds = () => {
    if (!isRotatedLandscape() || !scale.parent) return origParentBounds();
    const w = scale.parent.clientWidth;
    const h = scale.parent.clientHeight;
    if (w > 0 && h > 0 && (scale.parentSize.width !== w || scale.parentSize.height !== h)) {
      scale.parentSize.setSize(w, h);
      return true;
    }
    return false;
  };
  const origUpdateCenter = scale.updateCenter.bind(scale);
  scale.updateCenter = () => {
    if (!isRotatedLandscape() || !game.canvas) {
      origUpdateCenter();
      return;
    }
    const w = game.canvas.offsetWidth || scale.displaySize.width;
    const h = game.canvas.offsetHeight || scale.displaySize.height;
    const offsetX = Math.floor((scale.parentSize.width - w) / 2);
    const offsetY = Math.floor((scale.parentSize.height - h) / 2);
    game.canvas.style.marginLeft = `${offsetX}px`;
    game.canvas.style.marginTop = `${offsetY}px`;
  };

  const input = game.input as Phaser.Input.InputManager & {
    transformPointer: (pointer: Phaser.Input.Pointer, pageX: number, pageY: number, wasMove: boolean) => void;
  };
  const origTransform = input.transformPointer.bind(input);
  input.transformPointer = (pointer, pageX, pageY, wasMove) => {
    if (!isRotatedLandscape() || !game.canvas) {
      origTransform(pointer, pageX, pageY, wasMove);
      return;
    }
    const rect = game.canvas.getBoundingClientRect();
    const bounds: BoxRect = {
      left: rect.left + (window.scrollX || 0),
      top: rect.top + (window.scrollY || 0),
      width: rect.width,
      height: rect.height,
    };
    const { x, y } = mapRotatedPointer(pageX, pageY, bounds, scale.width, scale.height);
    const p0 = pointer.position;
    const p1 = pointer.prevPosition;
    p1.x = p0.x;
    p1.y = p0.y;
    const a = pointer.smoothFactor;
    if (!wasMove || a === 0) {
      p0.x = x;
      p0.y = y;
    } else {
      p0.x = x * a + p1.x * (1 - a);
      p0.y = y * a + p1.y * (1 - a);
    }
  };

  game.events.once('ready', () => syncStage());
  syncStage();
}
