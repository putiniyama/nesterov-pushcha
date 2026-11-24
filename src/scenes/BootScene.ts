import Phaser from 'phaser';
import { PixelGrid } from '../art/pixels';
import { DIRS, WALK_FRAMES, HERO_W, HERO_H, nikaFrame, storkFrame, STORK_W, STORK_H, lockedHero, nikaPortrait, storkPortrait } from '../art/characters';
import { drawTitleBg, drawIntroSlide, INTRO_SLIDES, drawFogStrip } from '../art/scenes';
import { drawMapColor } from '../art/map';
import { P } from '../art/palette';
import { nikaPose, NIKA_POSES, NIKA_BW, NIKA_BH, storkPose, STORK_POSES, STORK_BW, STORK_BH, scarecrow, SCARE_W, SCARE_H, sparkGrid, strawBullet, seedBullet, hatBullet, sparkle, exclaim, itemIcon, hayPile } from '../art/battle';
import { drawOpushka, treeGrid, pineGrid, bushGrid, stumpGrid, rockGrid, logGrid, signGrid, signpostGrid, pumpkinGrid, butterflyGrid } from '../art/opushka';
import { vane, draft, pigeon, FACES, VANE_W, VANE_H, DRAFT_W, DRAFT_H, PIGEON_W, PIGEON_H, rustBullet, arrowBullet, dustBullet, featherBullet, puffBullet, flakeBullet, crumbBullet, beakBullet, birdBullet, redRim } from '../art/enemies';
import { drawTower, drawStepsCanvas, GAPS, nestGrid, branchGrid, oilGrid, toolboxGrid, benchGrid, lampGrid } from '../art/tower';
import {
  drawPolyana, fenceCanvas, PADDOCK, horseGrid, COATS, SKETCH, stallionGrid, STALLION_W, STALLION_H, STALLION_GOLD,
  gadflyGrid, GADFLY_W, GADFLY_H, saddleGrid, SADDLE_W, SADDLE_H, traceGrid, appleTreeGrid, appleGrid, troughGrid, railGrid, hayGrid,
  blotBullet, dropBullet, stirrupBullet, reinBullet, hoofBullet, leapBullet, herdBullet, fenceBullet, coltGrid,
} from '../art/polyana';
import {
  drawPonds, gazeboGrid, mailboxGrid, blossomGrid, mapleGrid, frostBenchGrid, scrapGrid, typoGrid, TYPO_W, TYPO_H, hushGrid, HUSH_W, HUSH_H,
  letterGrid, LETTER_W, LETTER_H, inkBullet, paperBullet, envelopeBullet, strikeBullet, stampBullet,
} from '../art/ponds';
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

    // бой
    this.sheet('nikab', NIKA_POSES.map((n) => ({ name: n, grid: nikaPose(n) })), NIKA_BW, NIKA_BH);
    this.sheet('storkb', STORK_POSES.map((n) => ({ name: n, grid: storkPose(n) })), STORK_BW, STORK_BH);
    this.sheet('scarecrow', (['idle', 'happy', 'hurt'] as const).map((n) => ({ name: n, grid: scarecrow(n) })), SCARE_W, SCARE_H);
    this.single('spark', sparkGrid());
    this.single('b_straw', strawBullet());
    this.single('b_seed', seedBullet());
    this.single('b_hat', hatBullet());
    this.single('fx_sparkle', sparkle());
    this.single('exclaim', exclaim());
    this.single('item_pie', itemIcon('pie'));
    this.single('item_berries', itemIcon('berries'));
    this.single('item_feather', itemIcon('feather'));
    this.single('item_horseshoe', itemIcon('horseshoe'));
    this.single('item_stamp', itemIcon('stamp'));

    // враги и снаряды водонапорной башни
    this.sheet('vane', FACES.map((n) => ({ name: n, grid: vane(n) })), VANE_W, VANE_H);
    this.sheet('draft', FACES.map((n) => ({ name: n, grid: draft(n) })), DRAFT_W, DRAFT_H);
    this.sheet('pigeon', FACES.map((n) => ({ name: n, grid: pigeon(n) })), PIGEON_W, PIGEON_H);
    // Блёклые с красным контуром — когда идут на Нику
    this.sheet('draft_red', FACES.map((n) => ({ name: n, grid: redRim(draft(n)) })), DRAFT_W + 2, DRAFT_H + 2);
    this.sheet('pigeon_red', FACES.map((n) => ({ name: n, grid: redRim(pigeon(n)) })), PIGEON_W + 2, PIGEON_H + 2);
    this.single('hay_pile', hayPile());
    const bullets: [string, () => PixelGrid][] = [['b_rust', rustBullet], ['b_arrow', arrowBullet], ['b_dust', dustBullet], ['b_feather', featherBullet], ['b_puff', puffBullet], ['b_flake', flakeBullet], ['b_crumb', crumbBullet], ['b_beak', beakBullet], ['b_bird', birdBullet]];
    for (const [k, fn] of bullets) this.single(k, fn());

    // Опушка
    this.textures.addCanvas('op_ground', drawOpushka());
    const op: [string, () => PixelGrid][] = [['op_tree', treeGrid], ['op_pine', pineGrid], ['op_bush', bushGrid], ['op_stump', stumpGrid], ['op_rock', rockGrid], ['op_log', logGrid], ['op_sign', signGrid], ['op_signpost', signpostGrid], ['op_pumpkin', pumpkinGrid]];
    for (const [k, f] of op) this.single(k, f());
    // Водонапорная башня
    this.textures.addCanvas('tw_ground', drawTower());
    for (const [k, r] of Object.entries(GAPS)) this.textures.addCanvas(`tw_${k}`, drawStepsCanvas(r[2], r[3]));
    const tw: [string, () => PixelGrid][] = [['tw_bench', benchGrid], ['tw_toolbox', toolboxGrid], ['tw_lamp', lampGrid], ['tw_branch', branchGrid], ['tw_oil', oilGrid], ['tw_nest', () => nestGrid('color')], ['tw_nest_sketch', () => nestGrid('sketch')], ['tw_nest_broken', () => nestGrid('broken')]];
    for (const [k, fn] of tw) this.single(k, fn());

    // Ясная Поляна
    this.textures.addCanvas('py_ground', drawPolyana());
    this.textures.addCanvas('py_fence', fenceCanvas(PADDOCK.w));
    this.single('py_horse_sketch', horseGrid(SKETCH));
    COATS.forEach((c, i) => this.single(`py_horse${i}`, horseGrid(c)));
    for (let i = 0; i < 4; i++) this.single(`py_trace${i}`, traceGrid(i));
    const py: [string, () => PixelGrid][] = [['py_appletree', appleTreeGrid], ['py_apple', appleGrid], ['py_trough', troughGrid], ['py_rail', railGrid], ['py_hay', hayGrid]];
    for (const [k, fn] of py) this.single(k, fn());
    this.sheet('stallion', FACES.map((n) => ({ name: n, grid: stallionGrid(n) })), STALLION_W, STALLION_H);
    this.sheet('stallion_gold', FACES.map((n) => ({ name: n, grid: stallionGrid(n, STALLION_GOLD) })), STALLION_W, STALLION_H);
    this.sheet('gadfly', FACES.map((n) => ({ name: n, grid: gadflyGrid(n) })), GADFLY_W, GADFLY_H);
    this.sheet('saddle', FACES.map((n) => ({ name: n, grid: saddleGrid(n) })), SADDLE_W, SADDLE_H);
    this.sheet('gadfly_red', FACES.map((n) => ({ name: n, grid: redRim(gadflyGrid(n)) })), GADFLY_W + 2, GADFLY_H + 2);
    this.sheet('saddle_red', FACES.map((n) => ({ name: n, grid: redRim(saddleGrid(n)) })), SADDLE_W + 2, SADDLE_H + 2);
    const pyb: [string, () => PixelGrid][] = [['b_blot', blotBullet], ['b_drop', dropBullet], ['b_stirrup', stirrupBullet], ['b_rein', reinBullet], ['b_hoof', hoofBullet], ['b_leap', leapBullet], ['b_herd', herdBullet], ['b_fence', fenceBullet], ['b_colt', coltGrid]];
    for (const [k, fn] of pyb) this.single(k, fn());

    // Чистые Пруды
    this.textures.addCanvas('pd_ground', drawPonds());
    const pd: [string, () => PixelGrid][] = [['pd_gazebo', gazeboGrid], ['pd_mailbox', mailboxGrid], ['pd_blossom', blossomGrid], ['pd_maple', mapleGrid], ['pd_bench', frostBenchGrid], ['pd_scrap', scrapGrid]];
    for (const [k, fn] of pd) this.single(k, fn());
    this.sheet('typo', FACES.map((n) => ({ name: n, grid: typoGrid(n) })), TYPO_W, TYPO_H);
    this.sheet('hush', FACES.map((n) => ({ name: n, grid: hushGrid(n) })), HUSH_W, HUSH_H);
    this.sheet('letter', FACES.map((n) => ({ name: n, grid: letterGrid(n) })), LETTER_W, LETTER_H);
    this.sheet('typo_red', FACES.map((n) => ({ name: n, grid: redRim(typoGrid(n)) })), TYPO_W + 2, TYPO_H + 2);
    this.sheet('hush_red', FACES.map((n) => ({ name: n, grid: redRim(hushGrid(n)) })), HUSH_W + 2, HUSH_H + 2);
    const pdb: [string, () => PixelGrid][] = [['b_ink', inkBullet], ['b_paper', paperBullet], ['b_envelope', envelopeBullet], ['b_strike', () => strikeBullet(false)], ['b_strikev', () => strikeBullet(true)], ['b_stamp', stampBullet]];
    for (const [k, fn] of pdb) this.single(k, fn());

    this.sheet('butterfly', ([0, 1] as const).map((f) => ({ name: 'bf' + f, grid: butterflyGrid(f) })), 5, 4);

    // анимации
    for (const d of DIRS)
      this.anims.create({
        key: `nika-walk-${d}`,
        frames: [1, 2, 3, 4].map((f) => ({ key: 'nika', frame: `${d}${f}` })),
        frameRate: 8,
        repeat: -1,
      });
    this.anims.create({ key: 'stork-idle', frames: [{ key: 'stork', frame: 'idle' }, { key: 'stork', frame: 'idle2' }], frameRate: 2, repeat: -1 });
    const two = (key: string, tex: string, a: string, b: string, rate: number) =>
      this.anims.create({ key, frames: [{ key: tex, frame: a }, { key: tex, frame: b }], frameRate: rate, repeat: -1 });
    two('nikab-idle', 'nikab', 'idle0', 'idle1', 2);
    two('nikab-act', 'nikab', 'act1', 'act2', 5);
    two('storkb-idle', 'storkb', 'idle0', 'idle1', 2);
    two('storkb-act', 'storkb', 'act1', 'act2', 7);
    two('butterfly', 'butterfly', 'bf0', 'bf1', 8);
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
