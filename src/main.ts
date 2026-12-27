import { EditorScene } from './scenes/EditorScene';
import { JournalScene } from './scenes/JournalScene';
import { RevisitScene } from './scenes/RevisitScene';
import { AlbumScene } from './scenes/AlbumScene';
import { JourneyScene } from './scenes/JourneyScene';
import Phaser from 'phaser';
import { FRAME_WIDTH, FRAME_HEIGHT } from './config';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { IntroScene } from './scenes/IntroScene';
import { QuestionScene } from './scenes/QuestionScene';
import { SelectScene } from './scenes/SelectScene';
import { DetailScene } from './scenes/DetailScene';
import { MapScene } from './scenes/MapScene';
import { LocationIntroScene } from './scenes/LocationScenes';
import { EndingScene } from './scenes/EndingScene';
import { OpushkaScene } from './scenes/OpushkaScene';
import { BattleScene } from './scenes/BattleScene';
import { TowerScene } from './scenes/TowerScene';
import { PolyanaScene } from './scenes/PolyanaScene';
import { PondsScene } from './scenes/PondsScene';
import { BridgeScene } from './scenes/BridgeScene';
import { setupTouch } from './ui/touch';
import { setupDisplaySettings } from './ui/displaySettings';
import { setupMobileViewport, attachPhaserLandscape } from './ui/mobileLandscape';

// Прокрутку страницы пробелом и стрелками гасит сам Phaser — см. GAME_CAPTURE в BaseScene.
// Свой обработчик с preventDefault здесь вешать нельзя: он срабатывает раньше Phaser,
// а Phaser пропускает события с defaultPrevented, и управление перестаёт работать.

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

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: FRAME_WIDTH,
    height: FRAME_HEIGHT,
    backgroundColor: '#000000',
    pixelArt: true,
    roundPixels: true,
    audio: { noAudio: true }, // звуки синтезируем сами (src/ui/sfx.ts)
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [BootScene, TitleScene, IntroScene, QuestionScene, SelectScene, EditorScene, DetailScene, MapScene, AlbumScene, JournalScene, RevisitScene, LocationIntroScene, OpushkaScene, TowerScene, PolyanaScene, PondsScene, BridgeScene, JourneyScene, BattleScene, EndingScene],
  });

  window.addEventListener('game-help', event => {
    if ((event as CustomEvent<boolean>).detail) {
      game.events.emit(Phaser.Core.Events.BLUR);
      game.pause();
    } else game.resume();
  });
  attachPhaserLandscape(game);

  // Доступ к игре из консоли браузера: удобно отлаживать и прогонять сцены.
  // Только в режиме разработки — в собранную игру это не попадает.
  if (import.meta.env.DEV) (window as Window & { game?: Phaser.Game }).game = game;
}

setupMobileViewport();
setupDisplaySettings();
setupTouch();
void start();
