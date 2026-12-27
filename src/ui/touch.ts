import { touchPrompt } from './touchHints';
import { unlockAudio } from './sfx';
import { dpadDirections, isRotatedLandscape, mapDpadDelta, type DirKey } from './mobileLandscape';

const ALL_DIRS: DirKey[] = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

let userOverride: boolean | null = null;

// У синтетических событий один keyCode (0). В общей очереди Phaser два
// отпускания в один момент считаются повтором, и диагональ «залипает».
type TouchHandler = (event: KeyboardEvent) => void;
let sink: {down: TouchHandler; up: TouchHandler} | undefined;

export function bindTouchKeys(down: TouchHandler, up: TouchHandler) {
  sink={down,up};
  return () => {
    if(sink?.down===down){
      releaseTouches();
      sink=undefined;
    }
  };
}

function dispatchKey(code:string,pressed:boolean) {
  const handler=pressed?sink?.down:sink?.up;
  handler?.(new KeyboardEvent(pressed?'keydown':'keyup',{code}));
}

export function isTouchPadVisible(): boolean {
  if (typeof document==='undefined') return false;
  const shell = document.getElementById('game-shell');
  if (!shell) return false;
  if (userOverride !== null) return userOverride;
  return shell.classList.contains("mobile-mode");
}

export function inputHint(keyboard:string,touch:string) {
  return isTouchPadVisible()?touch:keyboard;
}

export function setTouchPadVisible(visible: boolean): void {
  releaseTouches();
  userOverride = visible;
  const shell = document.getElementById('game-shell');
  if (!shell) return;
  shell.classList.toggle('touch-show', visible);
  shell.classList.toggle('touch-hide', !visible);
  window.dispatchEvent(new Event('resize'));
}

let releaseTouches=()=>{};
let updateMode=(key:string)=>{};
let currentMode='';
export function touchMode(key:string) {
  if(currentMode===key)return;
  currentMode=key;
  updateMode(key);
}

export function setupTouch(): void {
  const pad = document.getElementById('touch-pad');
  const dpad = document.getElementById('touch-dpad');
  if (!pad || !dpad) return;

  const cap=dpad.querySelector<HTMLElement>('.stick-cap')!;
  const confirm=pad.querySelector<HTMLButtonElement>('.btn-confirm')!;
  const back=pad.querySelector<HTMLButtonElement>('.btn-back')!;
  const map=pad.querySelector<HTMLElement>('.map-tools')!;
  const stickLabel=pad.querySelector<HTMLElement>('#stick-label')!;
  const actionLabel=pad.querySelector<HTMLElement>('#action-label')!;
  let analog=false;
  const dirEls: Record<DirKey, HTMLElement | null> = {
    ArrowUp: dpad.querySelector('[data-dir="ArrowUp"]'),
    ArrowDown: dpad.querySelector('[data-dir="ArrowDown"]'),
    ArrowLeft: dpad.querySelector('[data-dir="ArrowLeft"]'),
    ArrowRight: dpad.querySelector('[data-dir="ArrowRight"]'),
  };

  let dpadPointerId: number | null = null;
  const activeDirs = new Set<DirKey>();

  const setDirs = (next: DirKey[]) => {
    const nextSet = new Set(next);
    for (const d of ALL_DIRS) {
      const was = activeDirs.has(d);
      const now = nextSet.has(d);
      if (was && !now) {
        activeDirs.delete(d);
        dirEls[d]?.classList.remove('pressed');
        dispatchKey(d, false);
      } else if (!was && now) {
        activeDirs.add(d);
        dirEls[d]?.classList.add('pressed');
        dispatchKey(d, true);
      }
    }
    dpad.classList.toggle('active', activeDirs.size > 0);
  };

  const updateDpadFromPoint = (clientX: number, clientY: number) => {
    const rect = dpad.getBoundingClientRect();
    const { dx, dy } = mapDpadDelta(clientX, clientY, rect, isRotatedLandscape());
    const radius = Math.min(rect.width, rect.height) / 2;
    const distance = Math.hypot(dx,dy);
    const scale = Math.min(1, radius*.53/Math.max(1,distance));
    cap.style.transform='translate3d('+dx*scale+'px,'+dy*scale+'px,0)';
    // Диагональ в списке иначе сдвигает выделение сразу на две строки.
    setDirs(analog ? dpadDirections(dx,dy,radius) :
      Math.abs(dx)>Math.abs(dy) ? dpadDirections(dx,0,radius) : dpadDirections(0,dy,radius));
  };

  const releaseDpad = () => {
    dpadPointerId = null;
    dpad.classList.remove('tracking');
    cap.style.transform='';
    setDirs([]);
  };

  dpad.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    event.stopPropagation();
    unlockAudio();
    if(dpadPointerId!==null)return;
    dpad.classList.add('tracking');
    dpadPointerId = event.pointerId;
    try {
      dpad.setPointerCapture(event.pointerId);
    } catch {
      /* synthetic pointer in tests */
    }
    updateDpadFromPoint(event.clientX, event.clientY);
  });

  dpad.addEventListener('pointermove', (event) => {
    if (dpadPointerId !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    updateDpadFromPoint(event.clientX, event.clientY);
  });

  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    dpad.addEventListener(name, (event) => {
      if (dpadPointerId !== event.pointerId) return;
      event.stopPropagation();
      releaseDpad();
    });
  }

  // Правые кнопки действий: мультитач, каждая отслеживается по своему pointerId.
  const heldButtons = new Map<number, { button: HTMLButtonElement; code: string }>();
  const actionWrap = pad.querySelector<HTMLElement>('.touch-actions');

  const releaseAction = (id: number) => {
    const held = heldButtons.get(id);
    if (!held) return;
    const {button,code}=held;
    heldButtons.delete(id);
    if (![...heldButtons.values()].some(h=>h.button===button)) {
      button.classList.remove('pressed');
      dispatchKey(code, false);
    }
  };

  actionWrap?.addEventListener('pointerdown', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button[data-code]');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    unlockAudio();
    try {
      button.setPointerCapture(event.pointerId);
    } catch {
      /* synthetic pointer in tests */
    }
    const alreadyHeld=[...heldButtons.values()].some(h=>h.button===button);
    const code=button.dataset.code!;
    heldButtons.set(event.pointerId,{button,code});
    if (!alreadyHeld) {
      button.classList.add('pressed');
      dispatchKey(code,true);
    }
  });

  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    actionWrap?.addEventListener(name, (event) => {
      event.stopPropagation();
      releaseAction((event as PointerEvent).pointerId);
    });
  }

  // Не пропускаем лишние мышиные события с тач-кнопок в Phaser.
  for (const type of ['mousedown', 'mouseup', 'mousemove', 'click']) {
    dpad.addEventListener(type, (e) => e.stopPropagation());
    actionWrap?.addEventListener(type, (e) => e.stopPropagation());
  }

  pad.addEventListener('contextmenu', (event) => event.preventDefault());

  const releaseAll = () => {
    releaseDpad();
    for (const id of [...heldButtons.keys()]) releaseAction(id);
  };
  releaseTouches=releaseAll;
  updateMode=(key)=>{
    const prompt=touchPrompt(key);
    if(!prompt.stick || analog!==prompt.analog)releaseDpad();
    if(prompt.focus !== (confirm.dataset.code==='KeyC') || !prompt.confirm){
      for(const [id,h] of heldButtons)if(h.button===confirm)releaseAction(id);
    }
    analog=prompt.analog;
    pad.dataset.mode=key;
    document.getElementById('game-shell')!.dataset.controls=key;
    dpad.hidden=!prompt.stick;
    stickLabel.textContent=prompt.stick;
    actionLabel.textContent=prompt.note;
    back.hidden=!prompt.back;
    back.querySelector('span')!.textContent=prompt.back;
    confirm.hidden=!prompt.confirm;
    confirm.dataset.code=prompt.focus?'KeyC':'Space';
    confirm.querySelector('span')!.textContent=prompt.confirm;
    map.hidden=!prompt.map;
    map.querySelector<HTMLElement>('[data-code="KeyB"]')!.hidden=key==='visited';
    map.querySelector<HTMLElement>('[data-code="KeyR"]')!.hidden=key!=='visited';
  };
  window.addEventListener('resize',releaseAll);
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', releaseAll);
}
