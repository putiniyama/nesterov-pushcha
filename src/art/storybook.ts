import { makeCanvas } from './pixels';

export function chapterArt(id: number): [string,string] {
  if(id===4)return ['viaduct','__BASE'];
  if(id===1)return ['platform','tower'];
  return [id<4?'villages':id<8?'journey_views':'finale',String(id)];
}

// Точное время остановки часов. Отдельный слой поверх латунного обода.
export function dial() {
  const [canvas,c]=makeCanvas(320,320);
  c.translate(160,160);
  c.strokeStyle=c.fillStyle='#302127';
  c.textAlign='center';
  c.textBaseline='middle';
  c.font='40px Cairopixel, monospace';
  for(let i=0;i<60;i++){
    const a=Math.PI*i/30;
    c.save();
    c.rotate(a);
    c.fillRect(i%5?-1:-3,-150,i%5?2:6,i%5?6:16);
    c.restore();
    if(i%5===0) c.fillText(String(i/5||12),112*Math.sin(a),-112*Math.cos(a));
  }
  const hand=(angle:number,length:number,width:number)=>{
    c.save();
    c.rotate(angle);
    c.beginPath();
    c.moveTo(0,-length);
    c.lineTo(width,-length*.65);
    c.lineTo(width*.5,20);
    c.lineTo(-width*.5,20);
    c.lineTo(-width,-length*.65);
    c.closePath();
    c.fill();
    c.restore();
  };
  hand((6+47/60)*Math.PI/6,89,8);
  hand(47*Math.PI/30,137,5);
  c.beginPath(); c.arc(0,0,11,0,Math.PI*2); c.fill();
  c.fillStyle='#c1813c';
  c.beginPath(); c.arc(0,0,5,0,Math.PI*2); c.fill();
  return canvas;
}

export function scrim(intro=false){
  const [canvas,c]=makeCanvas(8,360);
  const g=c.createLinearGradient(0,0,0,360);
  g.addColorStop(0,'#08112055');
  g.addColorStop(.18,'#08112000');
  g.addColorStop(.49,'#08112000');
  g.addColorStop(.70,intro?'#081120d8':'#081120b8');
  g.addColorStop(intro ? .75 : .88,intro?'#081120':'#081120f5');
  g.addColorStop(1,'#081120');
  c.fillStyle=g;
  c.fillRect(0,0,8,360);
  return canvas;
}
