import Phaser from 'phaser';
import { W, H, ZOOM, FONT_FAMILY, FONT_SCALE } from '../config';
import { P, hex } from '../art/palette';
import { unlockAudio } from '../ui/sfx';

/** slow — C / CTRL: замедлить Искру в бою (зажать). */
export type Action = 'confirm' | 'cancel' | 'up' | 'down' | 'left' | 'right' | 'slow' | 'other';

const KEYMAP: Record<string, Action> = {
  Space: 'confirm', Enter: 'confirm', NumpadEnter: 'confirm', KeyZ: 'confirm',
  Escape: 'cancel', KeyX: 'cancel', Backspace: 'cancel',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  KeyC: 'slow', ControlLeft: 'slow', ControlRight: 'slow',
};

/** Клавиши, которым нельзя давать прокручивать страницу. Гасит их сам Phaser. */
const GAME_CAPTURE = ['SPACE', 'UP', 'DOWN', 'LEFT', 'RIGHT', 'BACKSPACE'];

export interface TextOpts {
  size?: number; // размер в «игровых» пикселях
  color?: string;
  align?: 'left' | 'center' | 'right';
  wrap?: number; // ширина переноса в игровых пикселях
  origin?: [number, number];
  shadow?: string;
  lineSpacing?: number;
}

/** Общая база: камера с зумом, текст в реальных пикселях, ввод, переходы. */
export abstract class BaseScene extends Phaser.Scene {
  protected leaving = false;

  /** Вызывать первой строкой в create(). */
  protected setup(bg: string = P.ink): void {
    this.leaving = false;
    const cam = this.cameras.main;
    cam.setZoom(ZOOM);
    cam.centerOn(W / 2, H / 2);
    cam.setBackgroundColor(bg);
    cam.fadeIn(280, 0, 0, 0);
  }

  text(x: number, y: number, str: string, o: TextOpts = {}): Phaser.GameObjects.Text {
    const size = (o.size ?? 8) * FONT_SCALE;
    const t = this.add.text(x, y, str, {
      fontFamily: FONT_FAMILY,
      fontSize: `${Math.round(size * ZOOM)}px`,
      color: o.color ?? P.white,
      align: o.align ?? 'left',
      lineSpacing: (o.lineSpacing ?? 2) * ZOOM,
      wordWrap: o.wrap ? { width: o.wrap * ZOOM, useAdvancedWrap: true } : undefined,
    });
    t.setScale(1 / ZOOM);
    if (o.origin) t.setOrigin(o.origin[0], o.origin[1]);
    if (o.shadow) t.setShadow(ZOOM, ZOOM, o.shadow, 0, false, true);
    return t;
  }

  /** Прямоугольная рамка в пиксельном стиле. */
  protected panel(x: number, y: number, w: number, h: number, fillColor: string = P.ink, border: string = P.paper, alpha = 0.92): Phaser.GameObjects.Graphics {
    const g = this.add.graphics();
    drawPanel(g, x, y, w, h, fillColor, border, alpha);
    return g;
  }

  /** Подписка на клавиши с автоматической отпиской при выходе из сцены. */
  protected onKey(handler: (a: Action, e: KeyboardEvent) => void, onUp?: (a: Action, e: KeyboardEvent) => void): void {
    const kb = this.input.keyboard!;
    kb.addCapture(GAME_CAPTURE);
    const down = (e: KeyboardEvent) => {
      unlockAudio();
      if (this.leaving) return;
      handler(KEYMAP[e.code] ?? 'other', e);
    };
    const up = (e: KeyboardEvent) => onUp?.(KEYMAP[e.code] ?? 'other', e);
    kb.on('keydown', down);
    kb.on('keyup', up);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      kb.off('keydown', down);
      kb.off('keyup', up);
    });
  }

  /** Плавный переход в другую сцену. */
  protected go(key: string, data?: object, ms = 300): void {
    if (this.leaving) return;
    this.leaving = true;
    const cam = this.cameras.main;
    cam.fadeOut(ms, 0, 0, 0);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(key, data));
  }

  /**
   * Закрепить объект на экране (для локаций с прокруткой).
   * x, y — координаты на экране 320×180. Камера масштабирует вокруг центра холста,
   * поэтому объекту без прокрутки нужен постоянный сдвиг (ZOOM-1)/2 экрана.
   */
  pinToScreen<T extends Phaser.GameObjects.GameObject & { x: number; y: number; setScrollFactor(x: number): unknown }>(obj: T): T {
    obj.setScrollFactor(0);
    // интерфейс всегда поверх мира (в мире глубина = координата y)
    const d = obj as unknown as { depth?: number; setDepth?: (n: number) => unknown };
    d.setDepth?.((d.depth ?? 0) + 1000);
    obj.x += PIN_DX;
    obj.y += PIN_DY;
    return obj;
  }

  /** Мигающая подсказка. */
  protected blink(obj: Phaser.GameObjects.GameObject & { alpha: number }, ms = 500): Phaser.Tweens.Tween {
    return this.tweens.add({ targets: obj, alpha: 0.15, duration: ms, yoyo: true, repeat: -1, ease: 'Stepped' });
  }
}

export const PIN_DX = (W * (ZOOM - 1)) / 2;
export const PIN_DY = (H * (ZOOM - 1)) / 2;

/** clear=false — дорисовать рамку к уже нарисованному (несколько рамок в одной графике). */
export function drawPanel(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, fillColor: string, border: string, alpha = 0.92, clear = true): void {
  if (clear) g.clear();
  g.fillStyle(hex(fillColor), alpha);
  g.fillRect(x + 1, y + 1, w - 2, h - 2);
  g.fillStyle(hex(border), 1);
  g.fillRect(x + 1, y, w - 2, 1);
  g.fillRect(x + 1, y + h - 1, w - 2, 1);
  g.fillRect(x, y + 1, 1, h - 2);
  g.fillRect(x + w - 1, y + 1, 1, h - 2);
  // уголки-«заклёпки»
  g.fillStyle(hex(P.goldDark), 1);
  g.fillRect(x + 2, y + 2, 1, 1);
  g.fillRect(x + w - 3, y + 2, 1, 1);
  g.fillRect(x + 2, y + h - 3, 1, 1);
  g.fillRect(x + w - 3, y + h - 3, 1, 1);
}
