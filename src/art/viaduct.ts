import { makeCanvas, hash } from './pixels';

// Координаты панорамы в игровых пикселях. Крайние пролёты не выцветают.
export const ARCH_STEP = 55.6;
export const ARCH_CENTERS = [-2,-1,0,1,2].map(i => 160 + i * ARCH_STEP);
export const WATERLINE = 110;
export const BANK = 158;
export const RAIL_TOP = 52;

export function archBounds(index: number) {
  const center = ARCH_CENTERS[index];
  return { left: center - ARCH_STEP / 2, right: center + ARCH_STEP / 2 };
}

export function reflectedRow(y: number, k: number) {
  const top=Math.round(WATERLINE*k);
  const d=(y-top)/k;
  const dx=Math.round(k*(.32*Math.sin(d*4)+.22*Math.sin(d*11)+.09*d*Math.sin(d*2.3)));
  const row=top-1-Math.round((d*1.93+.32*Math.sin(d*5))*k);
  return {dx,row};
}

// Отражение берём с тех же вертикалей, что и кладку. Перспектива сжимает
// его по высоте, а короткая рябь слегка сдвигает отдельные строки.
export function riverView(source: HTMLImageElement) {
  const [canvas, ctx] = makeCanvas(source.width, source.height);
  const k = canvas.width / 320;
  ctx.drawImage(source, 0, 0);
  const top = Math.round(WATERLINE*k), bottom = Math.round(146*k);
  ctx.save();
  ctx.beginPath();
  // Оставляем берёзы и траву перед водой. У кромки видны отдельные стебли.
  ctx.moveTo(14*k, top);
  ctx.lineTo(303*k, top);
  for(let x=303;x>=14;x-=.5){
    const t=(x-158.5)/144.5;
    const shore=143-8*t*t-20*t**10+1.5*Math.sin(x/28);
    ctx.lineTo(x*k,(shore-hash(x*2,2,41)**4*3)*k);
  }
  ctx.closePath();
  ctx.clip();
  for (let y=top; y<bottom; y++) {
    const {dx,row}=reflectedRow(y,k);
    ctx.drawImage(source,0,row,canvas.width,1,dx,y,canvas.width,1);
  }
  const water=ctx.createLinearGradient(0,top,0,bottom);
  water.addColorStop(0,'#152036aa');
  water.addColorStop(.15,'#26214255');
  water.addColorStop(.72,'#25375c44');
  water.addColorStop(1,'#18172bbb');
  ctx.fillStyle=water;
  ctx.fillRect(0,top,canvas.width,bottom-top);
  for(let i=0;i<310;i++){
    const y=top+(i*47)%(bottom-top), x=(i*317)%canvas.width;
    ctx.fillStyle=i%3?'#ffdfaa55':'#17193177';
    ctx.fillRect(x,y,(1+i%6)*k,1+i%2);
  }
  ctx.restore();
  return canvas;
}
