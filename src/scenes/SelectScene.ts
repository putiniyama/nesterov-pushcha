import { inputHint } from '../ui/touch';
import { loadArt } from '../art/loadArt';
import { roleOpen } from '../state/GameState';
import { Session } from '../state/storage';
import Phaser from 'phaser';
import { BaseScene, Action, drawPanel } from './BaseScene';
import { W } from '../config';
import { P, hex } from '../art/palette';
import { HEROES, QUESTION } from '../data/story';
import { Sfx } from '../ui/sfx';

const unlock = ['', 'Заверши игру', 'Путь Карандаша или Чистого листа', 'Путь Ластика'];
const CARD_W = 66, CARD_H = 104, GAP = 9;
const ART_SIZE = 58;

interface Card {
  box: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Graphics;
  portrait?: Phaser.GameObjects.Image;
  sprite?: Phaser.GameObjects.Sprite;
  baseX: number;
  baseY: number;
}

/** Кадр 4: четыре карточки героев. */
export class SelectScene extends BaseScene {
  private sel = 0;
  private editorFocus = false;
  private editorTab!: Phaser.GameObjects.Rectangle;
  private cards: Card[] = [];
  private note!: Phaser.GameObjects.Text;

  constructor() { super('Select'); }

  init(data: { sel?: number }): void {
    this.sel = data?.sel ?? 0;
    this.editorFocus = false;
  }

  preload() {
    loadArt(this, 'night_ponds_hd', 'hero_nika', 'hero_tracker', 'hero_musician', 'hero_master');
  }

  create(): void {
    this.setup(P.ink);
    HEROES.forEach((h) => (h.open = roleOpen(h.id, Session.meta)));
    this.nightBackdrop();
    this.text(W / 2, 8, QUESTION, { size: 9, color: P.paper, origin: [0.5, 0], shadow: P.ink });
    const total = HEROES.length * CARD_W + (HEROES.length - 1) * GAP;
    const x0 = Math.round((W - total) / 2), y0 = 30;

    this.cards = HEROES.map((h, i) => {
      const x = x0 + i * (CARD_W + GAP);
      const frame = this.add.graphics();
      const artKey = `hero_${h.id}`;
      const hasHd = this.textures.exists(artKey);
      let portrait: Phaser.GameObjects.Image | undefined;
      let sprite: Phaser.GameObjects.Sprite | undefined;
      const kids: Phaser.GameObjects.GameObject[] = [frame];

      if (hasHd) {
        const inner = this.add.graphics();
        inner.fillStyle(hex(P.ink), 1).fillRect(3, 4, ART_SIZE + 2, ART_SIZE + 2);
        portrait = this.add.image(CARD_W / 2, 5 + ART_SIZE / 2, artKey).setDisplaySize(ART_SIZE, ART_SIZE);
        kids.push(inner, portrait);
        if (!h.open) {
          const lock = this.add.graphics();
          const lx = CARD_W - 12, ly = 53;
          lock.fillStyle(hex(P.ink), 0.85).fillRect(lx - 2, ly - 4, 10, 11);
          lock.fillStyle(hex(P.fogLight), 0.9)
            .fillRect(lx, ly, 6, 5)
            .fillRect(lx + 1, ly - 3, 1, 3)
            .fillRect(lx + 4, ly - 3, 1, 3)
            .fillRect(lx + 1, ly - 3, 4, 1);
          lock.fillStyle(hex(P.ink), 1).fillRect(lx + 2, ly + 2, 2, 2);
          kids.push(lock);
        }
      } else {
        const tex = h.open ? h.id : `locked_${h.id}`;
        sprite = this.add.sprite(CARD_W / 2, 64, tex, 'down0').setScale(2).setOrigin(0.5, 1);
        kids.push(sprite);
        if (!h.open) {
          const lock = this.add.graphics();
          lock.fillStyle(0x4d4660, 1).fillRect(CARD_W / 2 - 4, 30, 8, 6).fillRect(CARD_W / 2 - 3, 26, 1, 4).fillRect(CARD_W / 2 + 2, 26, 1, 4).fillRect(CARD_W / 2 - 3, 26, 6, 1);
          kids.push(lock);
        }
      }

      const name = this.text(CARD_W / 2, 70, h.open ? h.name : h.role, { size: 8, color: h.open ? P.white : P.paperDark, origin: [0.5, 0], shadow: P.ink });
      const sub = this.text(CARD_W / 2, 83, h.open ? h.role.split(',')[0] : 'Закрыто', { size: 5, color: h.open ? P.paperDark : P.fogLight, origin: [0.5, 0] });
      kids.push(name, sub);

      const box = this.add.container(x, y0, kids);
      const z = this.add.zone(x, y0, CARD_W, CARD_H).setOrigin(0).setInteractive({ useHandCursor: true });
      z.on('pointerover', () => {
        if (this.leaving || (!this.editorFocus && this.sel === i)) return;
        this.editorFocus = false;
        this.sel = i;
        Sfx.move();
        this.refresh();
      });
      z.on('pointerdown', () => {
        if (this.leaving) return;
        this.editorFocus = false;
        this.sel = i;
        this.refresh();
        this.handle('confirm');
      });
      return { box, frame, portrait, sprite, baseX: x, baseY: y0 };
    });

    this.note = this.text(W / 2, 136, '', { size: 6, color: P.fogLight, origin: [0.5, 0], shadow: P.ink });
    this.text(W / 2, 145, inputHint('← →   роль       ↓   редактор       Пробел   выбрать','Коснись карточки или открой редактор'), {size:6,color:P.paperDark,origin:[.5,0]});
    this.editorTab=this.add.rectangle(W/2,165,total,18,hex(P.ink3))
      .setStrokeStyle(.6,hex(P.paperDark)).setInteractive({useHandCursor:true})
      .on('pointerdown',()=>this.openEditor());
    this.text(W/2,165,'Режим редактора',{size:8,color:P.white,origin:[.5,.5],shadow:P.ink});
    this.refresh();
    this.onKey((a, e) => this.handle(a, e));
  }

  private openEditor() {
    if(this.leaving)return;
    Sfx.confirm();
    Session.editor={id:0,role:this.sel,level:1};
    this.go('Editor');
  }

  private refresh(): void {
    this.editorTab.setFillStyle(hex(this.editorFocus?P.pencil:P.ink3))
      .setStrokeStyle(this.editorFocus?1:.6,hex(this.editorFocus?P.gold:P.paperDark));
    this.cards.forEach((c, i) => {
      const on = !this.editorFocus && i === this.sel;
      const h = HEROES[i];
      drawPanel(c.frame, 0, 0, CARD_W, CARD_H, on ? P.ink2 : P.ink, on ? (h.open ? P.gold : P.fogLight) : P.ink3, 1);
      this.tweens.killTweensOf(c.box);
      c.box.x = c.baseX;
      this.tweens.add({ targets: c.box, y: on ? c.baseY - 4 : c.baseY, duration: 120, ease: 'Quad.easeOut' });
      if (c.portrait) {
        c.portrait.setAlpha(on ? 1 : h.open ? 0.86 : 0.72);
      }
      if (c.sprite) {
        if (on && h.open) c.sprite.play(h.id + '-walk-down');
        else { c.sprite.stop(); c.sprite.setFrame('down0'); }
      }
    });
    const h = HEROES[this.sel];
    this.note.setText(this.editorFocus ? 'Все главы и бои. Сохранения не изменятся.' : h.open ? h.ability : unlock[this.sel]);
  }

  private handle(a: Action, e?: KeyboardEvent): void {
    if(a==='down'||a==='up'||(a==='cancel'&&this.editorFocus)){
      this.editorFocus=a==='down';
      this.refresh();
      return;
    }
    if (a === 'left' || a === 'right') {
      this.editorFocus=false;
      this.sel = (this.sel + (a === 'left' ? -1 : 1) + HEROES.length) % HEROES.length;
      Sfx.move();
      this.refresh();
    } else if (a === 'confirm' && !e?.repeat) {
      if(this.editorFocus){ this.openEditor(); return; }
      const h = HEROES[this.sel];
      if (!h.open) {
        Sfx.deny();
        const c = this.cards[this.sel];
        this.tweens.killTweensOf(c.box);
        c.box.x = c.baseX;
        c.box.y = c.baseY - 4;
        this.tweens.add({ targets: c.box, x: c.baseX + 2, duration: 40, yoyo: true, repeat: 3, onComplete: () => { c.box.x = c.baseX; } });
        this.note.setText(unlock[this.sel]);
        return;
      }
      Sfx.confirm();
      this.go('Detail', { heroId: h.id, sel: this.sel });
    } else if (a === 'cancel') {
      Sfx.cancel();
      this.go('Title');
    }
  }
}
