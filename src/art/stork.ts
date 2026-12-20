import {PixelGrid} from './pixels';
import {P} from './palette';
import {Ink,ink,white,gold,teal,mint,type Frame} from './spriteInk';

const black='#181a2c', feather='#2c3452', sheen='#526181', pearl='#e5f1fa', shade='#aac1d9';
const vermilion='#f33e20', ruby='#ae2227', light='#ff7943';

// Координаты кончика клюва в кадре выпада. Здесь начинается след удара.
export const beakTip={x:68,y:34};

export function storkBattle(f:Frame){
  const a=new Ink();
  const hit=f==='strike'||f==='cast', guard=f==='defend', down=f==='down', ready=f==='ready';
  const swing=f==='swing',hurt=f==='hurt',step=f==='step',bow=f==='act'||f==='write';
  const high=f==='cheer'||f==='happy', raised=swing||ready||high||hurt;
  const stride=hit||ready||step||swing;
  const dx=hit?4:hurt?-3:ready?-2:step?1:0;
  const dy=down?18:guard?7:ready?4:hit?3:f==='breath'||f==='recover'||bow?1:0;

  // Голень и цевка сгибаются в скакательном суставе. Лапы опираются на одну линию.
  for(const far of [true,false]){
    const root=(far?24:31)+dx, foot=far?23:stride?39:33;
    const ankle=(far?22:31)-(down?8:guard?6:ready?3:0);
    const h=55+Math.floor(dy/2),end=step&&!far?64:68;
    const c=far?ruby:vermilion;
    a.line(ink,3,root,43+dy,ankle,h,foot,end).line(c,2,root,43+dy,ankle,h,foot,end)
      .line(far?vermilion:light,1,root,44+dy,ankle,h,foot,end)
      .rect(c,ankle-1,h-1,3,3).rect(c,foot-2,end,6).rect(c,foot-1,end+1,7).rect(light,foot+2,end,4);
  }
  a.at(dx,dy);
  a.poly(shade,5,42,16,34,26,30,36,31,39,37,34,44,30,47,22,46,15,42,7,44)
    .oval(pearl,28,37,11,8).oval(white,30,36,10,7)
    .poly(pearl,19,39,26,41,34,42,31,45,23,44)
    .rect(white,23,44,3,2).rect(pearl,30,44,3,3);
  // Шея в спокойной стойке почти прямая, в выпаде тянется вперёд.
  const [hx,hy]=hit?[42,29]:guard||down?[39,27]:ready?[32,19]:swing?[38,13]:
    hurt?[29,11]:bow?[43,f==='write'?23:20]:f==='spare'?[43,16]:f==='item'?[39,10]:
    f==='recover'?[42,18]:high?[37,8]:[39,11];
  const kx=hit?37:guard||down?31:ready?29:hurt?27:34,ky=hit?33:guard||down?30:24;
  a.line(shade,7,34,36,kx,ky,hx-1,hy).line(pearl,6,35,35,kx+1,ky,hx,hy)
    .line(white,4,36,36,kx+2,ky,hx+1,hy).oval(white,36,35,3,4);
  if(!hit&&!down&&!guard){
    a.line(teal,2,kx-2,ky+1,kx+3,ky+2).rect(mint,kx,ky+1,3)
      .rect(gold,kx+3,ky+2,2,3);
  }
  // Белые кроющие перья поверх чёрных маховых.
  if(raised){
    const u=swing||high?0:6;
    a.poly(black,29,35,18,34,8,25+u,5,16+u,12,21+u,6,10+u,15,17+u,11,5+u,20,15+u,19,6+u,25,16+u,30,28)
      .line(sheen,1,10,16+u,17,23+u,22,25+u).line(feather,2,15,12+u,21,21+u)
      .poly(shade,30,36,21,35,12,25+u,18,27+u,15,21+u,22,24+u,20,17+u,25,21+u,25,15+u,30,25+u)
      .poly(white,31,35,24,33,19,28+u,24,29+u,21,24+u,26,26+u,25,21+u,31,29);
  }else{
    const r=hit?-5:guard?2:f==='breath'?1:0;
    a.poly(black,31,37,23,43,9,46+r,12,43+r,4,44+r,8,41+r,3,41+r,15,33,26,31)
      .poly(feather,6,40+r,17,34,25,35,20,39,12,41+r,16,38)
      .line(sheen,1,11,38+r,17,35,21,35).line(sheen,1,15,41+r,21,39)
      .poly(shade,12,35,20,30,29,29,34,34,32,39,26,42,27,39,19,41,22,37,15,38,18,35)
      .poly(pearl,13,34,22,29,29,30,33,34,31,38,26,40,28,36,22,38,24,35,17,36,20,33)
      .poly(white,16,33,23,29,29,30,33,34,30,36,30,34,25,36,26,33,21,34,23,32);
  }
  // Небольшая голова, тёмная уздечка, прямой клиновидный клюв.
  a.at(hx+dx,hy+dy).oval(shade,0,0,6,5).oval(pearl,0,-1,6,4).oval(white,1,-1,5,4)
    .rect(white,-2,0,7,3).rect(pearl,-2,3,6);
  const tx=hit?beakTip.x-hx-dx:23,ty=hit?beakTip.y-hy-dy:high?-3:guard||down||bow?7:ready?1:4;
  a.poly(ruby,4,-1,tx,ty,6,3,4,2).poly(vermilion,5,-1,tx,ty,6,1)
    .line(light,1,6,-1,13,Math.round(ty*.43)-1).rect(ruby,7,0,2);
  if(f==='blink'||down||high||hurt)a.line(ink,1,-1,0,1,high?-1:1,4,0);
  else a.rect(ink,0,-2,3,4).rect(ink,2,-1,4,2).rect(white,0,-2).rect('#825333',1,1);
  return a.finish();
}

export const STORK_W=32, STORK_H=28;
export const storkPoses=['idle','idle2','step1','step2','fly1','glide','fly2'] as const;

export function storkFrame(f:typeof storkPoses[number]){
  const a=new Ink(new PixelGrid(STORK_W,STORK_H));
  if(f==='fly1'||f==='fly2'||f==='glide'){
    // В воздухе шея и ноги продолжают продольную ось тела.
    a.line(ruby,1,20,13,29,14).line(vermilion,1,20,12,30,12)
      .oval(shade,17,12,6,2).rect(white,9,10,12,3)
      .rect(black,20,11,5,3).rect(feather,21,11,2)
      .oval(white,8,10,2,2).rect(ink,7,10).line(vermilion,1,1,11,6,10)
      .rect(teal,12,10,1,3);
    if(f==='glide'){
      a.poly(black,14,12,21,9,27,7,24,11,20,12,24,16,19,15)
        .line(pearl,2,14,12,19,11,22,10);
    }else{
      const d=f==='fly1'?-1:1;
      a.at(16,12).poly(black,-2,0,0,d*8,2,d*10,3,d*7,6,d*10,5,d*6,9,d*8,6,d*3,4,0)
        .poly(pearl,-2,0,0,d*6,1,d*4,3,d*6,3,d*3,6,d*4,3,0)
        .line(white,2,-1,0,1,d*4);
    }
    return a.finish();
  }
  a.at(0,2);
  for(const i of [0,1]){
    const lift=f===(i?'step2':'step1'),x=14+i*4;
    const foot=lift?x-4:x,base=lift?22:24;
    a.line(i?ruby:vermilion,1,x,15,x+(lift?1:0),19,foot,base).rect(vermilion,foot-2,base,3);
  }
  a.oval(shade,16,13,5,3).oval(white,16,12,5,3)
    .poly(black,15,13,19,10,25,15,22,15,23,16,18,15).rect(sheen,19,13,3)
    .poly(pearl,13,12,16,10,19,10,22,13,18,12,19,14,15,13).rect(white,14,10,5,2);
  const y=f==='idle2'||f==='step1'?3:2;
  a.line(pearl,3,13,12,13,8,12,y).line(white,2,13,12,13,8,12,y)
    .oval(white,11,y,2,2).rect(black,10,y,2).rect(teal,12,8,3).rect(gold,12,9)
    .line(vermilion,1,3,y+2,9,y).rect(ruby,7,y+1,3);
  return a.finish();
}

export function storkPortrait(){
  const a=new Ink(new PixelGrid(32,32));
  a.rect(P.ink2,0,0,32,32)
    .poly(shade,14,32,20,23,20,15,24,11,27,16,26,23,31,31)
    .poly(pearl,13,32,18,23,18,13,24,13,24,24,29,31)
    .poly(white,14,31,18,23,17,13,21,13,22,23,19,30)
    .oval(shade,20,10,7,7).oval(pearl,20,9,7,6).oval(white,19,9,6,5)
    .rect(white,16,11,6,4).line(white,1,21,5,26,6,28,8)
    .poly(ruby,1,17,14,10,17,13,15,15).poly(vermilion,1,17,14,10,16,12)
    .line(light,1,5,15,14,10).rect(ruby,13,12,2)
    .rect(black,14,10,6,2).oval(ink,18,10,2,2).rect(white,17,9,2).rect(white,17,10).rect('#956030',18,11,2).line(shade,1,15,8,18,7,20,7)
    .line(teal,3,18,22,23,23,26,21).line(mint,1,18,21,23,22,26,21)
    .rect(ruby,18,24,4,4).rect(gold,18,24,3,3).rect(white,19,24)
    .poly(black,24,31,27,26,31,28,31,31).rect(sheen,28,28,3);
  return a.grid;
}
