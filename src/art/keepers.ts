import {Ink,ink,shadow,snow,white,gold,sun,bronze,red,dark,blue,sky,ice,teal,mint,type Frame} from './spriteInk';

export function keeper(id:string,f:Frame){
  const a=new Ink(), cast=f==='cast', ready=f==='ready',hurt=f==='hurt',happy=f==='happy';
  const x=cast?-4:ready?2:hurt?4:0;
  const y=ready?3:cast?-2:hurt?2:f==='breath'||f==='recover'?1:0;
  const c=happy?mint:sun;
  const lift=ready?5:cast?-11:f==='recover'?-4:happy?-7:0;
  function boots(w:number){
    for(const k of [-1,1]){
      const b=36+k*w;
      a.at().line(ink,9,b,65,b+x,50).line(blue,6,b,64,b+x,50)
        .rect(ink,b-8,65,14,5).rect(shadow,b-6,62,12,6).rect(bronze,b-7,65,8,2).rect(gold,b-4,63,8);
    }
    a.at(x,y);
  }
  if(id==='scarecrow'){
    a.rect(shadow,33,35,6,35).rect(bronze,34,44,2,25).line(gold,1,33,68,28,64,31,68);
    for(const k of [-1,1]){
      const h=39+lift+(k===1?y:0),u=36+26*k;
      a.at().line(ink,9,36,37,u,h).line(blue,7,36,37,u,h).line(sky,2,35,35,u,h-2);
      for(const i of [-3,0,3])a.line(i?gold:sun,2,u,h+i,u+5*k,h+i*2);
    }
    a.at(x,y);
    for(let i=25;i<48;i+=3)a.line(i%2?gold:sun,2,i,48,i-1,54+i%4);
    a.poly(dark,23,32,46,32,47,50,39,52,34,49,22,51).rect(blue,24,35,19,13).rect(ice,33,36,1,12)
      .rect(red,38,41,5,5).rect(sun,39,42,2,2).rect(red,23,31,22,5).line(gold,1,23,33,31,35,42,32);
    a.oval(bronze,33,23,13,10).oval(gold,31,22,11,9).oval('#ed7126',31,22,7,9)
      .line(sun,1,24,22,24,26,26,28).eye(f,25,23).eye(f,36,23)
      .line(ink,1,26,27,30,29,37,happy?26:28).rect(ink,32,28,1,3)
      .poly(bronze,12,18,22,14,24,6,40,7,44,16,57,19,52,21,12,20)
      .rect(gold,24,8,15,6).rect(red,22,13,21,3).rect(sun,14,17,37,2)
      .line(ice,2,41,14,49,7,53,6).rect(white,46,7,4,2);
  }else if(id==='vane'){
    a.rect(dark,22,65,28,5).rect(bronze,26,62,20,5).rect(gold,27,62,18).rect(blue,33,30,6,32)
      .rect(ice,34,33,1,28).line(dark,3,17,46,36,58,55,46).rect(ink,14,44,44,4).rect(gold,14,44,44)
      .rect(gold,32,48,8,3).oval(gold,36,39,4).rect(bronze,8,34,55,4).rect(sun,9,34,54)
      .poly(gold,3,35,14,29,13,41).poly(bronze,56,35,66,29,66,41);
    a.line(bronze,2,30,33,30+x,26+y,40+x,26+y,40,33);
    a.at(x,y);
    for(const i of [0,1,2]){
      const t=13+i*6+Math.max(-5,lift);
      a.line(dark,5,42,24,52+i*3,t,57+i*2,t+2).line(teal,3,42,24,52+i*3,t,57+i*2,t+2).rect(mint,52+i*3,t,3);
    }
    a.oval(bronze,35,23,14,7).oval(gold,36,22,10,6).line(dark,3,33,24,43,22).line(sun,1,33,20,40,19)
      .oval(red,23,10,6,4).rect(red,18,5,3,4).rect(red,24,5,3,4).oval(gold,24,17,7,8)
      .poly(sun,10,17,19,14,19,19).eye(f,22,15).oval(red,19,22,2,3);
  }else if(id==='rail'){
    boots(14);
    for(const k of [-1,1]){
      const u=k<0?12:58,h=45+lift;
      a.line(blue,7,k<0?24:46,38,u,h);
      a.line(ink,9,36,36,u,h).line(blue,6,36,36,u,h)
        .rect(ink,u-6,h-4,13,13).rect(bronze,u-5,h-3,11,9).rect(gold,u-5,h-3,11,2).rect(sun,u-4,h,2,4);
    }
    a.rect(ink,18,23,36,34).rect(blue,20,23,32,33).rect(dark,25,29,22,22)
      .rect(sky,20,26,2,24).rect(ink,25,31,22,10);
    for(const i of [27,39]){
      a.rect(c,i,34,6,f==='blink'||hurt?1:5).rect(white,i,34,4);
      if(ready||cast)a.line(ink,2,i-1,32,i+6,30);
    }
    for(const j of [16,50]){
      a.rect(ink,12,j,48,10).rect(bronze,13,j+1,46,7).rect(gold,13,j+1,45,2).rect(snow,14,j+1,17);
      for(let i=16;i<=55;i+=9)a.rect(shadow,i,j+4,3,3).rect(sun,i,j+4,2,2);
    }
    for(let i=27;i<46;i+=4)a.rect(sky,i,44,2,happy?2:4);
    a.oval(ink,36,15,7).oval(gold,36,15,5).oval(c,36,15,3).star(36,15);
  }else if(id==='case'){
    boots(16);
    a.rect(shadow,13,17,46,42).rect(bronze,15,18,42,37).rect(ink,18,18,36,35)
      .rect(dark,19,20,33,31).rect(blue,21,21,30,17).rect(bronze,18,39,35,2)
      .rect(gold,18,39,35).rect(shadow,11,54,50,7).rect(bronze,12,54,48,5)
      .rect(gold,13,54,45).rect(gold,35,56,3,2)
      .poly(shadow,10,19,10,14,26,12,35,6,45,12,61,14,61,19)
      .rect(bronze,11,14,49,4).rect(gold,12,14,47).star(35,12)
      .line(sky,1,20,29,27,22).line(ice,2,20,34,25,29).line(sky,1,44,49,51,42)
      .oval(ice,25,46,3,4).rect(gold,32,45,4,6).rect(red,39,43,3,8);
    for(const i of [30,42])a.oval(c,i,30,4,5).eye(f,i-1,30);
    const u=15,h=36+lift;
    a.line(ink,5,15,48,u,h).line(gold,3,15,48,u,h).oval(ink,u,h,9).oval(gold,u,h,8).oval(teal,u,h,6)
      .line(ice,2,u-4,h,u,h-4).star(u+2,h+2,mint);
  }else{
    const lost=id==='lost',coat=lost?teal:blue;
    boots(8);
    a.at(x,y+(lost?4:0));
    if(lost)a.rect(ink,44,26,13,23).rect(bronze,45,27,11,21).rect(gold,46,30,10,2);
    a.poly(ink,25,26,44,25,53,lost?50:57,35,55,20,lost?49:56)
      .poly(coat,26,27,43,27,50,lost?48:54,36,52,23,lost?46:53)
      .poly(dark,36,30,44,28,48,53,40,51).line(gold,1,27,31,29,50,25,51);
    for(const j of [36,41,46])a.rect(sun,32,j,2,2);
    if(lost)a.rect(dark,26,47,19,6);
    a.rect(lost?red:teal,24,27,21,6).line(lost?gold:mint,2,25,30,37,32,43,29);
    a.oval(lost?bronze:ice,34,21,12,10).oval(gold,30,20,9,8).rect(snow,20,21,5,3)
      .eye(f,26,20).eye(f,34,20);
    if(!lost)a.poly(ice,22,24,30,26,39,21,36,31,26,37,27,32,23,33)
      .line(white,2,22,24,28,23,32,25).line(white,1,24,27,27,32);
    a.oval(dark,34,13,12,8).rect(coat,24,9,20,6).rect(gold,22,13,23,2)
      .rect(ink,15,15,31,2).rect(sky,17,14,15).star(38,11);
    const h=42+lift;
    a.line(ink,8,42,34,45,42,34,h).line(coat,6,42,34,45,42,34,h).oval(gold,34,h,3)
      .poly(bronze,9,h-10,17,h-6,23,h-9,31,h-6,31,h+7,23,h+4,16,h+7,9,h+4)
      .poly(snow,10,h-9,17,h-5,23,h-8,30,h-5,30,h+5,23,h+3,16,h+5,10,h+3)
      .line(teal,1,12,h,17,h+2,20,h-2,24,h).star(25,h,red).oval(gold,11,h+2,2);
    if(!lost)a.line(ink,3,34,h,21,h-15).line(gold,1,34,h,21,h-15).rect(white,21,h-15,2);
  }
  return a.finish();
}
