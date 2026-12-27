import { HEROES } from '../data/story';
import { loadArt } from '../art/loadArt';
import { storkPoses } from '../art/stork';
import { dial, scrim } from '../art/storybook';
import { chapterState, opponents } from '../state/editor';
import { ENEMIES } from '../data/battles';
import { beast } from '../art/beasts';
import { isShadow } from '../data/shadows';
import { enemyGrid, residentGrid } from '../art/enemyFrames';
import { edge, enemyFrames, heroFrames, type Frame } from '../art/spriteInk';
import { nikaBattle, storkBattle } from '../art/partyFrames';
import Phaser from 'phaser';
import { PixelGrid } from '../art/pixels';
import { detailTerrain } from '../art/detailTerrain';
import { ACTOR_DENSITY, paintActor } from '../art/actorArt';
import { DIRS, WALK_FRAMES, HERO_W, HERO_H, nikaFrame, storkFrame, STORK_W, STORK_H, lockedHero, nikaPortrait, storkPortrait } from '../art/characters';
import { drawTitleBg, drawFogStrip } from '../art/scenes';
import { drawMapColor } from '../art/map';
import { P } from '../art/palette';
import { sparkGrid, strawBullet, seedBullet, hatBullet, sparkle, exclaim, itemIcon, hayPile } from '../art/battle';
import { OP, drawOpushka, treeGrid, pineGrid, bushGrid, stumpGrid, rockGrid, logGrid, signGrid, signpostGrid, gardenPumpkin, pumpkinGrid, butterflyGrid } from '../art/opushka';
import { rustBullet, arrowBullet, dustBullet, featherBullet, puffBullet, flakeBullet, crumbBullet, beakBullet, birdBullet } from '../art/enemies';
import { drawTower, yardFence, drawStepsCanvas, GAPS, nestGrid, branchGrid, oilGrid, toolboxGrid, benchGrid, lampGrid } from '../art/tower';
import {
  PY, drawPolyana, gateCanvas, paddockSide, fenceCanvas, PADDOCK, horseGrid, COATS, SKETCH,
  traceGrid, appleTreeGrid, appleGrid, troughGrid, railGrid, hayGrid,
  blotBullet, dropBullet, stirrupBullet, reinBullet, hoofBullet, leapBullet, herdBullet, fenceBullet, coltGrid,
} from '../art/polyana';
import {
  drawPonds, gazeboGrid, mailboxGrid, blossomGrid, mapleGrid, frostBenchGrid, scrapGrid,
  inkBullet, paperBullet, envelopeBullet, strikeBullet, stampBullet,
} from '../art/ponds';
import { Session, Storage, previewChapter } from '../state/storage';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  private next?: string;

  init(data?:{next?:string}) {
    const jump = import.meta.env.DEV ? new URLSearchParams(location.search).get('scene') : null;
    this.next = data?.next ?? (previewChapter ? 'LocationIntro' : jump ?? 'Title');
  }

  preload(): void {
    if (this.next==='Title') loadArt(this,'frontispiece');
    else loadArt(this,'foliage','treeline');
  }

  create(): void {
    if (this.next==='Title') {
      Session.meta = Storage.loadMeta();
      Session.save = Storage.loadSave();
      this.scene.start('Title');
      return;
    }
    this.battleActors();
    // Ника: 4 направления × 5 кадров
    for (const {id} of HEROES) {
      const frames = DIRS.flatMap(d => Array.from({length:WALK_FRAMES},(_,f)=>({
        name: `${d}${f}`, grid: nikaFrame(d,f,true,id),
      })));
      this.sheet(id,frames,HERO_W,HERO_H);
    }

    this.sheet('stork', storkPoses.map((n) => ({ name: n, grid: storkFrame(n) })), STORK_W, STORK_H);
    this.sheet('mistStork', storkPoses.slice(0,4).map(name=>({name,grid:storkFrame(name)})), STORK_W, STORK_H);
    for(const [suffix,frames,frameRate] of [['walk',['step1','idle','step2','idle'],8],['idle',['idle','idle2'],2]] as const){
      this.anims.create({key:'mistStork-'+suffix,frames:frames.map(frame=>({key:'mistStork',frame})),frameRate,repeat:-1});
    }
    this.anims.create({ key: 'stork-walk', frames: ['step1', 'idle', 'step2', 'idle'].map(frame => ({ key: 'stork', frame })), frameRate: 8, repeat: -1 });

    for (const k of ['tracker', 'musician', 'master'] as const) this.sheet(`locked_${k}`, [{ name: 'down0', grid: lockedHero(k) }], HERO_W, HERO_H);

    this.single('portrait_nika', nikaPortrait('calm'));
    this.single('portrait_nika_surprised', nikaPortrait('surprised'));
    this.single('portrait_stork', storkPortrait());

    this.textures.addCanvas('title_bg', drawTitleBg());
    this.textures.addCanvas('station_dial',dial());
    this.textures.addCanvas('scrim',scrim());
    this.textures.addCanvas('intro_scrim',scrim(true));
    this.textures.addCanvas('fog_light', drawFogStrip(320, 28, P.fogLight, 1));
    this.textures.addCanvas('fog_dark', drawFogStrip(320, 36, P.fog, 2));
    this.textures.addCanvas('map_color', drawMapColor());

    // бой
    this.single('spark', sparkGrid());
    this.single('b_nut', new PixelGrid(7, 7).rect(1, 0, 5, 7, P.metal).rect(0, 1, 7, 5, P.metalLight).rect(2, 2, 3, 3, P.ink));
    this.single('b_sleeper', new PixelGrid(5, 13).rect(0, 0, 5, 13, P.wood).rect(0, 0, 1, 13, P.strawDark).set(2, 2, P.metalLight).set(2, 10, P.metalLight));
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
    // Блёклые с красным контуром — когда идут на Нику
    this.single('hay_pile', hayPile());
    const bullets: [string, () => PixelGrid][] = [['b_rust', rustBullet], ['b_arrow', arrowBullet], ['b_dust', dustBullet], ['b_feather', featherBullet], ['b_puff', puffBullet], ['b_flake', flakeBullet], ['b_crumb', crumbBullet], ['b_beak', beakBullet], ['b_bird', birdBullet]];
    for (const [k, fn] of bullets) this.single(k, fn());

    // Опушка
    this.textures.addCanvas('op_ground', this.landscape(drawOpushka(),0));
    const op: [string, () => PixelGrid][] = [['op_tree', treeGrid], ['op_pine', pineGrid], ['op_bush', bushGrid], ['op_stump', stumpGrid], ['op_rock', rockGrid], ['op_log', logGrid], ['op_sign', signGrid], ['op_signpost', signpostGrid], ['op_pumpkin', pumpkinGrid]];
    for (const [k, f] of op) this.single(k, f());
    this.single('garden_pumpkin', gardenPumpkin());
    this.textures.addCanvas('garden_rail', fenceCanvas(OP.garden.w));
    // Водонапорная башня
    this.textures.addCanvas('yard_fence', yardFence());
    this.textures.addCanvas('tw_ground', this.landscape(drawTower(),1));
    for (const [k, r] of Object.entries(GAPS)) this.textures.addCanvas(`tw_${k}`, drawStepsCanvas(r[2], r[3]));
    const tw: [string, () => PixelGrid][] = [['tw_bench', benchGrid], ['tw_toolbox', toolboxGrid], ['tw_lamp', lampGrid], ['tw_branch', branchGrid], ['tw_oil', oilGrid], ['tw_nest', () => nestGrid('color')], ['tw_nest_sketch', () => nestGrid('sketch')], ['tw_nest_broken', () => nestGrid('broken')]];
    for (const [k, fn] of tw) this.single(k, fn());

    // Ясная Поляна
    const rider=enemyGrid('stallion','idle');
    rider.data.forEach((color,i)=>{ if(color)rider.data[i]='#090812'; });
    this.sheet('night_rider',[{name:'idle',grid:rider}],edge,edge);
    this.textures.addCanvas('py_ground', this.landscape(drawPolyana(),2));
    const {y, h, gateTop, gateBot} = PADDOCK;
    this.textures.addCanvas('py_gate', gateCanvas());
    this.textures.addCanvas('py_upper', paddockSide(gateTop-y+4));
    this.textures.addCanvas('py_lower', paddockSide(y+h-gateBot));
    this.textures.addCanvas('py_side', paddockSide(h+4));
    this.textures.addCanvas('py_fence', fenceCanvas(PADDOCK.w));
    this.single('py_horse_sketch', horseGrid(SKETCH));
    COATS.forEach((c, i) => this.single(`py_horse${i}`, horseGrid(c)));
    for (let i = 0; i < 4; i++) this.single(`py_trace${i}`, traceGrid(i));
    const py: [string, () => PixelGrid][] = [['py_appletree', appleTreeGrid], ['py_apple', appleGrid], ['py_trough', troughGrid], ['py_rail', railGrid], ['py_hay', hayGrid]];
    for (const [k, fn] of py) this.single(k, fn());
    const pyb: [string, () => PixelGrid][] = [['b_blot', blotBullet], ['b_drop', dropBullet], ['b_stirrup', stirrupBullet], ['b_rein', reinBullet], ['b_hoof', hoofBullet], ['b_leap', leapBullet], ['b_herd', herdBullet], ['b_fence', fenceBullet], ['b_colt', coltGrid]];
    for (const [k, fn] of pyb) this.single(k, fn());

    // Чистые Пруды
    this.textures.addCanvas('pd_ground', this.landscape(drawPonds(),3));
    const pd: [string, () => PixelGrid][] = [['pd_gazebo', gazeboGrid], ['pd_mailbox', mailboxGrid], ['pd_blossom', blossomGrid], ['pd_maple', mapleGrid], ['pd_bench', frostBenchGrid], ['pd_scrap', scrapGrid]];
    for (const [k, fn] of pd) this.single(k, fn());
    const pdb: [string, () => PixelGrid][] = [['b_ink', inkBullet], ['b_paper', paperBullet], ['b_envelope', envelopeBullet], ['b_strike', () => strikeBullet(false)], ['b_strikev', () => strikeBullet(true)], ['b_stamp', stampBullet]];
    for (const [k, fn] of pdb) this.single(k, fn());

    this.sheet('butterfly', ([0, 1] as const).map((f) => ({ name: 'bf' + f, grid: butterflyGrid(f) })), 5, 4);

    // анимации
    for (const {id} of HEROES) for (const d of DIRS)
      this.anims.create({
        key: `${id}-walk-${d}`,
        frames: [1, 2, 3, 4].map((f) => ({ key: id, frame: `${d}${f}` })),
        frameRate: 8,
        repeat: -1,
      });
    this.anims.create({ key: 'stork-idle', frames: [{ key: 'stork', frame: 'idle' }, { key: 'stork', frame: 'idle2' }], frameRate: 2, repeat: -1 });
    const two = (key: string, tex: string, a: string, b: string, rate: number) =>
      this.anims.create({ key, frames: [{ key: tex, frame: a }, { key: tex, frame: b }], frameRate: rate, repeat: -1 });




    two('butterfly', 'butterfly', 'bf0', 'bf1', 8);
    this.anims.create({ key: 'stork-fly', frames: ['fly1','glide','fly2','glide'].map(frame=>({key:'stork',frame})), frameRate: 10, repeat: -1 });

    if (!Session.save && this.next !== 'Intro') {
      Session.meta = Storage.loadMeta();
      Session.save = Storage.loadSave();
    }

    // ?scene=Map в адресе — сразу открыть нужную сцену (для разработки)
    if (previewChapter) {
      const id=previewChapter-1;
      const enemy=import.meta.env.DEV && new URLSearchParams(location.search).get('boss')==='1'
        ? opponents[id].at(-1) : undefined;
      const s=Session.save=chapterState(id,'nika',enemy);
      if(enemy){
        this.scene.start('Battle',{enemy,training:s.current===0,returnTo:'Title',returnData:{id:s.current}});
        return;
      }
      Storage.save(s);
      this.scene.start('LocationIntro',{id:s.current});
      return;
    }
    this.scene.start(this.next);
  }

  // Накладываем дальний план, оставляя игровые дорожки, двери и лестницы на своих местах.
  private landscape(base:HTMLCanvasElement,id:number){
    const result=detailTerrain(base);
    if(id===1)return result;
    const out=result.getContext('2d')!;
    const {width:w,height:h}=result;
    const sheet=this.textures.get('treeline');
    const f=sheet.get(String(id));
    const layer=document.createElement('canvas');
    layer.width=w;layer.height=h;
    const ctx=layer.getContext('2d')!;
    const band=[140,0,266,214][id];
    const width=id===0?w/3:id===2?1456:w;
    const y=id===2?196-band:0;
    for(let i=0;i<(id===0?3:1);i++){
      ctx.save();
      ctx.translate(id===2?(w-width)/2:i*width+(i%2?width:0),y);
      if(i%2)ctx.scale(-1,1);
      ctx.drawImage(sheet.getSourceImage() as HTMLImageElement,f.cutX,f.cutY+3,f.cutWidth,f.cutHeight-6,0,0,width,band);
      ctx.restore();
    }
    ctx.globalCompositeOperation='destination-in';
    const blend=ctx.createLinearGradient(0,y,0,y+band);
    blend.addColorStop(id===0 ? .65 : .91,'white');
    blend.addColorStop(1,'transparent');
    ctx.fillStyle=blend;
    ctx.fillRect(0,0,w,h);
    out.drawImage(layer,0,0);
    if(id===2){
      // Табличка на фасаде у левых ворот конюшни.
      const x=PY.plate.x*2-11, y=PY.plate.y*2-36;
      out.fillStyle='#3c2120';
      out.fillRect(x,y,22,10);
      out.fillStyle='#fcd58a';
      out.fillRect(x+1,y+1,20,8);
      out.fillStyle='#915427';
      for(let i=0;i<6;i++)out.fillRect(x+3+i*3,y+3,2,4);
    }
    {
      const sun=out.createLinearGradient(0,0,w,h);
      for(let i=0;i<=20;i++)sun.addColorStop(i/20,['#fbb54121','#0a17351a','#ffb54106','#ffe29630','#0a143f1b'][i%5]);
      out.fillStyle=sun;
      out.fillRect(0,0,w,h);
      for(let i=0;i<Math.floor(w*h/265);i++){
        const x=i*413%w,y=Math.floor(h*(.5+.48*Math.sin(i*317.21)));
        if(y<band+(id===2?-70:0)||id===3&&((x-220)**2+(y-392)**2<17000||(x-904)**2+(y-412)**2<17000))continue;
        out.fillStyle=['#ffc85b88','#b0bb5f88','#cf713e99','#08172077'][i%4];
        out.fillRect(x,y,2+i%4,2);
        out.fillRect(x+1,y-1,2,1);
      }
    }
    return result;
  }

  private sheet(key: string, frames: { name: string; grid: PixelGrid }[], fw: number, fh: number): void {
    const c = document.createElement('canvas');
    c.width=fw*frames.length;
    c.height=fh;
    const ctx=c.getContext('2d')!;
    frames.forEach(({grid},i)=>grid.drawTo(ctx,i*fw,0,1,false));
    if (key==='mistStork' || key==='mistStorkb') {
      ctx.globalCompositeOperation='destination-in';
      const fade=key==='mistStork'
        ? ctx.createLinearGradient(0,18.5,0,26.5)
        : ctx.createLinearGradient(0,47.5,0,69.5);
      fade.addColorStop(0,'white');
      fade.addColorStop(1,'rgba(255,255,255,.5)');
      ctx.fillStyle=fade;
      ctx.fillRect(0,0,c.width,c.height);
    }
    const texture=this.textures.addCanvas(key,c)!;
    frames.forEach(({name},i)=>texture.add(name,0,i*fw,0,fw,fh));
  }

  private single(key: string, g: PixelGrid): void {
    if (key.startsWith('py_horse')) {
      const texture = this.textures.addCanvas(key, paintActor(g, key))!;
      texture.source[0].resolution = ACTOR_DENSITY;
      texture.get().setTrim(g.w, g.h, 0, 0, g.w, g.h);
      return;
    }
    const c = document.createElement('canvas');
    c.width = g.w;
    c.height = g.h;
    const pixel=key.startsWith('portrait_');
    g.drawTo(c.getContext('2d')!,0,0,1,!pixel);
    if(pixel){
      this.textures.addCanvas(key,c);
      return;
    }
    const tex = this.textures.addCanvas(key, detailTerrain(c))!;
    tex.source[0].resolution = 2;
    tex.get().setTrim(g.w, g.h, 0, 0, g.w, g.h);
  }

  private battleActors(){
    const register=(key:string,frames:readonly Frame[],paint:(pose:Frame)=>PixelGrid)=>{
      const cells:{name:string;grid:PixelGrid}[]=frames.map(name=>({name,grid:paint(name)}));
      if(['draft','pigeon','gadfly','saddle','typo','hush'].includes(key.slice(5))){
        cells.push({name:'alert',grid:paint('ready').outline(P.red)});
      }
      if(key==='keeper_stallion'){
        for(const mood of ['idle','happy'] as const){
          const steps=[0,1,2,3].map(phase=>({name:mood+phase,grid:beast('stallion',mood,phase)}));
          cells.push(...steps);
        }
      }
      this.sheet(key,cells,edge,edge);
      if(key==='keeper_stallion'){
        for(const mood of ['idle','happy']){
          this.anims.create({key:key+'-trot-'+mood,frameRate:10,repeat:-1,
            frames:[0,1,2,3].map(phase=>({key,frame:mood+phase}))});
        }
      }
      const loop=(suffix:string,poses:[Frame,number][])=>this.anims.create({
        key:key+suffix,frameRate:20,repeat:-1,
        frames:poses.map(([frame,ms])=>({key,frame,duration:ms-50})),
      });
      const bird=key==='storkb'||key==='mistStorkb';
      const pace=bird?480:frames===heroFrames?650:800;
      loop('-rest',[['idle',pace],['breath',400],['idle',pace+320],['blink',110],['idle',450],['breath',360]]);
      if(frames===heroFrames && !bird)loop('-write',[['act',200],['write',180]]);
    };
    for (const {id} of HEROES) register(id+'b',heroFrames,pose=>nikaBattle(pose,id));
    register('storkb',heroFrames,storkBattle);
    register('mistStorkb',heroFrames,storkBattle);
    for (const id of Object.keys(ENEMIES)) {
      register('boss_'+id,enemyFrames,f=>enemyGrid(id,f));
      if (isShadow(id)) register('keeper_'+id,enemyFrames,f=>residentGrid(id,f));
    }
  }

}
