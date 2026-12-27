import type Phaser from 'phaser';
import { FLOOR as pasture } from './polyana';
import { FLOOR as ponds } from './ponds';
import { sceneryProp } from './contact';
import { GALLERY, YARD, dawn } from './tower';
import { hash, makeCanvas } from './pixels';

export type TowerLevel = 'yard' | 'stairs' | 'gallery';

export function towerLevel(x: number, y: number): TowerLevel {
  for (const [floor, level] of [[GALLERY,'gallery'], [YARD,'yard']] as const) {
    const [l,t,w,h] = floor;
    if (x>=l && x<=l+w && y>=t && y<=t+h) return level;
  }
  return 'stairs';
}

type Context = CanvasRenderingContext2D;

function rect(c:Context,x:number,y:number,w:number,h:number,color:string) {
  c.fillStyle=color;
  c.fillRect(x,y,w,h);
}

function masonry(c:Context,l:number,t:number,w:number,h:number) {
  c.save();
  c.beginPath(); c.rect(l,t,w,h); c.clip();
  rect(c,l,t,w,h,'#723d3e');
  const colors=['#b95638','#cc6643','#ac4d37','#bf533b','#d36e48','#aa4937'];
  for(let row=0; row<h/4; row++) {
    const y=t+row*4;
    for(let x=l-6*(row%2);x<l+w;x+=12){
      rect(c,x,y,11.5,3.5,colors[Math.floor(hash(x,y,99)*colors.length)]);
      rect(c,x,y,11,.5,'#ffc88e6b');
      rect(c,x+1,y+3,10,.5,'#491b274d');
      rect(c,x+hash(x,y,51)*7,y+1.5,3,.5,'#773b313d');
    }
  }
  const shade=c.createLinearGradient(l,0,l+w,0);
  for(const [i,col] of [[0,'#321c38bc'],[.14,'#41172c6b'],[.48,'#662e2400'],[.76,'#ffb86342'],[1,'#311a2ba6']] as const)shade.addColorStop(i,col);
  c.fillStyle=shade; c.fillRect(l,t,w,h);
  c.restore();
}

function arch(c:Context,door:boolean) {
  const r=door?24:6, y=door?42:31;
  const shape=(radius:number)=>{
    c.beginPath(); c.arc(160,y,radius,Math.PI,Math.PI*2);
    c.lineTo(160+radius,80); c.lineTo(160-radius,80); c.closePath();
  };
  shape(r+6); c.fillStyle='#5b2a2e'; c.fill();
  for(let i=0;i<19;i++){
    c.save(); c.translate(160,y); c.rotate(Math.PI*(i-9)/19);
    rect(c,-(r+2)*.073,-r-6,(r+2)*.146,5,i===9?'#ffce91':i%2?'#da7750':'#bb5839');
    c.restore();
  }
  for(const x of [160-r-6,161+r])for(let j=y;j<80;j+=5)rect(c,x,j,5,4.5,'#9c4838');
  c.save(); shape(r); c.clip();
  rect(c,130,0,60,80,'#281b2a');
  if(door){
    for(let x=138;x<183;x+=5){
      rect(c,x,20,4.5,60,x%2?'#70402a':'#895137');
      rect(c,x,22,.5,57,'#d39454');
      for(let i=0;i<7;i++)rect(c,x+1+hash(x,i,17)*3,24+i*8,.5,5,'#512b2699');
    }
    rect(c,159,18,2,62,'#321b21');
    for(const y0 of [42,65])for(const x of [136,166]){
      rect(c,x,y0,18,2.5,'#272336');
      for(let i=2;i<18;i+=5)rect(c,x+i,y0+.5,1,1,'#ddb57c');
    }
    for(const x of [156,164]){
      c.beginPath(); c.arc(x,55,1.7,0,7); c.strokeStyle='#efb860'; c.lineWidth=1; c.stroke();
    }
  }else{
    rect(c,155,25,10,43,'#151c2d');
    rect(c,156,26,1,41,'#354258');
    for(let x=157;x<167;x+=5)rect(c,x,22,1,45,'#282438');
    for(let j=31;j<68;j+=9)rect(c,151,j,18,1.5,'#282438');
  }
  c.restore();
  if(!door){
    rect(c,144,68,32,12,'#592f32');
    rect(c,144,68,32,2,'#db9165');
    rect(c,144,70,32,2,'#954631');
  }
}

function paving(c:Context,level:TowerLevel) {
  const grid=level==='stairs', stone=level==='yard';
  rect(c,0,80,320,40,'#444a58');
  for(let y=80,row=0;y<120;row++){
    const dy=grid?4:3+row*.5, dx=grid?7:stone?12:23;
    for(let i=-24;i<25;i++){
      const x=160+(i+(stone && row%2 ? .5 : 0))*dx;
      const n=Math.floor(hash(i,row,7)*4);
      rect(c,x,y,dx-.75,dy-.75,['#91959b','#a5a6a4','#848995','#888c92'][n]);
      rect(c,x,y,dx-1,.5,'#ddd1bc');
      if(grid)rect(c,x+1,y+1,dx-3,dy-2,'#505768');
    }
    y+=dy;
  }
  const shade=c.createLinearGradient(0,80,0,118);
  shade.addColorStop(0,'#181d38aa'); shade.addColorStop(1,'#25203900');
  c.fillStyle=shade; c.fillRect(0,80,320,40);
}

function tower(c:Context,level:TowerLevel) {
  const top=level==='gallery', door=level==='yard';
  if(top){
    // Прямой участок пути между станцией и башней.
    rect(c,0,55,320,23,'#493832');
    for(let x=0;x<320;x++){
      const y=55+hash(x,1,54)*5;
      rect(c,x,y,1,80-y,x%4?'#414d36':'#655235');
    }
    rect(c,0,47,320,9,'#483a39');
    for(let x=0;x<320;x+=5)rect(c,x,47,2,9,'#836154');
    for(const y of [48,53])rect(c,0,y,320,1,'#ead7af');
    for(let x=8;x<320;x+=59){
      rect(c,x,34,1,17,'#36293a'); rect(c,x-3,36,7,1,'#36293a');
    }
    rect(c,0,36,320,.5,'#332d43');
    for(let x=0;x<320;x+=8)rect(c,x,59,1,21,'#1d2633');
    for(const y of [58,66]) {
      rect(c,0,y,320,2,'#273240'); rect(c,0,y,320,.5,'#e2c29a');
    }
    for(const [x,w,h] of [[0,58,18],[58,27,10],[125,66,9],[255,65,15]]) {
      masonry(c,x,80-h,w,h); rect(c,x,79-h,w,1.5,'#efac7a');
    }
  }else{
    const l=door?36:48;
    masonry(c,l,0,320-l*2,80);
    for(const x of [l+9,293-l]){
      rect(c,x-2,0,21,80,'#42193066');
      masonry(c,x,0,16,80);
      rect(c,x+15,0,1,80,'#e49260');
    }
    for(const y of [6,72]){
      rect(c,l-2,y,324-2*l,4,'#582a33');
      rect(c,l-3,y,326-2*l,1,'#e59c67');
    }
    arch(c,door);
  }
  if(level!=='stairs'){
    paving(c,level);
    return;
  }
  // Дальний конец настила скрывается за левой гранью башни.
  masonry(c,48,80,224,14);
  rect(c,48,80,224,2,'#633238');
  rect(c,50,82,220,1,'#da8758');
  for(let i=12;i>=0;i--){
    const t=i/12;
    const x=75-Math.sin(t*2.7)*57,y=92-t*45;
    const w=30-16*t;
    rect(c,x,y,w,94-y,'#373748');
    rect(c,x,y,1,94-y,'#4e4a5a');
    rect(c,x,y,w,3,'#939398');
    rect(c,x,y,w,1,'#e4cbaa');
    rect(c,x,y-14,1.5,15,'#262638');
    const next=Math.min(1,t+1/12);
    c.beginPath();
    c.moveTo(x,y-14);
    c.lineTo(75-Math.sin(next*2.7)*57,78-next*45);
    c.strokeStyle='#302834';
    c.lineWidth=1.5;
    c.stroke();
  }
  c.save();
  c.translate(0,40);
  c.scale(1,2/3);
  paving(c,level);
  c.restore();
  rect(c,0,92,320,2,'#262638');
  rect(c,0,92,320,.5,'#dcc4a1');
}

function garden(c:Context) {
  rect(c,0,75,320,45,'#405330');
  for(let x=0;x<320;x++) {
    const edge=72+Math.round(hash(x,0,9)*6);
    rect(c,x,edge,1,45,'#435531');
    for(let i=0;i<5;i++)rect(c,x,edge+hash(x,i,12)*40,1,1,['#a39b45','#ec9944','#324633'][i%3]);
  }
  for(let y=83;y<120;y++){
    const start=176-(y-83)*1.15;
    for(let x=Math.round(start+hash(y,0,7)*4);x<320;x++){
      const ridge=(y+Math.floor(hash(x,y,3)*2))%7;
      rect(c,x,y,1,1,ridge<2?'#502c23':ridge<4?'#ab673a':'#80452b');
      if(hash(x,y,17)>.88)rect(c,x,y,1.5,1,'#cb8553');
    }
  }
}

export function arena(scene: Phaser.Scene, level:TowerLevel|'garden') {
  const key='arena_'+level;
  if(!scene.textures.exists(key)){
    const [canvas,c]=makeCanvas(960,360);
    c.scale(3,3);
    if(level==='garden'){
      const f=scene.textures.getFrame('treeline','0');
      c.drawImage(f.source.image!,f.cutX,f.cutY+3,f.cutWidth,f.cutHeight-6,0,0,320,88);
      const pine=scene.textures.getFrame('foliage','op_pine');
      for(const [x,size] of [[0,60],[95,47],[271,63]])c.drawImage(pine.source.image!,pine.cutX,pine.cutY,pine.cutWidth,pine.cutHeight,x,77-size,size,size);
      garden(c);
    }else{
      dawn(c,320,level==='yard'?65:level==='stairs'?45:26,95);
      tower(c,level);
    }
    scene.textures.addCanvas(key,canvas);
  }
  scene.add.image(0,0,key).setOrigin(0).setDisplaySize(320,120);
}

export function corner(id:2|3,x:number,y:number) {
  const [left,top,w,h]=id===2?pasture:ponds;
  return {right:x>=left+w/2, bottom:y>=top+h/2};
}

// Нижний край кадра всегда на суше, даже у дальнего пруда.
export function cornerArena(scene:Phaser.Scene,id:2|3,x:number,y:number){
  const {right,bottom}=corner(id,x,y);
  const field=id===2;
  const width=field?pasture[2]:ponds[2];
  const cameraY=bottom?164:field?9:15;
  scene.add.image(right?320-width:0,-cameraY,field?'py_ground':'pd_ground')
    .setOrigin(0).setDisplaySize(width,300);
  const prop=(key:string,x:number,y:number)=>sceneryProp(scene,x,y,key).setDepth(2);
  if(field){
    scene.add.image(right?0:170,bottom?68:90,'py_fence').setOrigin(0,1).setDisplaySize(150,13);
    if(bottom && !right){
      prop('py_appletree',64,79);
      prop('py_trough',190,53);
    }else if(bottom){
      prop('py_hay',268,86);
      prop('op_stump',154,82);
    }else if(!right)prop('py_rail',188,87);
  }else if(bottom){
    prop('pd_gazebo',right?42:278,63);
    prop(right?'pd_bench':'op_sign',right?178:50,86);
    prop('op_bush',right?296:14,88);
  }else if(right){
    prop('pd_maple',286,86);
    prop('pd_mailbox',159,83);
  }else prop('pd_blossom',35,85);
}
