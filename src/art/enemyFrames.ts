import {Ink,ink,shadow,plum,snow,white,gold,sun,bronze,red,dark,blue,sky,ice,teal,mint,type Frame} from './spriteInk';
import {beast,catfish} from './beasts';
import {keeper} from './keepers';
import {isShadow} from '../data/shadows';
import {shadowGrid} from './shadows';

export function enemyGrid(id:string,f:Frame){
  return isShadow(id) ? shadowGrid(id,f) : residentGrid(id,f);
}

export function residentGrid(id:string,f:Frame){
  if(['deer','wolf','stallion'].includes(id))return beast(id,f);
  if(id==='catfish')return catfish(f);
  if(['scarecrow','vane','rail','case','surveyor','lost'].includes(id))return keeper(id,f);
  const a=new Ink();
  const cast=f==='cast', ready=f==='ready',hurt=f==='hurt',happy=f==='happy';
  const x=cast?-5:ready?3:hurt?4:0;
  const y=cast?-3:ready?4:hurt?2:f==='breath'||f==='recover'?1:0;
  const flap=ready?7:cast?-10:f==='breath'?-3:f==='recover'?4:happy?-5:0;
  function eyes(l:number,r:number,h:number){
    for(const i of [l,r])a.oval(happy?mint:snow,i,h,4,5).eye(f,i-1,h);
  }
  if(id==='moth'||id==='gadfly'){
    const moth=id==='moth';
    a.at(x,y);
    for(const k of [-1,1]){
      const t=32+flap;
      a.oval(blue,36+17*k,52,8,8).oval(moth?gold:teal,36+17*k,52,6,6)
        .oval(ink,36+17*k,52,3).star(36+17*k,52)
        .poly(moth?gold:sky,36,47,36+20*k,t,36+27*k,t+1,36+25*k,t+11,36+19*k,49,36,53)
        .poly(moth?snow:ice,36,46,36+20*k,t+1,36+25*k,t+2,36+19*k,t+11,36,50)
        .line(white,2,36+8*k,44,36+21*k,t+3).line(ink,2,36,46,36+7*k,32,36+10*k,30);
      if(moth)a.oval(plum,36+18*k,t+7,4).oval(gold,36+18*k,t+7,2);
      a.line(dark,2,36,55,36+k*10,62-y,36+k*14,68-y).rect(gold,34+k*14,68-y,5,2);
    }
    a.oval(dark,36,53,9,10).rect(gold,29,58,14,2).oval(shadow,36,48,12,9);
    eyes(30,41,47);
    a.rect(moth?gold:mint,33,53,5,2);
  }else if(id==='pigeon'){
    for(const i of [30,39])a.line(red,2,i,68,i+x,59+y).rect(gold,i-5,68,7,2);
    a.at(x,y).poly(dark,29,56,55,45,62,46,50,55,39,59)
      .oval(blue,34,53,17,9).oval(ice,32,52,15,9)
      .oval(teal,24,47,9,9).oval(blue,23,40,9,8).oval(sky,21,39,7)
      .poly(gold,8,43,15,39,16,44).eye(f,19,40).line(mint,2,20,50,25,51,31,47)
      .poly(blue,29,49,40,45,59,42+flap,46,54+flap,35,56)
      .line(dark,2,47,46+flap,42,52+flap).line(ice,2,31,49,37,47,44,47+flap);
  }else if(id==='hush'){
    // Витки строки с петлями пера. При замахе вихрь расправляется.
    const phase=flap*.31+(f==='blink'?1:hurt?2:0);
    a.oval(shadow,36,68,10,1).rect(ice,32,68,8);
    for(let i=0;i<10;i++){
      const path:number[]=[];
      const width=7+i*1.7+(cast?2:0);
      for(let j=0;j<=96;j++){
        const angle=j*Math.PI/48+phase+i;
        const radius=width+Math.sin(j*.74+i)*3;
        path.push(Math.round(36+x+Math.cos(angle)*radius+Math.sin(i+phase)*2),
          Math.round(57-i*3+y+Math.sin(angle)*5+Math.cos(j*.74)*3));
      }
      a.line(['#dcd6f3','#b2b4d7','#fff2da','#ebe6f4'][i%4],i%3?1:2,...path);
    }
    for(let i=0;i<3;i++)a.oval(white,24+i*10+x,13+y+Math.round(3*Math.sin(i+phase)),2);
    a.at(x,y);
    eyes(29,42,37);
    a.line(ink,2,31,44,35,happy?47:44,40,44);
  }else if(id==='wave'||id==='draft'||id==='reed'){
    const sea=id==='wave',reed=id==='reed',tone=sea||reed?teal:blue;
    a.oval(dark,36,66,27,3).oval(tone,36,65,23,2).rect(mint,20,65,9).rect(ice,43,67,8);
    if(reed){
      for(const i of [0,1,2,3,4]){
        const b=19+i*9,h=25+i%3*6,d=b+x+Math.max(-8,flap);
        a.line(teal,3,b,65,b+x,46,d,h).line(mint,1,b-1,63,d-1,h)
          .line(bronze,5,d,h,d-1,h-9).line(gold,2,d-1,h-1,d-2,h-9);
      }
    }
    a.poly(tone,17,65,24+x,46+y,44+x,42+y,47,56,58,65);
    a.at(x,y);
    if(sea&&f==='recover')a.oval(ice,10,29,2).rect(white,19,24,2,2);
    if(sea)a.poly(teal,10,42,21,29,36,26,49,34,55,55,60,65-y,31,55,32,40)
      .line(ice,4,10,42,21,29,36,26,49,34,55,55).oval(white,16,36,6).oval(ice,24,30,5);
    a.oval(tone,32,50,18,13).oval(reed?teal:sky,30,49,16,12).line(ice,2,19,43,25,39,33,39);
    eyes(23,36,49);
    a.oval(ink,29,56,3,cast?3:1);
    if(id==='draft')a.line(ice,2,43,45,54,35+flap,60,40+flap,56,44+flap).line(white,2,48,53,60,55);
  }else if(id==='letter'||id==='photo'||id==='typo'){
    const letter=id==='letter',typo=id==='typo';
    a.rect(dark,17,65,38,5).rect(sky,18,65,36,3);
    a.at(x,y);
    if(letter){
      const top=23+flap;
      a.rect(ice,17,top,38,33).rect(snow,18,top+1,36,32);
      for(let j=top+5;j<37;j+=4)a.rect(blue,22,j,j%3?25:17);
      a.rect(ice,10,39,52,27-y).rect(snow,11,40,49,23-y)
        .line(sky,2,11,40,35,57,60,40).line(sky,1,11,63-y,26,53,42,53,60,63-y)
        .oval(bronze,35,57,5).oval(red,35,56,4).star(35,56)
        .rect(teal,52,40,7,8).star(55,44,white);
      a.eye(f,23,47).eye(f,43,47);
    }else if(typo){
      a.rect('#b18b5c',14,14,44,55-y).rect('#fff4ca',15,15,42,52-y)
        .poly('#d9b880',48,14,57,23,48,23).line('#a78957',1,48,14,48,23,57,23);
      for(let i=0;i<5;i++)a.rect('#ead9ac',18,29+i*8,36);
      const left=25+(hurt?2:0),top=26,bottom=60;
      // Общая высота градиента для стойки и всех трёх штрихов.
      a.rect('#b9a783',left-1,top-1,23,7).rect('#b9a783',left-1,top,7,35);
      for(let j=top;j<=bottom;j++){
        const tone=Math.round(255*(bottom-j)/(bottom-top)).toString(16).padStart(2,'0');
        const w=j<31||j>=56?22:j>=41&&j<=45?18:5;
        a.rect('#'+tone.repeat(3),left,j,w);
      }
      const offset=happy?0:f==='blink'?4:2;
      for(const i of [0,1])a.oval('#615f64',30+i*10+offset,20+Math.round(flap*.25)+i*offset,2);
    }else{
      a.rect(bronze,14,24,43,42-y).rect(snow,15,25,41,39-y).rect(plum,18,28,35,29)
        .rect(gold,18,29,34,2).rect(blue,22,33,23,20).rect(ice,23,34,20,17)
        .oval(bronze,32,42,8).oval(gold,32,43,7).rect(bronze,25,37,11,4)
        .rect(red,26,49,12,4).rect(gold,19,53,32,2).line(blue,1,21,60-y,34,60-y);
      if(happy)a.eye(f,29,43).eye(f,35,43).line(ink,1,30,46,32,47,34,46);
      else a.line(snow,2,24,44,39,41,26,47,39,45);
      if(f!=='blink')a.star(46,36+flap,sun);
    }
  }else if(id==='saddle'||id==='nut'||id==='horn'){
    const saddle=id==='saddle',nut=id==='nut';
    for(const i of [25,47])a.line(ink,5,i,67,i+x,54+y).rect(bronze,i-6,66,11,4).rect(gold,i-5,66,9);
    a.at(x,y);
    if(saddle){
      a.poly(bronze,13,32,20,32,26,41,45,41,53,31+flap,59,31+flap,52,57,22,57)
        .line(gold,2,14,33,20,33,26,42,45,42,54,32+flap,58,32+flap)
        .line(ink,3,45,45,45,57,40,62,51,62,45,57).rect(ice,40,61,12,2);
      eyes(25,37,50);
    }else if(nut){
      a.poly(blue,13,49,24,34,45,34,56,49,45,62,24,62).line(ice,3,15,49,25,35,45,35)
        .line(dark,3,16,51,24,60,45,60,54,49).oval(ink,34,52,7,cast?7:5).rect(sky,31,55,6);
      eyes(25,42,43);
      a.star(46,39+flap);
    }else{
      a.rect(dark,26,42,32,15).rect(gold,25,42,33,4).rect(bronze,46,46,11,9)
        .poly(bronze,16,31+flap,40,43,40,55,16,63)
        .line(gold,3,17,32+flap,37,43).oval(gold,16,47+Math.floor(flap/2),6,16-Math.floor(flap/2))
        .oval(ink,15,47+Math.floor(flap/2),4,13-Math.floor(flap/2));
      eyes(30,41,47);
    }
  }else throw Error('Нет кадров для '+id);
  if(id==='photo'||id==='nut'||id==='letter')a.star(55,32+flap,cast?mint:sun);
  return a.finish();
}
