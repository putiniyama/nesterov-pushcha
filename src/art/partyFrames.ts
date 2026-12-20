import {Ink,ink,shadow,plum,snow,gold,sun,bronze,red,blue,sky,teal,mint,type Frame} from './spriteInk';

const skin='#ffcb92',rose='#e08061',auburn='#892f30',copper='#d94c23',orange='#ff8036',leather='#784032';
function boot(a:Ink,x:number,y:number){
  a.at(x,y).poly(ink,-3,-6,2,-6,3,-3,6,-2,6,0,-3,0)
    .rect(leather,-2,-5,5,4).rect(bronze,0,-3,3,2).rect(gold,1,-5,2).rect(plum,-2,-1,7);
}

export function nikaBattle(f:Frame, role='nika'){
  const [fabric, light, shade] = role==='tracker' ? ['#428b68','#9ce79d','#22544c']
    : role==='musician' ? ['#935eba','#f4afea','#50346d']
    : role==='master' ? ['#d05a31','#ffba69','#873535'] : [gold,sun,bronze];
  const a=new Ink();
  const low=f==='down', guard=f==='defend', wind=f==='ready', hit=f==='strike'||f==='cast';
  const crouch=low?9:guard?4:wind||hit||f==='hurt'?2:f==='breath'||f==='recover'?1:0;
  const lean=hit?4:f==='hurt'?-4:wind?-3:low||f==='step'?2:0;
  const stride=wind||hit||f==='step'||f==='swing'?4:0;
  // Дальняя нога остаётся опорной при выпаде.
  const back=28,front=40+stride;
  a.line(ink,8,32,53,back,64).line(blue,5,32,53,back,64);
  boot(a,back,69);
  a.at().line(ink,8,37,53,front+1,56+crouch,front,64).line(blue,5,37,53,front+1,56+crouch,front,64);
  boot(a,front,f==='step'?66:69);
  a.at(lean,crouch);
  // Хвост, лента, плащ и подкладка.
  const tail=hit?-4:f==='breath'||wind?2:0;
  a.poly(shadow,27,22,18,22,14,27,13,34+tail,9,37+tail,14,37+tail,12,41+tail,21,37+tail,24,28)
    .poly(auburn,24,23,19,23,16,26,14,34+tail,19,33+tail,17,37+tail,22,33+tail)
    .line(copper,2,22,24,18,26,16,31+tail).rect(orange,18,25,3,1)
    .rect(teal,21,22,4,6).rect(mint,21,22,2,4);
  const hem=hit||wind||f==='swing'?17:21;
  a.poly(shade,28,36,39,37,44,53,34,56,hem,54,25,46)
    .poly(fabric,28,37,38,38,42,51,32,53,hem+2,52,26,44)
    .poly(light,35,39,39,40,42,50,39,50)
    .line(snow,1,hem+4,52,34,53,41,51).line(bronze,1,36,41,38,50)
    .rect(ink,38,44,2).rect(ink,39,48,2);
  // Сумка через плечо.
  a.line(leather,3,38,38,25,48).line(orange,1,38,37,25,47)
    .rect(ink,20,46,12,9).rect(leather,21,47,10,7).rect(bronze,21,47,10,3)
    .rect(skin,22,47,8).rect(ink,25,49,3,3).rect(sun,26,50);
  a.poly(teal,26,35,40,35,41,39,34,41,26,38,20,42,14,41,21,36)
    .line(mint,1,26,36,36,38,40,37).line(sky,1,16,40,22,37);
  // Голова и пряди. Наклон головы не сдвигает подошвы.
  a.at(lean+(guard||low?2:0),crouch+(guard||low?2:0));
  a.poly(shadow,22,24,25,18,31,15,39,16,45,21,46,28,42,34,34,38,24,35,21,37,23,30)
    .poly(auburn,23,24,26,19,32,16,40,18,45,24,41,29,32,30,30,35,24,34)
    .poly(rose,30,25,43,22,45,31,40,36,33,35,30,32,27,31,27,28,31,28)
    .poly(skin,33,24,43,23,44,31,41,35,36,35,32,31)
    .rect(snow,42,27,2,3).rect(rose,35,31,3).rect(skin,28,29,3,2)
    .poly(copper,23,25,27,19,32,17,40,18,46,23,40,22,42,25,36,23,31,29,30,25,25,30,26,25)
    .poly(orange,25,23,29,19,36,18,40,20,34,20,31,23,31,21)
    .line(sun,1,27,20,31,18,35,18).rect(skin,25,22,2).rect(orange,29,24,2)
    .line(ink,1,33,24,31,28,32,32).eye(f,39,29);
  if (role==='tracker') {
    a.poly(ink,22,21,26,13,37,11,43,19,51,20,48,23,25,23)
      .poly(fabric,25,20,28,14,36,13,41,20).rect(leather,25,18,17,2)
      .rect(light,24,20,25,2).line(snow,2,28,18,22,12,22,10);
  } else if (role==='musician') {
    a.line(ink,4,28,26,28,18,33,14,40,15,44,20).line(light,2,28,26,28,18,33,14,40,15,44,20)
      .oval(ink,28,28,5,6).oval(fabric,28,28,4,5).oval(light,28,28,2,3);
  } else if (role==='master') {
    a.line(leather,4,23,23,43,18);
    for (const x of [33,42]) a.oval(ink,x,19,5,5).oval(gold,x,19,4).oval(blue,x,19,3).rect(snow,x-1,17,2);
  }
  if(f==='happy'||f==='cheer'||f==='spare')a.line(auburn,1,39,32,41,33,43,32);
  else a.rect(auburn,40,33,2);
  a.at(lean,crouch);
  const book=f==='act'||f==='write';
  const high=f==='cheer'||f==='item';
  const [hx,hy]=wind?[22,31]:f==='swing'?[41,22]:hit?[50,41]:guard?[39,43]:book?[40,40]:high?[47,f==='item'?30:26]:f==='spare'?[49,40]:low?[36,50]:[38,46];
  const elbow=wind?24:hit?41:high?39:32;
  const ey=wind?39:hit?42:high?36:47;
  a.line(ink,8,30,40,elbow,ey,hx,hy).line(shade,6,30,40,elbow,ey,hx,hy)
    .line(fabric,4,30,39,elbow,ey-1,hx,hy-1).line(light,1,29,38,elbow,ey-3,hx,hy-2);
  if(guard){
    a.rect(ink,40,32,10,19).rect(leather,41,33,8,17).rect(gold,42,34,6,15)
      .rect(teal,43,35,4,13).rect(snow,48,34,1,15).star(45,41);
  }else if(book){
    a.poly(ink,34,43,42,44,51,41,49,48,43,50,35,49)
      .poly(snow,35,44,42,45,50,42,48,47,42,49,36,47)
      .rect(bronze,42,45,1,4).rect(blue,37,46,3).rect(blue,44,46,3);
  }
  if(!guard&&!low&&!high&&f!=='spare'&&f!=='hurt'){
    const [tx,ty]=wind?[8,21]:f==='swing'?[45,6]:hit?[64,37]:book?[f==='write'?47:42,46]:[48,32];
    const bx=hx+Math.round((hx-tx)*.35),by=hy+Math.round((hy-ty)*.35);
    a.line(ink,4,bx,by,tx,ty).line(gold,2,bx,by,tx,ty).line(sun,1,bx,by-1,tx,ty-1)
      .rect(red,bx-1,by-1,3,3).rect(snow,tx-1,ty-1,2,2).rect(ink,tx,ty);
  }
  a.oval(ink,hx,hy,3,3).rect(rose,hx-2,hy-2,5,5).rect(skin,hx-2,hy-2,5,3).rect(snow,hx-1,hy-2,2);
  if (book) {
    const rise = f==='write' ? 4 : 0;
    if (role==='musician') {
      a.line(light,2,52,31-rise,52,20-rise,59,18-rise,59,28-rise)
        .oval(light,50,31-rise,3,2).oval(light,57,28-rise,3,2);
    } else if (role==='tracker') {
      a.oval(mint,54,28-rise,3,2);
      for (const x of [50,54,58]) a.oval(mint,x,23-rise,1,2);
    } else if (role==='master') {
      a.star(55,29-rise,gold).star(49,23+rise,sun);
    }
  }
  if(f==='spare')a.rect(skin,hx+1,hy-2,4,2).star(hx+4,hy-8,mint);
  return a.finish();
}

export { storkBattle } from './stork';
