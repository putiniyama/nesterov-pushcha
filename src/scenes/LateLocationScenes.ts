import Phaser from 'phaser';
import { BaseScene } from './BaseScene';
import { LATE_WIDTH, LATE_DECK } from '../art/lateLocations';
import { P, hex } from '../art/palette';
import { Session, Storage } from '../state/storage';
import { completeEncounter, completeLocation, hasFlag, setFlag, isBadRoute } from '../state/GameState';
import { LOCATIONS } from '../data/locations';
import { DialogBox } from '../ui/DialogBox';
import { ChoiceBox } from '../ui/ChoiceBox';
import { Sfx, Music } from '../ui/sfx';
import type { BattleResult } from './BattleScene';

type Arrival = { enemy?: string; result?: BattleResult };
const BAG_MAX = 8;

interface TaskSpot {
  x: number;
  flag: string;
  clue: string;
  options: string[];
  answer: number;
  wrong: string;
  right: string | (() => string);
}

interface LateConfig {
  key: string;
  locId: number;
  viewKey: string;
  music: string;
  title: string;
  hello: string[];
  taskFlag: string;
  taskLabel: string;
  spots: TaskSpot[];
  foes: { id: string; x: number; keeper?: boolean }[];
  keeperLines: (res: BattleResult, gotItem: boolean) => string[];
  reward?: { id: string; onlyOnSpare?: boolean };
  toEnding?: boolean;
  promptVerb: string;
}

abstract class LateLocationBase extends BaseScene {
  private hero!: Phaser.GameObjects.Sprite;
  private dialog!: DialogBox;
  private choice!: ChoiceBox;
  private hint!: Phaser.GameObjects.Text;
  private markers!: Phaser.GameObjects.Graphics;
  private held = new Set<string>();
  private busy = false;
  private lastHint = '';
  private arrival: Arrival = {};
  private cfg: LateConfig;

  constructor(cfg: LateConfig) {
    super(cfg.key);
    this.cfg = cfg;
  }

  init(data: Arrival): void { this.arrival = data ?? {}; }
  private has(flag: string): boolean { return hasFlag(Session.save!, `${this.cfg.key}_${flag}`); }
  private doneSpots(): number { return this.cfg.spots.filter((s) => this.has(s.flag)).length; }

  create(): void {
    this.setup(P.ink);
    const save = Session.save;
    if (!save) { this.scene.start('Title'); return; }
    if (save.completed[this.cfg.locId]) { this.scene.start('Map'); return; }

    const foe = this.cfg.foes.find((f) => f.id === this.arrival.enemy);
    const result = this.arrival.result;
    let gotItem = false;

    if (foe && result && !this.has(foe.id)) {
      setFlag(save, `${this.cfg.key}_${foe.id}`);
      if (foe.keeper) {
        completeLocation(save, this.cfg.locId, result);
        const rw = this.cfg.reward;
        if (rw && (!rw.onlyOnSpare || result === 'spare')) {
          if (save.items.length < BAG_MAX && !save.items.includes(rw.id)) {
            save.items.push(rw.id);
            gotItem = true;
          }
        }
        if (this.cfg.locId === 6 && result === 'spare') setFlag(save, 'rom_deer_spare');
      } else {
        completeEncounter(save, result);
      }
      Storage.save(save);
    }

    this.busy = false;
    this.lastHint = '';
    this.held.clear();

    this.add.image(0, 0, this.cfg.viewKey).setOrigin(0);
    this.markers = this.add.graphics();
    this.drawMarkers();

    for (const f of this.cfg.foes) {
      if (this.has(f.id) && !(f.keeper && result === 'spare')) continue;
      const spr = this.add.sprite(f.x, LATE_DECK, f.id, this.has(f.id) ? 'happy' : 'idle').setOrigin(0.5, 1);
      this.tweens.add({ targets: spr, y: LATE_DECK - 2, yoyo: true, repeat: -1, duration: 950, ease: 'Sine.easeInOut' });
    }

    this.hero = this.add.sprite(foe ? foe.x - 28 : 26, LATE_DECK, 'nika', 'right0').setOrigin(0.5, 1);
    this.cameras.main.setBounds(0, 0, LATE_WIDTH, 180).startFollow(this.hero, true, 0.18, 1);

    this.pinToScreen(this.text(6, 4, this.cfg.title, { size: 7, shadow: P.ink }));
    this.hint = this.pinToScreen(this.text(160, 164, '', { size: 6, origin: [0.5, 0], shadow: P.ink }));
    this.dialog = new DialogBox(this, 124, true);
    this.choice = new ChoiceBox(this, true);

    this.game.events.on(Phaser.Core.Events.BLUR, this.release, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, this.release, this);
      Music.stop();
    });

    this.onKey((a, e) => {
      if (this.choice.handle(a) || this.dialog.handle(a) || this.busy) return;
      if (a === 'left' || a === 'right') this.held.add(a);
      if (e.repeat) return;
      if (a === 'cancel') {
        Sfx.cancel();
        Storage.save(save);
        Music.stop();
        this.go('Map');
      }
      if (a === 'confirm') this.interact();
    }, (a) => this.held.delete(a));

    Music.play(this.cfg.music, 0.65);

    if (foe?.keeper && result) {
      this.talk(this.cfg.keeperLines(result, gotItem), () => {
        Music.stop();
        this.go(this.cfg.toEnding ? 'Ending' : 'Map', undefined, 700);
      });
    } else if (!foe && !this.has('hello')) {
      this.busy = true;
      this.time.delayedCall(350, () => {
        this.talk(this.cfg.hello, () => {
          setFlag(save, `${this.cfg.key}_hello`);
          Storage.save(save);
        });
      });
    }
  }

  private release(): void { this.held.clear(); }

  private talk(lines: string[], done?: () => void): void {
    this.held.clear();
    this.busy = true;
    this.hero.stop();
    this.hint.setVisible(false);
    this.dialog.show({ name: '' }, lines, () => {
      this.busy = false;
      done?.();
    });
  }

  private drawMarkers(): void {
    const g = this.markers.clear();
    for (const sp of this.cfg.spots) {
      const done = this.has(sp.flag);
      g.fillStyle(hex(done ? P.gold : P.fogLight), done ? 0.95 : 0.75);
      g.fillRect(sp.x - 4, LATE_DECK - 14, 8, 8);
      g.fillStyle(hex(P.ink), 1).fillRect(sp.x - 2, LATE_DECK - 12, 4, 4);
      g.fillStyle(hex(done ? P.mercy : P.white), 1).fillRect(sp.x - 1, LATE_DECK - 11, 2, 2);
    }
  }

  private nearSpot(): TaskSpot | undefined {
    return this.cfg.spots.find((sp) => !this.has(sp.flag) && Math.abs(this.hero.x - sp.x) < 22);
  }

  private interact(): void {
    const sp = this.nearSpot();
    if (!sp) return;
    this.talk([sp.clue], () => {
      this.choice.show(sp.options, (pick) => {
        if (pick !== sp.answer) {
          Sfx.deny();
          this.talk([sp.wrong]);
          return;
        }
        const save = Session.save!;
        setFlag(save, `${this.cfg.key}_${sp.flag}`);
        if (this.doneSpots() >= this.cfg.spots.length) setFlag(save, this.cfg.taskFlag);
        Storage.save(save);
        this.drawMarkers();
        Sfx.sketch();
        this.talk([typeof sp.right === 'function' ? sp.right() : sp.right]);
      }, 136, this.cfg.promptVerb, () => {});
    });
  }

  update(_t: number, ms: number): void {
    if (!this.hero || this.leaving || this.busy || this.choice.active || this.dialog.active) return;
    const dx = Number(this.held.has('right')) - Number(this.held.has('left'));
    const next = Phaser.Math.Clamp(this.hero.x + dx * 0.068 * Math.min(ms, 50), 10, LATE_WIDTH - 10);
    if (next !== this.hero.x) this.hero.play(dx > 0 ? 'nika-walk-right' : 'nika-walk-left', true);
    else if (this.hero.anims.isPlaying) {
      this.hero.stop();
      this.hero.setFrame(this.hero.frame.name.startsWith('left') ? 'left0' : 'right0');
    }
    this.hero.x = next;

    const spot = this.nearSpot();
    const count = this.doneSpots(), total = this.cfg.spots.length;
    const hintText = spot
      ? `Пробел — ${this.cfg.promptVerb.toLowerCase()}`
      : `← → идти   ·   ${this.cfg.taskLabel} ${count}/${total}   ·   Esc — карта`;
    this.hint.setVisible(true);
    if (hintText !== this.lastHint) { this.lastHint = hintText; this.hint.setText(hintText); }

    const foe = this.cfg.foes.find((f) => !this.has(f.id) && Math.abs(next - f.x) < 24);
    if (foe) {
      this.busy = true;
      this.held.clear();
      Sfx.alert();
      this.go('Battle', { enemy: foe.id, returnTo: this.cfg.key, returnData: { enemy: foe.id } }, 450);
    }
  }
}

export class KrasnolesyeScene extends LateLocationBase {
  constructor() {
    super({
      key: 'Krasnolesye',
      locId: 5,
      viewKey: 'kras_view',
      music: 'forest',
      title: '6. Краснолесье',
      hello: [
        'В маленьком сельском музее пахнет старым деревом и сухими листьями.',
        'На четырёх витринах стёрлись таблички. Подпиши экспонаты — и витрина вспомнит свои истории.',
      ],
      taskFlag: 'kras_exhibits',
      taskLabel: 'Экспонаты',
      promptVerb: 'Подписать',
      spots: [
        { x: 105, flag: 'ex0', clue: 'На бархате лежит старая латунная пряжка с узкими зубцами.', options: ['Посуда', 'Упряжь', 'Книга'], answer: 1, wrong: 'Не подходит: следы ремня здесь слишком узкие.', right: 'Табличка ложится ровно: «Часть конской упряжи».' },
        { x: 235, flag: 'ex1', clue: 'Длинный медный ключ с выбитой цифрой «6» на кольце.', options: ['Ключ от башни', 'Школьный звонок', 'Подсвечник'], answer: 0, wrong: 'Нет — рядом остался чертёж винтовой лестницы.', right: 'Верно! «Ключ от старой водонапорной башни».' },
        { x: 365, flag: 'ex2', clue: 'Округлый речной камень, обмотанный выцветшей красной ниткой.', options: ['Монета', 'Якорь лодки', 'Медальон'], answer: 1, wrong: 'Слишком тяжёлый для кармана.', right: 'Готово: «Самодельный якорь с Красной реки».' },
        { x: 495, flag: 'ex3', clue: 'Тетрадь в клеёнчатой обложке, страницы исписаны стихами.', options: ['Карта леса', 'Дневник поэта', 'Журнал погоды'], answer: 1, wrong: 'На полях вместо градусов — рифмы о весне.', right: 'Все подписи на месте! «Дневник из Чистых Прудов».' },
      ],
      foes: [
        { id: 'moth', x: 175 },
        { id: 'photo', x: 310 },
        { id: 'showcase', x: 595, keeper: true },
      ],
      reward: { id: 'loupe', onlyOnSpare: true },
      keeperLines: (res, gotItem) => {
        const lines = [res === 'spare'
          ? 'Стёкла витрины светлеют. За ними снова блестят тёплые огоньки прошлого.'
          : 'Витрина затихает, а на полках остаётся только ровный слой серой пыли.'];
        if (gotItem) lines.push('В углу витрины нашлась старая Лупа! Теперь «Осмотреть» даёт +10% пощады.');
        return lines;
      },
    });
  }
}

export class RomintenScene extends LateLocationBase {
  constructor() {
    super({
      key: 'Rominten',
      locId: 6,
      viewKey: 'rom_view',
      music: 'forest',
      title: '7. Роминтенская пуща',
      hello: [
        'Туман между стволами стал гуще. Тропа делится на развилки.',
        'Ищи настоящие следы Белого Оленя — ложные уводят обратно в чащу.',
      ],
      taskFlag: 'rom_tracks',
      taskLabel: 'Развилки',
      promptVerb: 'Выбрать путь',
      spots: [
        { x: 120, flag: 'tr0', clue: 'Справа отпечатки размыты, а слева на мху свежий след копыта и белая шерстинка.', options: ['Налево', 'Прямо', 'Направо'], answer: 0, wrong: 'Тропа уходит в бурелом. Ника возвращается к развилке.', right: 'Верный след! Туман впереди чуть расступается.' },
        { x: 290, flag: 'tr1', clue: 'Прямо ветка сломана ровно на высоте плеча оленя; по сторонам — тишина.', options: ['Налево', 'Прямо', 'Направо'], answer: 1, wrong: 'Слышно только эхо. Придётся вернуться.', right: 'Свежие следы ведут прямо к лесному просвету.' },
        { x: 460, flag: 'tr2', clue: 'Справа под корнем сосны серебрится роса и лежат парные следы к воде.', options: ['Налево', 'Прямо', 'Направо'], answer: 2, wrong: 'Ника почти пошла по кругу, но заметила старый пень.', right: 'Тропа открылась! Впереди между елями блестит Белый Олень.' },
      ],
      foes: [
        { id: 'wolf', x: 210 },
        { id: 'hunter', x: 380 },
        { id: 'deer', x: 595, keeper: true },
      ],
      reward: { id: 'horn', onlyOnSpare: true },
      keeperLines: (res, gotItem) => {
        const lines = [res === 'spare'
          ? 'Белый Олень наклоняет голову и открывает тропу к Виштынецкому озеру.'
          : 'Пуща гаснет. Над мохом больше не видно ни одного следа.'];
        if (gotItem) lines.push('У тропы остался Рог пущи. Он поможет в финальном разговоре.');
        return lines;
      },
    });
  }
}

export class VishtynetsScene extends LateLocationBase {
  constructor() {
    super({
      key: 'Vishtynets',
      locId: 7,
      viewKey: 'lake_view',
      music: 'heights',
      title: '8. Виштынецкое озеро',
      hello: [
        'Отсюда и поднялся серый туман. Под водой плавают стёртые страницы района.',
        'Осмотри три круга на глади и вылови воспоминания — они пригодятся у Озёрного сома.',
      ],
      taskFlag: 'lake_memories',
      taskLabel: 'Воспоминания',
      promptVerb: 'Выловить',
      spots: [
        {
          x: 120, flag: 'm0',
          clue: 'У берега кружится листок со шпилем башни и старым флюгером.',
          options: ['Вспомнить башню', 'Оставить в воде'],
          answer: 0,
          wrong: 'Листок отплыл в сторону — лучше забрать его с собой.',
          right: () => Session.save?.completed[1] === 'erase'
            ? 'Страница пуста и сера: на башне давно нет флюгера.'
            : 'Цветная страница! На ней аист сидит над тёплым гнездом.',
        },
        {
          x: 290, flag: 'm1',
          clue: 'Чуть дальше поблёскивают следы табуна и строки о временах года.',
          options: ['Оставить в воде', 'Выловить страницу'],
          answer: 1,
          wrong: 'Волна качнула страницу — попробуй снова.',
          right: () => Session.save?.completed[2] === 'erase' || Session.save?.completed[3] === 'erase'
            ? 'Часть страницы выцвела, но несколько строк удалось сохранить.'
            : 'Воспоминание возвращается в скетчбук — в полном цвете!',
        },
        {
          x: 460, flag: 'm2',
          clue: 'Под лунной дорожкой лежит последняя страница — на ней видна высокая гора над туманом.',
          options: ['Выловить', 'Пройти мимо'],
          answer: 0,
          wrong: 'Без неё сом не узнает, откуда пришёл туман.',
          right: 'Все три страницы собраны. Вода впереди тихо колышется.',
        },
      ],
      foes: [
        { id: 'wave', x: 205 },
        { id: 'reed', x: 375 },
        { id: 'catfish', x: 595, keeper: true },
      ],
      reward: { id: 'blank_page' },
      keeperLines: (res, gotItem) => {
        const lines = [res === 'spare'
          ? 'Туман над озером редеет. На горизонте впервые видна Виштынецкая возвышенность.'
          : 'Гладь застывает серым стеклом, но путь на возвышенность открыт.'];
        if (gotItem) lines.push('Получена Чистая страница! Она возвращает +50 HP и не тратится.');
        return lines;
      },
    });
  }
}

export class HeightsScene extends LateLocationBase {
  constructor() {
    super({
      key: 'Heights',
      locId: 8,
      viewKey: 'heights_view',
      music: 'heights',
      title: '9. Виштынецкая возвышенность',
      hello: [
        'Ты выше тумана. Весь Нестеровский район лежит внизу, как большая карта.',
        'Остановись у трёх камней и дорисуй контур края перед встречей с Землемером.',
      ],
      taskFlag: 'heights_map',
      taskLabel: 'Части карты',
      promptVerb: 'Дорисовать',
      spots: [
        {
          x: 120, flag: 'h0',
          clue: 'С восточного камня видны Опушка, Башня и вокзальные часы.',
          options: ['Нарисовать восток', 'Стереть'],
          answer: 0,
          wrong: 'Стирать больше не нужно — попробуй нарисовать.',
          right: 'На скетчбуке проступают крыши Нестерова и башня.',
        },
        {
          x: 260, flag: 'h1',
          clue: 'На западе тянутся Ясная Поляна, сад Чистых Прудов и мост через Красную.',
          options: ['Пропустить', 'Нарисовать запад'],
          answer: 1,
          wrong: 'Без этой части карта останется пустой.',
          right: 'Тропы и река соединяются на бумаге живой линией.',
        },
        {
          x: 400, flag: 'h2',
          clue: 'У южного края — Краснолесье, Роминтенская пуща и синее пятно озера.',
          options: ['Нарисовать юг', 'Стереть'],
          answer: 0,
          wrong: 'Карандаш дрожит. Нет, этот край должен остаться.',
          right: 'Карта района готова! Впереди у стола стоит Землемер.',
        },
      ],
      foes: [
        { id: 'surveyor', x: 575, keeper: true },
      ],
      toEnding: true,
      keeperLines: (res) => {
        const bad = Session.save ? isBadRoute(Session.save) : res === 'erase';
        if (bad || res === 'erase') {
          return [
            'Землемер молча складывает линейку и кладёт рядом своё перо.',
            'Ниже по склону туман замирает ровной серой стеной.',
          ];
        }
        const spared = Session.save ? Session.save.completed.filter((c) => c === 'spare').length : 0;
        const total = LOCATIONS.length;
        return [
          `Землемер долго смотрит на твою карту (${spared}/${total} мест возвращены миром).`,
          'Впервые за всё путешествие над туманом становится тепло.',
        ];
      },
    });
  }
}
