"""Проверка геометрии и интерактивных заданий на локальном Vite, без боёв."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width':960,'height':540})
    errors = []
    page.on('pageerror', lambda error: (errors.append(str(error)), print(error, flush=True)))
    page.goto(os.environ.get('GAME_URL','http://127.0.0.1:5173/'))
    page.wait_for_function("()=>window.game?.scene.isActive('Title')")
    page.keyboard.press('Enter')
    page.wait_for_function("()=>game.scene.isActive('Intro')")
    page.evaluate("""async()=>{
      const src=performance.getEntriesByType('resource').find(r=>r.name.includes('/state/storage.ts')).name;
      const {Session}=await import(src);
      const {newGame,newMeta,completeLocation}=await import('/src/state/GameState.ts');
      const {direction}=await import('/src/data/drawing.ts');
      const {ARCH_CENTERS,WATERLINE,reflectedRow}=await import('/src/art/viaduct.ts');
      const {TW}=await import('/src/art/tower.ts');
      const {PY,HORSES}=await import('/src/art/polyana.ts');
      const {PD}=await import('/src/art/ponds.ts');
      const {POEM_SHORT}=await import('/src/data/ponds.ts');
      const {STOPS,resolveBridgeFight}=await import('/src/data/bridge.ts');
      const {encounter,resolve,puzzle}=await import('/src/data/journey.ts');
      window.scene=()=>game.scene.getScenes(true)[0];
      window.start=([id,key])=>{
        const s=Session.save=newGame('nika',newMeta());
        for(let i=0;i<id;i++)completeLocation(s,i,i===0?'calm':'spare');
        s.current=id;
        s.guide.present=false;
        scene().scene.start(key,{id});
      };
      window.check=id=>{
        const c=scene(),s=Session.save;
        const expect=(ok,msg)=>{if(!ok)throw Error(id+' '+msg)};
        function talk(){
          for(let n=0;n<60 && c.dialog.active;n++)c.dialog.handle('confirm');
          expect(!c.dialog.active,'dialog');
        }
        function draw(){
          const p=c.pencil;
          expect(p.active,'pencil start');
          for(let n=0;n<1500&&p.active;n++){
            const a=direction(p.points,p.index);
            p.down(a);p.tick(0,23);p.up(a);
          }
          expect(!p.active,'pencil end');
        }
        if(id===0){
          // У спила, грибов и дальнего конца разная высота над низом кадра.
          const log=c.children.list.find(o=>o.frame?.name==='op_log');
          const shadow=c.children.list.find(o=>o.texture?.key==='contact_op_log');
          expect(log && shadow && shadow.depth<log.depth,'log shadow');
          const source=document.createElement('canvas');
          const f=log.frame;
          source.width=f.cutWidth;source.height=f.cutHeight;
          const ctx=source.getContext('2d');
          ctx.drawImage(f.source.image,-f.cutX,-f.cutY);
          const mask=shadow.texture.getSourceImage().getContext('2d');
          for(const u of [.15,.4,.65,.84]){
            const column=ctx.getImageData(Math.floor(u*source.width),0,1,source.height).data;
            let bottom=source.height;
            while(bottom && column[bottom*4-1]<128)bottom--;
            const x=log.x+(u-log.originX)*log.displayWidth;
            const y=log.y+(bottom/source.height-log.originY)*log.displayHeight;
            const alpha=dy=>mask.getImageData(Math.floor((x-shadow.x)/shadow.scaleX+shadow.displayOriginX),
              Math.floor((y+dy-shadow.y)/shadow.scaleY+shadow.displayOriginY),1,1).data[3];
            expect(alpha(.35)>80 && alpha(3)===0,'log contact '+u);
          }
          for(let x=5;x<=90;x+=3)for(let y=130;y<=178;y+=2)
            expect(c.canStand(x,y),'bottom left '+x+','+y);
          for(let x=880;x<=944;x+=4)for(const y of [72,75,120,146,177])
            expect(c.canStand(x,y),'right meadow '+x+','+y);
          const {x,y}=c.nika;
          c.nika.setPosition(654,116);
          c.tryMove(0,-2);
          expect(c.nika.y===116,'garden fence');
          c.nika.setPosition(x,y);
          c.held.add('right');
          for(let n=0;n<500&&!s.completed[0];n++)c.update(n*40,40);
          expect(s.completed[0]==='calm','exit');
        }else if(id<4){
          const flood=()=>{
            const q=[[c.nika.x,c.nika.y]],seen=new Set();
            for(let i=0;i<q.length;i++){
              const [x,y]=q[i];
              for(const [a,b] of [[x-2,y],[x+2,y],[x,y-2],[x,y+2]]){
                const k=a*1000+b;
                if(!seen.has(k)&&c.canStand(a,b)){seen.add(k);q.push([a,b]);}
              }
            }
            return q;
          };
          const blocked=[[],
            [[72,405],[240,56],[194,240],[298,135]],
            [[320,70],[528,86],[320,117],[320,222],[250,144],[468,172],[239,158]],
            [[400,85],[280,80],[110,196],[452,206],[110,158],[280,198]]];
          for(const [x,y] of blocked[id])expect(!c.canStand(x,y),'walkable obstacle '+x+','+y);
          const prop=key=>c.children.list.find(o=>o.texture?.key===key);
          if(id===1){
            const tower=c.textures.get('tw_ground').getSourceImage();
            const pixels=tower.getContext('2d').getImageData(0,0,tower.width,tower.height).data;
            for(let i=3;i<pixels.length;i+=4)if(pixels[i]!==255)
              throw Error('transparent tower pixel '+(i>>2)%tower.width+','+Math.floor((i>>2)/tower.width));
            expect(prop('yard_fence').depth>402 && c.canStand(170,402) && !c.canStand(170,403),'yard fence');
            expect(prop('contact_tw_nest_broken').depth<c.nest.depth,'broken nest');
          }
          if(id===2){
            expect(c.canStand(250,176),'gate closed');
            for(const key of ['py_side','py_upper','py_lower','py_gate'])expect(prop(key)?.depth>1,key);
          }
          let feet=flood();
          if(id===1){
            for(const gap of ['gap1','gap2']){
              const at=feet.find(([x,y])=>{c.nika.setPosition(x,y);return c.undrawnGapNear(16)===gap});
              expect(at,gap);
              c.interact();c.pencil.down('cancel');
              expect(!s.flags.includes('tower_'+gap),'cancel');
              c.interact();draw();c.rebuildFloors();
              feet=flood();
            }
          }
          const targets=[[],[TW.nest,TW.vane,TW.toolbox,TW.draft,TW.pigeon],
              [...HORSES,PY.door,PY.plate,PY.stallion,PY.saddle,PY.gadfly],[PD.gazebo,PD.door,PD.mailbox]][id];
          for(const t of [...c.pickups,...targets]){
            expect(feet.some(([x,y])=>Math.hypot(x-t.x,1.5*(y-4-t.y))<17),'unreachable '+t.x+','+t.y);
          }
          const total=c.pickups.length+targets.length;
          const face=(t,y=t.y)=>{
            const at=feet.find(([x,v])=>Math.hypot(x-t.x,1.5*(v-12-y))<13);
            expect(at,'approach '+t.x+','+y);
            c.nika.setPosition(...at);c.dir='up';c.interact();talk();
          };
          for(const item of [...c.pickups].reverse()){
            face(item);
            expect(!c.pickups.includes(item),item.id);
          }
          if(id===1){
            face(TW.nest,TW.nest.y-4);
            expect(s.flags.includes('tower_nest') && c.nest.texture.key==='tw_nest','nest');
          }else if(id===2){
            for(const i of [2,0,3,1]){
              face(HORSES[i],HORSES[i].y-4);draw();
              expect(s.flags.includes('polyana_horse'+i),'horse '+i);
            }
            expect(c.herdDone(),'herd');
          }else{
            for(const order of [[1,0,2],[0,1,2]]){
              face(PD.gazebo,PD.gazebo.y+4);
              for(const line of order){
                c.choice.sel=c.choice.options.indexOf(POEM_SHORT[line]);
                expect(c.choice.active&&c.choice.sel>=0,'poem option');
                c.choice.handle('confirm');talk();
              }
              expect(!s.flags.includes('ponds_poem'),'early poem');
            }
            draw();expect(s.flags.includes('ponds_poem'),'poem');
          }
          return [feet.length,total];
        }else if(id===4){
          talk();
          const panorama=c.textures.get('viaduct').getSourceImage();
          const sketch=c.textures.get('bridge_sketch').getSourceImage();
          const scale=panorama.width/320;
          const rgb=(image,x,y)=>image.getContext('2d').getImageData(Math.floor(x*scale),Math.floor(y*scale),1,1).data.slice(0,3);
          for(const [i,x] of ARCH_CENTERS.entries()){
            // Для каждой арки сверяем цвета после тонирования. Допускаем отдельные блики.
            let matches=0;
            for(let j=8;j<18;j++){
              const y=Math.floor((WATERLINE+j)*scale);
              const {row,dx}=reflectedRow(y,scale);
              expect(Math.abs(dx)<3*scale && row<WATERLINE*scale,'misaligned reflection');
              const original=rgb(panorama,x,row/scale+.01);
              const water=rgb(panorama,x+dx/scale,y/scale+.01);
              if(original.every((v,k)=>Math.abs(water[k]-(.7*v+.3*[37,45,80][k]))<14))matches++;
            }
            expect(matches>=7,'reflection '+i);
            const changed=rgb(panorama,x,56).some((v,k)=>v!==rgb(sketch,x,56)[k]);
            expect(changed===(i>0&&i<4),'stonework '+i);
            for(const y of [20,83,123,155])expect(rgb(panorama,x,y).every((v,k)=>v===rgb(sketch,x,y)[k]),'mask '+i+','+y);
          }
          for(const [i,stop] of STOPS.entries()){
            c.held.add('right');
            for(let j=0;j<60;j++)c.update(0,50);
            expect(c.hero.x===stop.x,'bridge '+i);
            for(const choice of [(stop.answer+1)%3,stop.answer]){
              c.interact();talk();
              c.choice.sel=choice;c.choice.handle('confirm');talk();
              expect(!s.flags.includes('bridge_span'+i),'early span');
            }
            draw();
            resolveBridgeFight(s,stop.enemy,'spare');
            c.busy=false;
          }
          expect(s.completed[4]==='spare','bridge end');
        }else{
          talk();
          const go=index=>{
            const spot=c.spots.find(a=>a.index===index);
            expect(spot,'spot '+index);c.moveTo(spot);
            for(let n=0;n<900&&c.destination;n++)c.update(0,16);
            expect(!c.destination && c.near()===spot,'walk '+index);
          };
          go(-2);draw();talk();
          expect(s.flags.includes('secret_'+id),'secret');
          for(let n=0;n<20&&!s.completed[id];n++){
            const foe=encounter(s,id);
            if(foe){
              const spot=c.spots.find(a=>a.index===-1);
              expect(spot,'foe '+foe);
              c.hero.setPosition(spot.x,spot.y);
              resolve(s,id,foe,'spare');c.refresh();continue;
            }
            const i=c.step;
            for(const right of [false,true]){
              go(i);talk();
              if(id===7){
                c.float.x=right?c.zone.center:0;c.catchFish();
              }else{
                const answer=id===6?[1,0,2,1,2][i]:puzzle(id,i).answer;
                c.menu.sel=right?answer:(answer+1)%3;c.menu.handle('confirm');
                if(c.pencil.active)draw();
              }
              talk();expect(c.step===i+Number(right),'puzzle '+i);
            }
          }
          expect(s.completed[id]==='spare','chapter end');
        }
        return s.completed[id];
      };
    }""")
    for i,name in enumerate(['Opushka','Tower','Polyana','Ponds','Bridge']+['Journey']*4):
        page.evaluate('args=>start(args)',[i,name])
        page.wait_for_function("([i,k])=>game.scene.isActive(k)&&scene().sys.settings.status===5&&(i<5||scene().id===i)",arg=[i,name])
        print(i,name,page.evaluate('i=>check(i)',i),flush=True)
        assert not errors, errors
    browser.close()
