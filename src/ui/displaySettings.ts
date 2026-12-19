export function setupDisplaySettings(): void {
  const shell = document.querySelector<HTMLElement>('#game-shell')!;
  const settings = document.querySelector<HTMLButtonElement>('#settings-toggle')!;
  const panel = document.querySelector<HTMLElement>('#settings-panel')!;
  const fullscreen = document.querySelector<HTMLButtonElement>('#fullscreen-toggle')!;
  const status = document.querySelector<HTMLElement>('#fullscreen-status')!;
  let switching = false;

  function showPanel(open: boolean): void {
    panel.hidden = !open;
    settings.setAttribute('aria-expanded', String(open));
  }

  function message(text: string): void {
    status.hidden = !text;
    status.textContent = text;
  }

  function refresh(): void {
    fullscreen.textContent = document.fullscreenElement === shell
      ? 'Выйти из полноэкранного режима'
      : 'Полноэкранный режим';
    fullscreen.disabled = !document.fullscreenEnabled;
  }

  async function toggleFullscreen(): Promise<void> {
    if (switching) return;
    if (!document.fullscreenEnabled) {
      message('В этом окне браузер не разрешает полноэкранный режим.');
      return;
    }

    switching = true;
    message('');
    try {
      if (document.fullscreenElement === shell) await document.exitFullscreen();
      else await shell.requestFullscreen();
      showPanel(false);
      shell.focus({ preventScroll: true });
    } catch {
      message('Не удалось переключить полноэкранный режим.');
    } finally {
      switching = false;
      refresh();
    }
  }

  settings.addEventListener('click', () => {
    showPanel(panel.hidden);
    if (!document.fullscreenEnabled && !panel.hidden) {
      message('В этом окне браузер не разрешает полноэкранный режим.');
    } else message('');
    if (panel.hidden) shell.focus({ preventScroll: true });
  });
  shell.addEventListener('pointerdown', () => {
    if (document.activeElement === settings || panel.contains(document.activeElement)) {
      shell.focus({ preventScroll: true });
    }
  });
  fullscreen.addEventListener('click', () => void toggleFullscreen());
  document.addEventListener('fullscreenchange', refresh);
  window.addEventListener('keydown', event => {
    const shortcut = !event.ctrlKey && !event.metaKey && !event.shiftKey &&
      ((!event.altKey && event.code === 'KeyF') || (event.altKey && event.code === 'Enter'));
    if (shortcut) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) void toggleFullscreen();
      return;
    }

    // У кнопок остаётся нативное управление с клавиатуры, отдельно от Phaser.
    const onSettings = event.target === settings || (event.target instanceof Node && panel.contains(event.target));
    if (onSettings && (event.code === 'Space' || event.code === 'Enter')) event.stopImmediatePropagation();
    if (event.code === 'Escape' && !panel.hidden && !document.fullscreenElement) {
      event.preventDefault();
      event.stopImmediatePropagation();
      showPanel(false);
      shell.focus({ preventScroll: true });
    }
  }, { capture: true });
  refresh();
}
