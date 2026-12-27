import {Ink,ink,snow,white,gold,sun,bronze,dark,blue,sky,ice,teal,mint,type Frame} from './spriteInk';

export function beast(id:string,f:Frame,phase?:number){
  const a=new Ink(),deer=id==='deer',wolf=id==='wolf',horse=id==='stallion';
  const cast=f==='cast',ready=f==='ready',hurt=f==='hurt',happy=f==='happy';
  const goldCoat=horse && happy;
  const light=goldCoat?snow:deer?white:wolf?sky:'#dadbe1';
  const fur=goldCoat?sun:deer?ice:wolf?blue:'#aaa9b5';
  const shade=goldCoat?gold:deer?sky:wolf?dark:'#716e81';
  const mane=goldCoat?bronze:deer?blue:dark;
  const rise=cast?3:ready?-2:hurt?1:f==='breath'||f==='recover'?1:0;
  const h=wolf?10:0;
  const lean=cast?-4:hurt?4:ready?2:0;
  // Две пары ног, скакательный сустав, ближнее копыто поднимается перед ударом.
  function leg(x:number,y:number,knee:number,foot:number,far=false,lift=0){
    const mid=56+Math.floor(h/2)-Math.floor(lift/2),end=67-lift;
    const c=far?mane:shade;
    a.line(ink,4,x,y,knee,mid,foot,end).line(c,3,x,y,knee,mid,foot,end)
      .poly(c,x-4,y,x+3,y-2,knee+2,mid,knee-1,mid);
    if(!far)a.line(fur,2,x-2,y,knee-1,mid,foot-1,end-2).line(light,1,x-2,y-1,knee-1,mid-1);
    a.poly(ink,foot-2,end-1,foot+1,end-1,foot+1,end+2,foot-4,end+2)
      .rect(far?blue:gold,foot-2,end-1,3);
  }
  // Диагональные пары ног чередуются во время пробежки по поляне.
  const stride=phase===undefined?0:[-5,0,5,0][phase];
  const up=phase===1?6:0,down=phase===3?6:0;
  leg(31,43+h,34-stride,36-stride,true,down);
  leg(50,43+h,48+stride,43+stride,true,up);
  const y=39+h+rise;
  const tail=f==='breath'||cast?-4:ready?3:0;
  a.poly(mane,48,y-6,57,y-4,63,y+3,65,y+10+tail,69,y+14+tail,62,y+13+tail,64,y+17+tail,57,y+12+tail,54,y+4)
    .line(shade,2,53,y-4,60,y+1,62,y+8+tail,65,y+12+tail).line(fur,1,55,y-4,61,y+1,64,y+8+tail);
  a.oval(shade,40,y,17,wolf?7:9).oval(fur,41,y-2,16,wolf?5:7)
    .poly(light,27,y-7,40,y-7,50,y-9,54,y-7,42,y-5,30,y-4)
    .oval(fur,28,y,8,9).oval(fur,52,y,6,7);
  leg(51,y+1,55-stride,56-stride,false,down);
  const lift=ready?9:cast?5:0;
  leg(26,y+3,ready?18:cast?17:25+stride-up,ready?24:cast?14:23+stride,false,lift+up);
  a.poly(shade,45,y+1,48,y+5,49,y+9,54,y+9,57,y+4,54,y+5,51,y+3)
    .line(light,1,51,y-6,55,y-4,56,y-1);
  const hx=17+lean+(deer&&cast?3:0),hy=(deer?27:horse?23:41)+(cast?10:ready?-3:happy?4:rise);
  a.poly(mane,hx-2,hy-5,hx+7,hy-8,34,y-10,40,y-7,34,y-7,36,y-2,27,y+4)
    .poly(fur,hx-5,hy,hx+5,hy-4,32,y-5,32,y+3,26,y+9,20,y+4)
    .poly(light,hx-4,hy+2,hx+1,hy+3,25,y-4,23,y,29,y+1,26,y+6,22,y+3)
    .poly(shade,hx+4,hy,hx+7,hy-4,33,y-6,28,y-5,33,y,27,y-2);
  if(deer){
    for(const d of [-1,1]){
      const root=hx+2*d;
      const pts=[root,hy-5,hx+8*d,hy-11,hx+10*d,hy-16,hx+10*d,hy-21];
      a.line(bronze,3,...pts).line(gold,2,...pts).line(sun,1,...pts);
      for(const [u,v,k] of [[6,10,-1],[10,15,-1],[10,13,1]]){
        a.line(gold,2,hx+u*d,hy-v,hx+(u+3*k)*d,hy-v-3,hx+(u+3*k)*d,hy-v-6)
          .rect(sun,hx+(u+3*k)*d,hy-v-6,1,3);
      }
    }
    a.star(hx,hy-12,mint);
    for(const [x,dy] of [[35,-2],[39,1],[43,-3],[47,-1],[52,-4],[53,1],[45,3]])a.rect(white,x,y+dy,2);
  }else if(horse){
    a.poly(dark,hx+1,hy-6,hx+8,hy-9,36,y-12,32,y-12,39,y-7,31,y-8,33,y-4,27,y-6)
      .line(blue,2,hx+5,hy-6,hx+9,hy-5,33,y-10).line(sky,1,hx+7,hy-7,35,y-12);
  }
  a.at(hx,hy);
  const long=horse?10:deer?6:4;
  a.poly(shade,-5,-3,-5,-10,0,-5,7,-8,4,-1,6,4,-2,6,-8,long+2,-11,long,-7,1)
    .poly(fur,-5,-4,1,-5,6,-7,4,0,3,4,-3,5,-7,long+1,-10,long-1,-6,1)
    .poly(light,-5,-4,-2,-4,-5,2,-7,long,-10,long-2)
    .line(mane,1,2,-3,5,-6).rect(ink,-11,long-1,4,3).rect(blue,-10,long-1,2)
    .line(mane,1,-8,long+2,-4,long).eye(f,-2,1);
  if(horse)a.poly(mane,-1,-6,4,-6,0,-2,-5,-2,-7,0,-6,-5).rect(blue,-5,-5,5);
  if(!wolf)a.line(teal,3,0,8,6,4).line(mint,1,0,7,6,3).star(0,9);
  return a.finish();
}

export function catfish(f:Frame){
  const a=new Ink(),cast=f==='cast',open=cast||f==='hurt',swish=f==='breath'||f==='ready';
  const y=swish?12:cast?24:f==='recover'?20:17;
  a.poly(dark,36,56,48,45,56,34,54,y+6,46,y-3,56,y+1,60,y+6,68,y+1,65,y+14,61,46,54,57)
    .poly(teal,43,54,53,44,58,34,55,y+7,50,y+1,60,y+9,66,y+4,62,y+16,59,44,54,53)
    .line(mint,1,47,47,54,40,56,34,55,y+11).line(sky,2,58,40,61,33,60,y+12)
    .poly(blue,18,40,32,28,30,33,43,28,42,35,55,34,49,45);
  a.at(cast?-3:f==='hurt'?3:0,swish?1:0);
  a.oval(dark,31,49,24,14).oval(teal,30,46,22,11).oval(sky,28,43,19,7)
    .poly(ice,11,43,17,38,25,36,38,37,29,38,18,42)
    .poly(blue,38,41,50,44,47,49,42,52,48,56,33,54)
    .oval(ice,24,55,16,7).oval(ink,19,53,12,open?6:2)
    .line(snow,2,8,51,15,49,25,49,31,51).line(white,1,8,54,14,open?59:55,25,open?59:55)
    .oval(dark,18,43,4,4).oval(gold,18,43,3,3).eye(f,18,43);
  for(let i=0;i<6;i++)a.rect(mint,31+i*3,39+i%3*2,2);
  a.poly(dark,34,50,52,48,46,52,51,54,38,59,31,55)
    .line(sky,2,33,52,46,50).line(teal,1,35,55,45,53);
  a.line(sun,1,13,49,7,45,5,39,6,36).line(sun,1,21,50,33,47,44,46,55,50,59,swish?54:58)
    .line(ice,1,12,54,7,55,5,61,8,64).line(ice,1,26,53,36,59,45,60,54,swish?56:60);
  a.at().poly(dark,5,65,20,61,44,61,61,55,57,62,68,65,49,69,16,69)
    .line(teal,3,8,65,27,66,50,64,61,60).line(mint,1,13,64,23,65,36,64,46,65,57,62)
    .rect(ice,15,67,12).rect(sky,41,67,9).rect(white,53,64,6);
  return a.finish();
}
