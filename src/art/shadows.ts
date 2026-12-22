import type { ShadowId } from '../data/shadows';
import { Ink, ink, shadow, plum, gold, sun, snow, ice, white, dark, blue, sky, teal, mint, red, bronze, type Frame } from './spriteInk';

const violet='#694493', lilac='#bd8ce4', ruby='#ac234b', coral='#ff6561';

// У всех теней светятся глаза. После мирного действия жар сменяется мятным светом.
export function shadowGrid(id: ShadowId, f: Frame) {
  const a = new Ink();
  const cast=f==='cast', ready=f==='ready', hurt=f==='hurt', calm=f==='happy';
  const x=cast?-3:ready?2:hurt?3:0;
  const y=cast?-2:ready?3:hurt?2:f==='breath'?1:0;
  const lift=cast?-6:ready?6:hurt?4:f==='recover'?-4:calm?-2:0;
  const fire=calm?mint:cast?sun:coral;
  const glow=calm?teal:ruby;

  function glare(cx:number,cy:number) {
    for (const k of [-1,1]) {
      const u=cx+k*7;
      a.oval(ink,u,cy,7,5);
      if(f==='blink'||calm) a.line(fire,2,u-4,cy,u,cy+(calm?2:0),u+4,cy);
      else if(hurt) a.line(snow,2,u-3,cy-3,u+2,cy,u-3,cy+2);
      else a.poly(glow,u-5*k,cy,u+6*k,cy-4,u+4*k,cy+3,u-k,cy+4)
        .line(fire,3,u-3*k,cy+1,u+4*k,cy-2).rect(sun,u-2,cy,3,2).rect(white,u-2,cy);
    }
  }
  function gem(u:number,v:number,r:number) {
    a.poly(ink,u,v-r-1,u+r,v,u,v+r+1,u-r,v)
      .poly(glow,u,v-r,u+r-1,v,u,v+r,u-r+1,v)
      .line(fire,2,u-r+2,v,u,v-r+2,u+r-2,v).star(u,v,calm?mint:sun);
  }
  // Опора остаётся на одной линии, даже когда тень взлетает.
  a.oval(ink,36,67,24,2).oval(violet,36,66,19,1);
  a.at(x,y);
  if (id==='vane') {
    // Крылья с лезвиями вместо перьев, внизу воронка из ветра.
    for (const k of [-1,1]) {
      const tip=15+lift;
      a.poly(dark,36,42,36+19*k,tip+6,36+29*k,tip,36+26*k,tip+18,36+20*k,46,36,54);
      for(let i=0;i<3;i++){
        const h=tip+i*10;
        a.poly(i===0?sky:blue,36+9*k,40+5*i,36+21*k,h+7,36+29*k,h,36+27*k,h+10,36+16*k,46+4*i)
          .line(ice,1,36+12*k,39+4*i,36+22*k,h+7,36+29*k,h);
      }
    }
    a.poly(shadow,14,44,55,42,35,66-y,27,64-y)
      .line(sky,3,14,46,22,50,47,48,56,43).line(ice,2,23,56,43,55,48,52)
      .line(blue,3,25,60,43,60,48,56).line(ice,1,28,64,37,64);
    a.poly(violet,17,31,22,17,34,12,56,9,45,19,55,18,46,35,33,45)
      .line(lilac,2,19,26,24,17,35,13,53,10).poly(ink,15,19,32,26,53,16,45,34,31,42,21,35);
    glare(32,29);
    a.poly(bronze,33,32,40,37,23,45,19,42,21,37)
      .poly(gold,32,32,35,36,23,40,20,44,21,37).line(sun,1,21,38,32,32);
    gem(33,19,4);
  } else if (id==='stallion') {
    // Капюшон с рогами, плащ и незамкнутая петля аркана.
    const h=33+lift;
    a.oval(gold,14,h,9,14).oval(ink,14,h,7,12)
      .line(bronze,3,15,h+13,23,56,34,51).line(sun,1,6,h,9,h-10,14,h-14);
    a.poly(ink,34,30,48,33,60,45,65,60,55,56,58,66-y,45,61,39,68-y,29,62,20,66-y,24,45)
      .poly(violet,36,37,49,36,59,48,63,58,55,53,57,62,48,54)
      .poly(plum,35,39,42,44,48,64-y,35,58,25,62,30,47)
      .line(ruby,4,34,39,49,42,58,37+lift,65,40+lift).line(coral,1,46,41,59,36+lift);
    for(const k of [-1,1]) {
      a.poly(bronze,37+9*k,25,37+20*k,14,37+18*k,6,37+15*k,13,37+5*k,17)
        .line(gold,2,37+18*k,7,37+15*k,14,37+7*k,18);
    }
    a.poly(violet,16,36,24,17,36,9,50,20,55,38,36,45)
      .line(lilac,2,18,34,25,17,36,10).poly(ink,20,35,33,19,49,32,36,44);
    glare(34,30);
    a.line(ruby,5,21,36,34,40,51,35).line(coral,2,21,35,34,39,49,34)
      .oval(dark,18,h+12,5).line(gold,2,15,h+11,22,h+10);
    gem(35,45,5);
  } else if (id==='letter') {
    // Раскрытая чернильница, на макушке перо с прорезью.
    const jaw=cast?7:ready?-3:f==='recover'?3:0;
    for(const k of [-1,1]){
      const u=36+23*k;
      a.oval(violet,u,63-y,7,3).line(shadow,6,36,56,u,54,u+3*k,38+lift)
        .oval(violet,u+2*k,36+lift,4,6).oval(lilac,u+2*k,33+lift,1,2);
    }
    a.poly(gold,32,27,39,12,54,5,52,21,42,25).line(sun,2,34,24,40,13,53,6)
      .line(ink,2,52,7,45,16).oval(ink,44,17,2);
    a.rect(ink,15,49,42,17-y).rect(violet,18,55,36,9-y).rect(lilac,20,60,9,2)
      .oval(violet,34,40,21,20).oval(ink,34,40,18,16)
      .rect(shadow,13,41,42,12+jaw).rect(ruby,15,42,38,9+jaw).rect(ink,17,43,34,7+jaw);
    for(let i=0;i<5;i++){
      const u=16+i*7;
      a.poly(snow,u,42,u+5,42,u+2,46+(i%2===0?3:0))
        .poly(ice,u+1,53+jaw,u+5,53+jaw,u+3,50+jaw);
    }
    a.rect(gold,14,40,40,2).rect(bronze,14,54+jaw,40,2).line(lilac,2,15,33,22,24,29,22);
    glare(34,33);
  } else if (id==='rail') {
    // Паровоз с раскалённой топкой и зубчатым путеочистителем.
    for(let i=0;i<4;i++){
      const u=25+i*10,v=20-i*2+Math.round(lift/2);
      a.oval(plum,u,v,9,6).oval(shadow,u+1,v+2,8,5).rect(coral,u-4,v,3);
    }
    a.poly(dark,18,33,15,17,32,17,29,34).rect(ink,13,16,21,6).rect(gold,14,16,19,2)
      .rect(shadow,38,24,21,32).rect(ink,36,22,26,5).rect(ruby,42,28,14,14)
      .rect(fire,48,30,6,9).rect(ink,9,52,53,8);
    for (const u of [19,36,54]){
      a.oval(ink,u,60-y,8).oval(blue,u,60-y,6).oval(ink,u,60-y,4).oval(gold,u,60-y,2);
    }
    a.oval(blue,30,43,20,17).oval(bronze,30,43,18,15).oval(ink,30,43,16,14);
    glare(30,39);
    a.rect(ruby,19,48,22,5).rect(fire,22,49,16,2).rect(red,8,53,43,5).rect(gold,8,53,43);
    for(let j=0;j<6;j++)a.line(blue,4,13+j*7,58,9+j*7,65-y).rect(ice,11+j*7,58,2,3);
    gem(30,28,5);
  } else if (id==='case') {
    // Веер зеркальных осколков с разными углами граней.
    for(const k of [-1,1]) {
      for(let i=0;i<3;i++) {
        const u=36+k*(18+i*5),v=11+i*14+lift;
        a.poly(teal,36+k*8,58,u,v,u+k*2,v+14)
          .poly(sky,36+k*10,53,u,v,u-5*k,v+12)
          .line(ice,1,36+k*10,53,u-5*k,v+12,u,v);
        a.star(u,v+6,white);
      }
    }
    a.poly(shadow,24,37,48,37,57,66-y,36,60,15,66-y)
      .poly(violet,36,38,50,65-y,35,61,19,65-y)
      .poly(lilac,36,40,32,58,24,61);
    a.poly(blue,17,27,24,10,36,19,48,10,55,27,36,46)
      .poly(ink,19,27,36,23,52,27,36,43).poly(ice,28,22,36,5,44,22)
      .poly(sky,36,5,44,22,36,20).line(white,2,20,24,36,21,51,24);
    glare(36,31);
    gem(36,20,5);
    gem(36,47,7);
  } else if (id==='deer') {
    // Узловатые корни и глаз, за которым нужно следить в испытании.
    for(const k of [-1,1]){
      const u=36+24*k;
      a.line(shadow,7,36,45,u,27,u-2*k,14+lift).line(bronze,2,36,42,u,26,u-2*k,14+lift)
        .line(plum,4,u,25,u+5*k,18+lift).line(plum,4,u,28,u-10*k,14+lift)
        .oval(teal,u-3*k,12+lift,5,2).rect(mint,u-3*k,10+lift,3);
      for(let i=0;i<2;i++){
        const b=36+k*(12+i*12);
        a.line(shadow,8,36+8*k,46,b,57,b-3*k,63-y,b+2*k,65-y)
          .line(bronze,2,36+8*k,46,b-2,57,b-5*k,64-y);
      }
    }
    a.poly(plum,17,25,28,31,36,15,42,26,54,19,50,53,40,49,34,62,28,52,21,55)
      .line(bronze,2,18,27,25,33,36,17).line(gold,1,21,32,23,47,28,42)
      .oval(ink,35,37,15,11).oval(glow,35,37,12,8);
    const r=f==='blink'||hurt||calm?1:cast?9:6;
    a.oval(fire,35,37,11,r).oval(ink,33,37,3,r).star(30,35)
      .line(teal,4,20,29,28,28,32,21).line(mint,1,20,28,28,27,32,21)
      .line(ink,2,27,49,32,52,42,49);
    if(hurt)a.line(white,2,30,32,39,42);
  } else if (id==='catfish') {
    // Глубоководный хищник, светящаяся приманка и загнутые щупальца.
    for(const k of [-1,1]){
      const u=36+24*k;
      a.line(dark,8,36,52,u-5*k,62-y,u+k,55,u+k,43+lift)
        .line(teal,3,36,52,u-5*k,62-y,u+k,55,u+k,43+lift)
        .oval(teal,u,42+lift,4).oval(mint,u,41+lift,2);
      a.poly(blue,36+10*k,52,36+29*k,23,36+27*k,38)
        .line(sky,1,36+14*k,44,36+29*k,23);
    }
    const h=19+lift;
    a.line(teal,4,38,29,38,14,30,7,18,8,12,h).line(mint,1,38,21,38,14,30,7,18,8,12,h)
      .oval(gold,12,h,5).oval(sun,11,h-1,3).star(10,h-2,white)
      .oval(blue,35,42,21,20).oval(teal,33,43,20,18).oval(ink,33,44,17,16)
      .oval(ruby,32,50,14,9).oval(ink,32,51,12,7);
    for(let i=0;i<5;i++){
      const u=20+i*5;
      a.poly(ice,u,44,u+4,43,u+2,48+i%2*3).poly(snow,u+1,56,u+4,56,u+2,52);
    }
    glare(33,36);
    a.line(mint,2,20,29,32,25,41,26).rect(sky,46,29,3,2);
  } else {
    // Корона из карандашей, мантия с разметкой и белая резинка с красным краем.
    for(const k of [-1,1]){
      const u=36+25*k,h=40+lift;
      a.poly(ruby,36,35,36+14*k,36,36+28*k,66-y,36,60)
        .line(gold,2,36+13*k,36,36+26*k,64-y,36+14*k,61)
        .line(shadow,8,36,39,u,h).oval(blue,u,h,5).oval(ice,u,h-1,3)
        .star(u,h-7,fire);
      for(let j=0;j<4;j++)a.rect(sun,36+(16+j*2)*k,47+j*4,2,1);
    }
    a.poly(ink,23,33,49,33,48,61,36,67-y,24,61).line(violet,3,24,38,36,62,47,38)
      .rect(sky,16,18,39,24).rect(snow,16,18,34,20).rect(white,16,18,4,17)
      .rect(ruby,16,34,39,8).rect(coral,16,34,34,5).rect(ink,18,23,32,11);
    glare(34,28);
    for(const u of [20,34,48]){
      const h=u===34?5:9;
      a.poly(gold,u-4,19,u-4,h+5,u,h,u+4,h+5,u+4,19)
        .line(sun,2,u-3,18,u-3,h+5,u,h).rect(ink,u-1,h,3,3);
    }
    a.rect(bronze,14,15,40,6).rect(sun,14,15,40,2);
    gem(34,17,5);
    gem(36,48,6);
  }
  return a.finish();
}
