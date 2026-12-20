import {PixelGrid,pointInPoly,seg} from './pixels';

export const edge=72, ground=69;
export const ink='#171329', shadow='#342441', plum='#623c58', snow='#fff4d5', white='#fffdf1',
  gold='#ffa839', sun='#ffe277', bronze='#b75529', red='#df422d',
  dark='#20324f', blue='#415d7f', sky='#80bad0', ice='#c0e8ec', teal='#148487', mint='#55f0cc';
export const enemyFrames=['idle','breath','blink','ready','cast','recover','hurt','happy'] as const;
export const heroFrames=[...enemyFrames,'step','strike','swing','act','write','item','spare','cheer','defend','down'] as const;
export type Frame=typeof heroFrames[number];

// Целые координаты и плоские заливки: один пиксель сетки = один пиксель атласа.
export class Ink {
  constructor(public grid=new PixelGrid(edge,edge)){}
  x=0;
  y=0;
  at(x=0,y=0){this.x=x;this.y=y;return this;}
  rect(c:string,x:number,y:number,w=1,h=1){this.grid.rect(x+this.x,y+this.y,w,h,c);return this;}
  poly(c:string,...coords:number[]){
    const vertices:number[][]=[];
    for(let i=0;i<coords.length;i+=2)vertices.push([coords[i],coords[i+1]]);
    const xs=vertices.map(p=>p[0]),ys=vertices.map(p=>p[1]);
    const l=Math.min(...xs),r=Math.max(...xs),b=Math.max(...ys);
    for(let y=Math.min(...ys);y<=b;y++)for(let x=l;x<=r;x++)
      if(pointInPoly(x+.5,y+.5,vertices))this.rect(c,x,y);
    return this.line(c,1,...coords,coords[0],coords[1]);
  }
  line(c:string,t:number,...coords:number[]){
    const x=this.x-Math.floor(t/2),y=this.y-Math.floor(t/2);
    for(let i=2;i<coords.length;i+=2)seg(this.grid,x+coords[i-2],y+coords[i-1],x+coords[i],y+coords[i+1],c,t);
    return this;
  }
  oval(c:string,cx:number,cy:number,rx:number,ry=rx){
    for(let y=-ry;y<=ry;y++){
      const w=Math.round(rx*Math.sqrt(1-(y/(ry+.2))**2));
      this.rect(c,cx-w,cy+y,w*2+1);
    }
    return this;
  }
  eye(f:Frame,x:number,y:number){
    if(f==='happy'||f==='blink'||f==='down'){
      this.rect(ink,x-1,y,4);
      if(f==='happy')this.rect(ink,x,y-1,2);
    }else if(f==='hurt')this.line(ink,1,x-1,y-2,x+2,y,x-1,y+1);
    else{
      this.rect(ink,x-1,y-2,4,4).rect(white,x-1,y-2,2).rect(teal,x,y+1,2);
      if(f==='ready'||f==='cast')this.line(ink,1,x-2,y-2,x+2,y-4);
    }
    return this;
  }
  star(x:number,y:number,c=sun){
    return this.rect(c,x,y-2,1,5).rect(c,x-1,y,3).rect(white,x,y);
  }
  finish(){
    return this.grid.outline(ink);
  }
}
