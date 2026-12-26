import type Phaser from 'phaser';
import { arch } from '../data/drawing';
import { ARCH_CENTERS, RAIL_TOP, WATERLINE, archBounds } from './viaduct';
import { PixelGrid } from './pixels';
import { P } from './palette';
import { seg } from './battle';
import type { Face } from './enemies';

export function bridgeActor(id: string, face: Face): PixelGrid {
  const g = new PixelGrid(40, 42);
  if (id === 'rail') {
    for (const x of [10, 25]) g.rect(x, 29, 4, 9, P.metalDark).rect(x - 3, 37, 9, 3, P.rust);
    g.rect(8, 11, 24, 21, P.metalDark).rect(11, 13, 18, 15, P.metal);
    g.rect(4, 8, 32, 5, P.rust).rect(4, 8, 32, 1, P.metalLight);
    g.rect(5, 29, 30, 4, P.rustDark);
    for (const x of [8, 15, 23, 30]) g.set(x, 10, P.metalLight).set(x, 30, P.metal);
    seg(g, 9, 19, 3, 27, P.rust, 2); seg(g, 30, 19, 36, 24, P.metalDark, 2);
  } else if (id === 'nut') {
    for (let y = -9; y <= 9; y++) {
      const w = 11 - Math.max(0, Math.abs(y) - 3);
      g.rect(20 - w, 30 + y, w * 2, 1, y < -4 ? P.metalLight : P.metal);
    }
    g.rect(16, 27, 8, 7, P.metalDark).rect(18, 29, 5, 4, P.ink2);
  } else {
    for (let x = 7; x < 30; x++) {
      const radius = 3 + Math.round((x - 7) ** 2 / 70);
      g.rect(x, 25 - radius, 1, 2 * radius, x % 7 === 0 ? P.goldDark : P.fog);
    }
    g.rect(28, 16, 3, 18, P.metalLight);
    for (let i = 0; i < 3; i++) seg(g, 14 + i * 4, 32, 10 + i * 4, 38, P.fogLight);
  }
  const y = id === 'rail' ? 18 : id === 'nut' ? 24 : 23;
  for (const x of [15, 22]) {
    g.rect(x, y, 3, face === 'idle' ? 2 : 1, face === 'hurt' ? P.redDark : P.ink);
    if (face === 'happy') g.set(x + 1, y - 1, P.ink);
  }
  return g.outline();
}

/** Маска незаконченного рисунка общая у прогулки и боя. */
export function ensureSketch(textures: Phaser.Textures.TextureManager){
    if (textures.exists('bridge_sketch')) return;
    const source=textures.get('viaduct').getSourceImage() as HTMLCanvasElement;
    const grey=textures.createCanvas('bridge_sketch',source.width,source.height)!;
    const ctx=grey.getContext();
    ctx.drawImage(source,0,0);
    ctx.save();
    ctx.beginPath();
    const k=source.width/320;
    ctx.scale(k,k);
    for (let i=1; i<ARCH_CENTERS.length-1; i++) {
      const center=ARCH_CENTERS[i], {left,right}=archBounds(i);
      ctx.moveTo(left,RAIL_TOP);
      ctx.lineTo(right,RAIL_TOP);
      ctx.lineTo(right,WATERLINE);
      for(const [x,y] of arch(center).reverse()) ctx.lineTo(x,y);
      ctx.lineTo(left,WATERLINE);
      ctx.closePath();
    }
    ctx.resetTransform();
    ctx.clip();
    ctx.filter='grayscale(1) contrast(.58) brightness(1.5)';
    ctx.drawImage(source,0,0);
    ctx.filter='none';
    ctx.fillStyle='#18294155';
    ctx.rotate(-Math.PI/4);
    for(let x=-source.height;x<source.width;x+=9)ctx.fillRect(x,0,1,source.height*3);
    ctx.restore();
    grey.refresh();
}

export function revealSpan(scene: Phaser.Scene,i:number){
    const {left,right} = archBounds(i + 1);
    const section = scene.add.image(0, 0, 'viaduct').setOrigin(0).setDisplaySize(320,180);
    const k=section.width/320;
    section.setCrop(Math.round(left*k),Math.floor(RAIL_TOP*k),Math.round(right*k)-Math.round(left*k),Math.ceil((WATERLINE-RAIL_TOP)*k)+1);
    return section;
}
