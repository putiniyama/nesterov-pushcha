import { bindTouchKeys, inputHint, touchMode } from '../ui/touch';
import { Session } from '../state/storage';
import { Sketch } from '../ui/Sketch';
import Phaser from 'phaser';
import { W, H, ZOOM, FRAME_HEIGHT, FONT_FAMILY, FONT_SCALE } from '../config';
import { P, hex } from '../art/palette';
import { Sfx, unlockAudio } from '../ui/sfx';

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
  protected get heroTexture() {
    const id = Session.save?.heroId;
    return id && this.textures.exists(id) ? id : 'nika';
  }

  touchOverlay?: 'dialog' | 'choice' | 'menu';
  protected get controls(): string {
    const scene=this.sys.settings.key;
    return ['Opushka','Tower','Polyana','Ponds','Journey'].includes(scene) ? 'field' : scene;
  }
  protected leaving = false;
  protected pencil!: Sketch;

  /** Вызывать первой строкой в create(). */
  protected setup(bg: string = P.ink): void {
    const caption = document.getElementById('touch-caption');
    if (caption) caption.textContent = '';
    this.leaving = false;
    this.pencil = new Sketch(this);
    this.touchOverlay=undefined;
    const updateControls=()=>touchMode(this.pencil.active?'sketch':this.touchOverlay ?? this.controls);
    this.events.on(Phaser.Scenes.Events.POST_UPDATE,updateControls);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>this.events.off(Phaser.Scenes.Events.POST_UPDATE,updateControls));
    const cam = this.cameras.main;
    cam.setZoom(ZOOM);
    cam.centerOn(W / 2, H / 2);
    cam.setBackgroundColor(bg);
    cam.fadeIn(280, 0, 0, 0);
  }

  protected ambience(place:string){
    this.time.addEvent({delay:place==='museum'?1000:3600,loop:true,callback:()=>Sfx.ambience(place)});
  }

  /** Кадр ночного пейзажа под текстом. Заполняет экран без растяжения. */
  protected nightBackdrop(texture = 'title_bg', opacity = 0.4): void {
    const key = texture === 'title_bg' && this.textures.exists('night_ponds_hd') ? 'night_ponds_hd' : texture;
    const landscape = this.add.image(W / 2, H / 2, key);
    landscape.setScale(Math.max(W / landscape.width, H / landscape.height)).setAlpha(opacity);
  }

  /** Два пятна на земле. У самой опоры тень плотнее и уже. */
  private footprint(x: number, y: number, width: number, depth: number) {
    const h = Math.max(2, Math.min(7, width * .2));
    const shade = this.add.graphics().setPosition(x, y).setDepth(depth);
    shade.fillStyle(0x0b1423, .26).fillEllipse(-width*.06, -.6, width*1.15, h*1.5);
    shade.fillStyle(0x080f1f, .5).fillEllipse(0, -.45, width, h*.75);
    return shade;
  }

  /** Синхронизация после движения и анимаций, до отрисовки кадра. */
  protected groundShadow(actor: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image,
    width: number, groundY = () => actor.y, depth = 1.5) {
    const shade = this.footprint(actor.x, groundY(), width, depth);
    const sync = () => {
      const y = groundY(), lift = Math.max(0, y - actor.y);
      const flying = actor.texture.key === 'stork' && ['fly1','fly2','glide'].includes(actor.frame.name);
      shade.setPosition(actor.x, y).setVisible(actor.visible && !flying)
        .setAlpha(actor.alpha / (1 + lift*.08)).setScale(1 / (1 + lift*.016));
    };
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, sync);
    actor.once('destroy', () => {
      this.events.off(Phaser.Scenes.Events.POST_UPDATE, sync);
      shade.destroy();
    });
  }

  protected sceneryProp(x: number, y: number, key: string): Phaser.GameObjects.Image {
    // В атласе корни, нижний край камня и настил беседки на разной высоте.
    const foliage: Record<string, [number, number, number]> = {
      op_tree:[60,.92,32], op_pine:[56,.93,29], py_appletree:[67,.91,19],
      op_bush:[30,.80,24], pd_blossom:[66,.91,17], pd_maple:[69,.91,19],
      op_log:[36,.78,30], pd_gazebo:[65,.88,51], op_rock:[21,.80,18],
    };
    const entry = foliage[key];
    if (entry) {
      const [size,base,width] = entry;
      this.footprint(x,y,width,.55);
      return this.add.image(x,y,'foliage',key).setOrigin(.5,base).setDisplaySize(size,size).setDepth(y);
    }
    const image = this.add.image(x,y,key).setOrigin(.5,1).setDepth(y);
    const narrow = ['op_sign','op_signpost','tw_lamp','pd_mailbox'].includes(key);
    this.footprint(x,y,narrow ? 7 : image.displayWidth*.9,.55);
    return image;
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
      if (this.leaving || e.altKey || e.metaKey) return;
      const action=KEYMAP[e.code] ?? 'other';
      if (e.ctrlKey && action==='other') return;
      // Удержание кнопки не должно пролистывать диалоги и подтверждать следующий выбор.
      if (e.repeat && (action==='confirm' || action==='cancel')) return;
      if(this.pencil.active){ if(!e.repeat)this.pencil.down(action); return; }
      handler(action,e);
    };
    const up = (e: KeyboardEvent) => {
      const action=KEYMAP[e.code] ?? 'other';
      this.pencil.up(action);
      onUp?.(action,e);
    };
    const unbind=bindTouchKeys(down,up);
    kb.on('keydown', down);
    kb.on('keyup', up);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      unbind();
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

  protected fieldHud(label: string, tint: number) {
    const bar = this.pinToScreen(this.add.graphics().setDepth(88));
    const name = this.pinToScreen(this.text(10, 6, label, {size:7, color:P.paper}).setDepth(90));
    bar.fillStyle(0x0b1728,.89).fillRect(4,3,name.displayWidth+12,14);
    bar.fillStyle(tint).fillRect(4,3,1,14).fillRect(6,9,2,2);
    const hint = this.pinToScreen(this.text(160,171,inputHint('Стрелки  ·  идти      Пробел  ·  осмотреть      Esc  ·  карта','Веди джойстик, чтобы идти. У предмета нажми «Осмотр»'),
      {size:6, color:P.paper,origin:[.5,.5]}).setDepth(90));
    const shade = this.pinToScreen(this.add.rectangle(160,171,hint.displayWidth+16,13,0x0b1728,.88).setDepth(89));
    this.tweens.add({targets:[hint,shade], alpha:0, delay:5500,duration:750});
    for(let i=0;i<16;i++){
      const p=this.pinToScreen(this.add.rectangle((i*67)%320,34+i*47%120,.8,.8,tint,.6).setDepth(-200));
      this.tweens.add({targets:p,alpha:0,y:'-=10',x:'+=5',duration:1700+i*143,yoyo:true,repeat:-1});
    }
  }

  protected tapToAdvance() {
    this.add.zone(160,90,320,180).setInteractive({useHandCursor:true}).on('pointerdown',()=>{
      this.input.keyboard?.emit('keydown',new KeyboardEvent('keydown',{code:'Space'}));
      this.input.keyboard?.emit('keyup',new KeyboardEvent('keyup',{code:'Space'}));
    });
  }

  /** Мигающая подсказка. */
  protected blink(obj: Phaser.GameObjects.GameObject & { alpha: number }, ms = 500): Phaser.Tweens.Tween {
    return this.tweens.add({ targets: obj, alpha: 0.65, duration: ms, yoyo: true, repeat: -1, ease: 'Stepped' });
  }
}

export const PIN_DX = (W * (ZOOM - 1)) / 2;
export const PIN_DY = (FRAME_HEIGHT - H) / 2;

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
  // Отблеск вдоль верхнего канта и серебряные уголки.
  if (w >= 40 && h >= 16) {
    const accent = fillColor===P.paper ? P.rustDark : P.gold;
    g.fillStyle(hex(accent),.9);
    for (const [left,top] of [[true,true],[true,false],[false,true],[false,false]]) {
      const dx=left?1:-1, dy=top?1:-1;
      const cx=left?x:x+w-1, cy=top?y:y+h-1;
      g.fillRect(cx,cy,dx*7,dy).fillRect(cx,cy,dx,dy*6);
      g.fillRect(cx+dx*3,cy+dy*3,dx,dy);
    }
  }
  g.fillStyle(hex(P.moon), 0.85);
  g.fillRect(x + 2, y + 2, 1, 1);
  g.fillRect(x + w - 3, y + 2, 1, 1);
  g.fillRect(x + 2, y + h - 3, 1, 1);
  g.fillRect(x + w - 3, y + h - 3, 1, 1);
}
