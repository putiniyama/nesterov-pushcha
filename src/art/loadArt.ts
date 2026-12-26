import { riverView } from './viaduct';
import type Phaser from 'phaser';
import { FONT_FAMILY, FRAME_WIDTH, FRAME_HEIGHT } from '../config';

const sheets: Record<string,[string[],number]> = {
  homecoming: [['sketch','blank','good','bad'],2],
  finale: [['8','good','bad','blank'],2],
  platform: [['station','railway','tower','clock'],2],
  wilds: [['5','6','7','8'],2],
  treeline: [['0','1','2','3'],1],
  foliage: [['op_tree','op_pine','py_appletree','op_bush','pd_blossom','pd_maple','op_log','pd_gazebo','op_rock'],3],
  arrival: [['0','1','2'],1],
  mist: [['3','4','5'],1],
  villages: [['0','1','2','3'],2],
  journey_views: [['4','5','6','7'],2],
};

// Phaser хранит текстуры между сценами. Нарезаем атлас ровно один раз, до create().
export function loadArt(scene: Phaser.Scene, ...keys: string[]) {
  const pending = keys.filter(key=>!scene.textures.exists(key));
  if (!pending.length) return;
  const label = scene.add.text(FRAME_WIDTH/2,FRAME_HEIGHT/2,'Загрузка…',{
    fontFamily:FONT_FAMILY,fontSize:'42px',color:'#f2c14e',
  }).setOrigin(.5);
  const progress = (value:number) => label.setText('Загрузка   '+Math.round(value*100)+'%');
  scene.load.on('progress',progress);
  scene.load.once('complete',()=>{
    scene.load.off('progress',progress);
    label.destroy();
    for (const key of pending) {
      if (key==='viaduct' && scene.textures.exists('river_source')) {
        const source=scene.textures.get('river_source').getSourceImage() as HTMLImageElement;
        scene.textures.addCanvas(key,riverView(source));
        scene.textures.remove('river_source');
      }
      if (!scene.textures.exists(key) || !sheets[key]) continue;
      const texture = scene.textures.get(key);
      const [names, columns] = sheets[key];
      const {width,height} = texture.getSourceImage();
      const rows = Math.ceil(names.length/columns);
      names.forEach((name,i)=>texture.add(name,0,Math.round(i%columns*width/columns),
        Math.round(Math.floor(i/columns)*height/rows),Math.floor(width/columns),Math.floor(height/rows)));
    }
  });
  for (const key of pending) {
    if (key==='night_ponds_hd') scene.load.image(key, import.meta.env.BASE_URL + 'art/night-ponds.png');
    else if (key.startsWith('intro_') || key.startsWith('hero_')) scene.load.image(key, import.meta.env.BASE_URL + 'art/' + key + '.jpg');
    else scene.load.image(key==='viaduct'?'river_source':key, import.meta.env.BASE_URL + 'art/' + key + '.png');
  }
}
