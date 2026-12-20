import { unlockAudio } from './sfx';

// Каждый палец удерживает отдельную команду, например направление вместе с C.
export function setupTouch() {
  const pad = document.getElementById('touch-pad')!;
  const held = new Map<number, HTMLButtonElement>();
  const dispatch = (button: HTMLButtonElement, pressed: boolean) => {
    button.classList.toggle('pressed', pressed);
    window.dispatchEvent(new KeyboardEvent(pressed ? 'keydown' : 'keyup', {
      code: button.dataset.code, bubbles: true, cancelable: true,
    }));
  };
  const release = (id: number) => {
    const button = held.get(id);
    if (!button) return;
    held.delete(id);
    if (![...held.values()].includes(button)) dispatch(button, false);
  };
  pad.addEventListener('pointerdown', event => {
    const button = (event.target as Element).closest('button');
    if (!button) return;
    event.preventDefault();
    unlockAudio();
    button.setPointerCapture(event.pointerId);
    if (![...held.values()].includes(button)) dispatch(button, true);
    held.set(event.pointerId, button);
  });
  for (const name of ['pointerup','pointercancel','lostpointercapture'] as const) {
    pad.addEventListener(name,event=>release(event.pointerId));
  }
  pad.addEventListener('contextmenu',event=>event.preventDefault());
  const releaseAll = () => { for (const id of held.keys()) release(id); };
  window.addEventListener('blur',releaseAll);
  document.addEventListener('visibilitychange',releaseAll);
}
