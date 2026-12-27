import { Sfx, unlockAudio } from './sfx';
import { isMobileTouch } from './mobileLandscape';
import { isTouchPadVisible, setTouchPadVisible } from './touch';

export function setupDisplaySettings(): void {
  const shell = document.querySelector<HTMLElement>('#game-shell')!;
  const root = document.querySelector<HTMLElement>('#game-settings')!;
  const settings = document.querySelector<HTMLButtonElement>('#settings-toggle')!;
  const quickFs = document.querySelector<HTMLButtonElement>('#quick-fs');
  const panel = document.querySelector<HTMLElement>('#settings-panel')!;
  const fullscreen = document.querySelector<HTMLButtonElement>('#fullscreen-toggle')!;
  const fullscreenLabel = fullscreen.querySelector<HTMLElement>('.item-label')!;
  const sound = document.querySelector<HTMLButtonElement>('#sound-toggle')!;
  const soundLabel = sound.querySelector<HTMLElement>('.item-label')!;
  const touchToggle = document.querySelector<HTMLButtonElement>('#touch-toggle');
  const touchLabel = touchToggle?.querySelector<HTMLElement>('.item-label');
  const status = document.querySelector<HTMLElement>('#fullscreen-status')!;
  let switching = false;
  const warning = document.getElementById('save-warning')!;
  const failed = new Set<string>();
  window.addEventListener('save-status', event => {
    const { key, ok } = (event as CustomEvent<{ key: string; ok: boolean }>).detail;
    if (ok) failed.delete(key);
    else failed.add(key);
    warning.hidden = !failed.size;
  });

  function showPanel(open: boolean): void {
    panel.hidden = !open;
    if (!open) {
      panel.querySelector('details')?.removeAttribute('open');
      panel.scrollTop = 0;
    }
    settings.setAttribute('aria-expanded', String(open));
  }

  function message(text: string): void {
    status.hidden = !text;
    status.textContent = text;
  }

  function fullscreenHint(): string {
    if (isMobileTouch()) return 'Игра уже занимает всё окно. Чтобы скрыть панели браузера, добавьте игру на экран «Домой» и откройте со значка.';
    return 'В этом окне браузер не разрешает полноэкранный режим.';
  }

  function refresh(): void {
    const inFs = document.fullscreenElement === document.documentElement;
    fullscreenLabel.textContent = inFs
      ? 'Выйти из полного экрана'
      : 'Полный экран';
    fullscreen.disabled = !document.fullscreenEnabled;
    fullscreen.hidden = isMobileTouch() && !document.fullscreenEnabled;
    if (quickFs) {
      quickFs.hidden = !document.fullscreenEnabled || inFs;
    }
    soundLabel.textContent = Sfx.isMuted() ? 'Звук: выкл' : 'Звук: вкл';
    if (touchLabel) {
      touchLabel.textContent = isTouchPadVisible() ? 'Кнопки: вкл' : 'Кнопки: выкл';
    }
  }

  function toggleSound(): void {
    unlockAudio();
    const muted = Sfx.toggleMute();
    if (!muted) Sfx.confirm();
    refresh();
  }

  async function toggleFullscreen(): Promise<void> {
    if (switching) return;
    if (!document.fullscreenEnabled) {
      message(fullscreenHint());
      return;
    }

    switching = true;
    message('');
    try {
      if (document.fullscreenElement === document.documentElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen({navigationUI:'hide'});
      }
      showPanel(false);
      shell.focus({ preventScroll: true });
    } catch {
      message('Не удалось переключить полноэкранный режим.');
    } finally {
      switching = false;
      refresh();
    }
  }

  // Не пропускаем клики и наведение по меню настроек в холст Phaser под ним.
  for (const type of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'mousemove']) {
    root.addEventListener(type, (event) => event.stopPropagation());
  }

  quickFs?.addEventListener('click', () => {
    unlockAudio();
    Sfx.confirm();
    void toggleFullscreen();
  });

  const help = panel.querySelector('details')!;
  help.addEventListener('toggle', () => {
    if (help.open) panel.scrollTop = help.offsetTop - panel.offsetTop;
    else panel.scrollTop = 0;
    window.dispatchEvent(new CustomEvent('game-help',{detail:help.open}));
  });

  settings.addEventListener('click', () => {
    unlockAudio();
    const opening = panel.hidden;
    showPanel(opening);
    if (opening) Sfx.move();
    else Sfx.cancel();
    if (!document.fullscreenEnabled && !panel.hidden) {
      message(fullscreenHint());
    } else message('');
    if (panel.hidden) shell.focus({ preventScroll: true });
  });
  shell.addEventListener('pointerdown', (event) => {
    if (!(event.target instanceof Node) || !root.contains(event.target)) {
      if (!panel.hidden) showPanel(false);
      if (document.activeElement === settings || panel.contains(document.activeElement)) {
        shell.focus({ preventScroll: true });
      }
    }
  });
  fullscreen.addEventListener('click', () => {
    unlockAudio();
    Sfx.confirm();
    void toggleFullscreen();
  });
  sound.addEventListener('click', () => {
    toggleSound();
    shell.focus({ preventScroll: true });
  });
  touchToggle?.addEventListener('click', () => {
    unlockAudio();
    Sfx.confirm();
    setTouchPadVisible(!isTouchPadVisible());
    refresh();
    shell.focus({ preventScroll: true });
  });
  document.addEventListener('fullscreenchange', refresh);
  window.addEventListener('resize', refresh);
  window.addEventListener('keydown', event => {
    const fsShortcut = !event.ctrlKey && !event.metaKey && !event.shiftKey &&
      ((!event.altKey && event.code === 'KeyF') || (event.altKey && event.code === 'Enter'));
    if (fsShortcut) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) void toggleFullscreen();
      return;
    }

    const muteShortcut = !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.code === 'KeyM';
    if (muteShortcut) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) toggleSound();
      return;
    }

    if (help.open && event.code !== 'Escape') event.stopImmediatePropagation();
    // У кнопок остаётся нативное управление с клавиатуры, отдельно от Phaser.
    const onSettings = event.target === settings || (event.target instanceof Node && panel.contains(event.target));
    if (onSettings && (event.code === 'Space' || event.code === 'Enter')) event.stopImmediatePropagation();
    if (event.code === 'Escape' && !panel.hidden) {
      event.preventDefault();
      event.stopImmediatePropagation();
      Sfx.cancel();
      showPanel(false);
      shell.focus({ preventScroll: true });
    }
  }, { capture: true });
  refresh();
}
