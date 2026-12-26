import type {Point} from './drawing';
import type {SaveData} from '../state/GameState';

interface Trail {
  pages:Point[];
  secret:Point;
  encounter:Point;
  obstacles:[number,number,string][];
  shape:string;
  title:string;
  note:string;
}

export const trails:Record<number,Trail>={
  5:{
    pages:[[32,152],[100,148],[166,152],[286,148],[200,224]],
    secret:[28,236],encounter:[248,164],
    obstacles:[[72,192,'desk'],[182,192,'desk'],[256,216,'desk']],
    shape:'frame',title:'За рамкой',
    note:'В уголке снимка чья-то рука. Я узнала бабушкино кольцо. Всё это время она держала меня за капюшон.',
  },
  6:{
    pages:[[44,156],[120,144],[218,168],[92,228],[264,232]],
    secret:[300,152],encounter:[152,164],
    obstacles:[[66,188,'op_log'],[156,204,'op_pine'],[256,188,'op_bush'],[278,184,'op_rock'],[190,208,'op_rock'],[28,216,'op_pine']],
    shape:'antler',title:'Ветви на мху',
    note:'Мы с бабушкой спорили, кто первый увидит оленя. А он стоял у нас за спиной. В альбоме остались только кончики рогов.',
  },
  7:{
    pages:[[30,160],[72,148],[116,164],[158,148],[202,164],[244,148],[288,160]],
    secret:[156,236],encounter:[216,158],
    obstacles:[[52,200,'op_log'],[110,200,'op_rock'],[143,208,'op_bush'],[166,208,'op_rock'],[252,206,'op_log'],[278,222,'op_bush']],
    shape:'wave',title:'На мокром песке',
    note:'Я нарисовала на песке лодку. Волна успела унести её раньше, чем мы придумали название.',
  },
  8:{
    pages:[[32,156],[84,224],[120,152],[200,228],[288,152],[292,228],[160,180],[232,148]],
    secret:[28,232],encounter:[244,164],
    obstacles:[[54,196,'op_rock'],[110,192,'op_bush'],[164,212,'op_log'],[224,184,'op_rock'],[252,204,'op_bush']],
    shape:'house',title:'Окно с огоньком',
    note:'Когда я задерживалась, бабушка ставила на подоконник лампу. Я рисую в окошке маленький жёлтый квадрат.',
  },
};

export function secretNotes(s:SaveData){
  return Object.entries(trails).filter(([id])=>s.flags.includes('secret_'+id)).map(([,trail])=>trail.note);
}

export function canWalk(id:number,x:number,y:number){
  if(x<10||x>310||y<144||y>242)return false;
  return !trails[id].obstacles.some(([a,b,key])=>{
    if(key==='desk')return Math.abs(x-a)<28 && y>b-25 && y<b+5;
    const w=key==='op_log'?20:key==='op_bush'?16:13;
    return Math.abs(x-a)<w && Math.abs(y-b+3)<10;
  });
}

// Тот же проход между предметами доступен при щелчке и при ручном управлении.
export function routeTo(id:number,from:Point,to:Point):Point[]{
  if(!canWalk(id,...from)||!canWalk(id,...to))return [];
  // Проверяем оба угла шага. Иначе диагональ может задеть край стола
  // между точками пути, и герой застрянет при небольшой длине кадра.
  const clear=(x:number,y:number,a:number,b:number)=>
    canWalk(id,a,b) && (x===a || y===b || (canWalk(id,x,b) && canWalk(id,a,y)));
  const queue:Point[][]=[[from]];
  const visited=new Set<string>();
  for(let i=0;i<queue.length;i++){
    const path=queue[i], [x,y]=path[path.length-1];
    if(Math.hypot(x-to[0],y-to[1])<7 && clear(x,y,...to))return [...path.slice(1),to];
    for(const [dx,dy] of [[6,0],[0,6],[-6,0],[0,-6],[6,6],[-6,6],[-6,-6],[6,-6]]){
      const a=x+dx,b=y+dy,k=Math.round(a)+','+Math.round(b);
      if(visited.has(k)||!clear(x,y,a,b))continue;
      visited.add(k);
      queue.push([...path,[a,b]]);
    }
  }
  return [];
}
