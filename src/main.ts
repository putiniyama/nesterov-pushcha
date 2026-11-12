import Phaser from 'phaser';
import { W, H, ZOOM } from './config';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { IntroScene } from './scenes/IntroScene';
import { QuestionScene } from './scenes/QuestionScene';
import { SelectScene } from './scenes/SelectScene';
import { DetailScene } from './scenes/DetailScene';
import { MapScene } from './scenes/MapScene';
import { LocationIntroScene, LocationStubScene } from './scenes/LocationScenes';
import { EndingScene } from './scenes/EndingScene';

// Не даём пробелу и стрелкам прокручивать страницу.
const GAME_KEYS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace'];
window.addEventListener('keydown', (e) => { if (GAME_KEYS.includes(e.code)) e.preventDefault(); });

async function start(): Promise<void> {
  // Ждём пиксельный шрифт (если файла нет — через секунду стартуем с запасным).
  // Файл шрифта лежит в public/fonts/. BASE_URL нужен, чтобы путь работал и после сборки.
  for (const file of ['Cairopixel.ttf', 'Cairopixel.otf']) {
    try {
      const face = new FontFace('Cairopixel', `url(${import.meta.env.BASE_URL}fonts/${file})`);
      document.fonts.add(await face.load());
      break;
    } catch {
      /* такого файла нет — пробуем следующий, иначе запасной шрифт */
    }
  }

  new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: W * ZOOM,
    height: H * ZOOM,
    backgroundColor: '#000000',
    pixelArt: true,
    roundPixels: true,
    audio: { noAudio: true }, // звуки синтезируем сами (src/ui/sfx.ts)
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [BootScene, TitleScene, IntroScene, QuestionScene, SelectScene, DetailScene, MapScene, LocationIntroScene, LocationStubScene, EndingScene],
  });
}

void start();
