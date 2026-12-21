import { Menu, Tray, nativeImage } from 'electron';
import fs from 'node:fs';
import type { TrayAction } from '../../src/types/memospace';

export class TrayService {
  private tray: Tray | null = null;

  constructor(
    private readonly iconPath: string,
    private readonly callbacks: {
      isWindowVisible: () => boolean;
      onShowWindow: () => void;
      onToggleWindow: () => void;
      onAction: (action: TrayAction) => void;
      onQuit: () => void;
    }
  ) {}

  create(): void {
    if (this.tray) return;

    let image = nativeImage.createEmpty();
    if (fs.existsSync(this.iconPath)) {
      image = nativeImage.createFromPath(this.iconPath);
      if (!image.isEmpty()) {
        image = image.resize({ width: 22, height: 22 });
      }
    }

    this.tray = new Tray(image);
    this.tray.setToolTip('MemoSpace — Local Sticky Notes');
    this.refreshMenu();

    this.tray.on('click', () => {
      this.callbacks.onToggleWindow();
    });
    this.tray.on('double-click', () => {
      this.callbacks.onShowWindow();
    });
  }

  refreshMenu(): void {
    if (!this.tray) return;
    const visible = this.callbacks.isWindowVisible();
    const menu = Menu.buildFromTemplate([
      {
        label: 'Open MemoSpace',
        click: () => this.callbacks.onShowWindow(),
      },
      {
        label: 'New Sticky Note',
        click: () => {
          this.callbacks.onShowWindow();
          this.callbacks.onAction('new-note');
        },
      },
      {
        label: visible ? 'Hide Window' : 'Show Window',
        click: () => this.callbacks.onToggleWindow(),
      },
      { type: 'separator' },
      {
        label: 'Settings',
        click: () => {
          this.callbacks.onShowWindow();
          this.callbacks.onAction('open-settings');
        },
      },
      { type: 'separator' },
      {
        label: 'Quit MemoSpace',
        click: () => this.callbacks.onQuit(),
      },
    ]);
    this.tray.setContextMenu(menu);
  }

  destroy(): void {
    if (this.tray) {
      this.tray.destroy();
      this.tray = null;
    }
  }
}
