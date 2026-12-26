import type Phaser from 'phaser';
import { hash, makeCanvas } from './pixels';

// Продлеваем пол или берег ниже экрана. В полосу для продолжения не попадают
// ни мебель, ни линия воды. По мере приближения к зрителю фактура укрупняется.
export function trailView(sheet: HTMLImageElement, frame: Phaser.Textures.Frame, museum: boolean) {
  const {cutX,cutY,cutWidth:w,cutHeight:h} = frame;
  const height = Math.round(w*280/320);
  const [view,c] = makeCanvas(w,height);
  const top = Math.round(h*.83);
  const horizon = Math.round(w*134/320);
  c.drawImage(sheet,cutX,cutY,w,top,0,0,w,horizon);
  // Пятна света от музейного окна и трава по краям кадра остаются на
  // исходных местах. Ниже берём только доски пола или середину тропинки.
  const start = Math.round(h*(museum ? .905 : .85));
  const strip = Math.round(h*(museum ? .985 : .947))-start;
  const end = horizon+h-top-2;
  c.drawImage(sheet,cutX,cutY+top,w,end-horizon,0,horizon,w,end-horizon);
  const blend = Math.round(strip*.48);
  for(let y=end-blend, i=0; y<height; i++){
    const scale = 1.3+i*.11;
    const width = Math.floor(w/scale);
    const offset = Math.floor((w-width)*hash(i,1,37));
    const band = Math.round(strip*(scale+.35));
    for(let line=0;line<blend;line++){
      c.globalAlpha=(line+1)/blend;
      const row=start+Math.floor(line*strip/band);
      c.drawImage(sheet,cutX+offset,cutY+row,width,1,0,y+line,w,1);
    }
    c.globalAlpha=1;
    const skip=Math.floor(blend*strip/band);
    c.drawImage(sheet,cutX+offset,cutY+start+skip,width,strip-skip,0,y+blend,w,band-blend);
    y+=band-blend;
  }
  const shade=c.createLinearGradient(0,horizon,0,height);
  shade.addColorStop(0,'#11182a00');
  shade.addColorStop(1,'#11182a88');
  c.fillStyle=shade;
  c.fillRect(0,horizon,w,height-horizon);
  if(!museum){
    for(let i=0;i<650;i++){
      const x=hash(i,4,17)*w, y=horizon+hash(i,5,17)*(height-horizon);
      c.fillStyle=['#ffc65f6b','#361e2980','#df703666'][i%3];
      c.fillRect(x,y,2+i%6,2);
    }
  }
  const [grey,ctx]=makeCanvas(w,height);
  ctx.filter='grayscale(1) contrast(.86)';
  ctx.drawImage(view,0,0);
  return {view,grey};
}

export function trailTextures(textures: Phaser.Textures.TextureManager,id:number){
    const art=textures.get('wilds'), frame=art.get(String(id));
    const ground='ground'+id, fog='faded'+id;
    if(!textures.exists(ground)){
      const {view,grey}=trailView(art.getSourceImage() as HTMLImageElement,frame,id===5);
      textures.addCanvas(ground,view);
      textures.addCanvas(fog,grey);
    }
    return {ground,fog};
}
