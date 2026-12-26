import { WATERLINE } from '../art/viaduct';
export type Point = [number,number];

export function arch(x:number):Point[] {
  const path: Point[] = [[x-25,WATERLINE]];
  for(let i=0;i<=16;i++){
    const angle=i*Math.PI/16;
    path.push([x-25*Math.cos(angle),86-25*Math.sin(angle)]);
  }
  path.push([x+25,WATERLINE]);
  return path;
}

// Точки расположены не дальше двух пикселей. Нельзя перепрыгнуть изгиб.
export function samples(path:Point[]):Point[] {
  const result=[path[0]];
  for(let i=1;i<path.length;i++){
    const [x,y]=path[i-1], dx=path[i][0]-x, dy=path[i][1]-y;
    const n=Math.ceil(Math.hypot(dx,dy)/2);
    for(let j=1;j<=n;j++) result.push([x+dx*j/n,y+dy*j/n]);
  }
  return result;
}

export function trace(points:Point[],i:number, x:number,y:number) {
  while(i+1<points.length){
    const [a,b]=points[i+1];
    if(Math.hypot(x-a,y-b)>5) break;
    i++;
  }
  return i;
}

export function direction(points:Point[],i:number) {
  const [x,y]=points[i], [a,b]=points[i+1]??points[i];
  return Math.abs(a-x)>Math.abs(b-y) ? a>x?'right':'left' : b>y?'down':'up';
}

export const sketches:Record<string,Point[]>={
  feather:[[116,126],[143,78],[163,60],[202,50],[190,82],[163,103],[130,110]],
  steps:[[98,124],[98,105],[129,105],[129,86],[160,86],[160,67],[191,67],[191,48],[222,48]],
  hoof:[[124,55],[115,81],[119,103],[137,120],[160,126],[183,120],[201,103],[205,81],[196,55]],
  bird:[[91,81],[121,77],[152,90],[170,67],[205,55],[185,85],[227,93],[194,98],[169,117],[138,116],[104,127],[127,104],[91,81]],
  frame:[[105,121],[105,54],[211,54],[211,121],[105,121]],
  antler:[[118,49],[129,80],[145,88],[142,59],[152,91],[161,115],[174,90],[177,60],[183,82],[199,75],[209,49]],
  wave:[[80,112],[111,109],[136,94],[154,70],[176,59],[199,59],[215,71],[192,70],[178,84],[183,103],[200,112],[232,112]],
  house:[[113,121],[113,80],[99,80],[160,42],[221,80],[207,80],[207,121],[171,121],[171,96],[150,96],[150,121],[113,121]]
};
