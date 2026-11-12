import Phaser from 'phaser';
import { PixelGrid } from '../art/pixels';
import { DIRS, WALK_FRAMES, HERO_W, HERO_H, nikaFrame, storkFrame, STORK_W, STORK_H, lockedHero, nikaPortrait, storkPortrait } from '../art/characters';
import { drawTitleBg, drawIntroSlide, INTRO_SLIDES, drawFogStrip } from '../art/scenes';
import { drawMapColor } from '../art/map';
import { P } from '../art/palette';
import { Session, Storage } from '../state/storage';

/** Все текстуры рисуются кодом — внешних картинок прототипу не нужно. */
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  create(): void {
    // Ника: 4 направления × 5 кадров
    const nika: { name: string; grid: PixelGrid }[] = [];
    for (const d of DIRS) for (let f = 0; f < WALK_FRAMES; f++) nika.push({ name: `${d}${f}`, grid: nikaFrame(d, f) });
    this.sheet('nika', nika, HERO_W, HERO_H);

    this.sheet('stork', (['idle', 'idle2', 'fly1', 'fly2'] as const).map((n) => ({ name: n, grid: storkFrame(n) })), STORK_W, STORK_H);

    for (const k of ['tracker', 'musician', 'master'] as const) this.sheet(`locked_${k}`, [{ name: 'down0', grid: lockedHero(k) }], HERO_W, HERO_H);

    this.single('portrait_nika', nikaPortrait('calm'));
    this.single('portrait_nika_surprised', nikaPortrait('surprised'));
    this.single('portrait_stork', storkPortrait());

    this.textures.addCanvas('title_bg', drawTitleBg());
    for (let i = 0; i < INTRO_SLIDES; i++) this.textures.addCanvas(`intro${i}`, drawIntroSlide(i));
    this.textures.addCanvas('fog_light', drawFogStrip(320, 28, P.fogLight, 1));
    this.textures.addCanvas('fog_dark', drawFogStrip(320, 36, P.fog, 2));
    this.textures.addCanvas('map_color', drawMapColor());

    // анимации
    for (const d of DIRS)
      this.anims.create({
        key: `nika-walk-${d}`,
        frames: [1, 2, 3, 4].map((f) => ({ key: 'nika', frame: `${d}${f}` })),
        frameRate: 8,
        repeat: -1,
      });
    this.anims.create({ key: 'stork-idle', frames: [{ key: 'stork', frame: 'idle' }, { key: 'stork', frame: 'idle2' }], frameRate: 2, repeat: -1 });
    this.anims.create({ key: 'stork-fly', frames: [{ key: 'stork', frame: 'fly1' }, { key: 'stork', frame: 'fly2' }], frameRate: 7, repeat: -1 });

    Session.meta = Storage.loadMeta();
    Session.save = Storage.loadSave();

    // ?scene=Map в адресе — сразу открыть нужную сцену (для разработки)
    const jump = new URLSearchParams(location.search).get('scene');
    this.scene.start(jump ?? 'Title');
  }

  private sheet(key: string, frames: { name: string; grid: PixelGrid }[], fw: number, fh: number): void {
    const c = document.createElement('canvas');
    c.width = fw * frames.length;
    c.height = fh;
    const ctx = c.getContext('2d')!;
    frames.forEach((f, i) => f.grid.drawTo(ctx, i * fw, 0));
    const tex = this.textures.addCanvas(key, c)!;
    frames.forEach((f, i) => tex.add(f.name, 0, i * fw, 0, fw, fh));
  }

  private single(key: string, g: PixelGrid): void {
    const c = document.createElement('canvas');
    c.width = g.w;
    c.height = g.h;
    g.drawTo(c.getContext('2d')!, 0, 0);
    this.textures.addCanvas(key, c);
  }
}
