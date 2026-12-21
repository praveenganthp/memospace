import { app } from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function escapeDesktopExec(value: string): string {
  // Escape per XDG Desktop Entry Specification
  if (/[\s"'`\\$&|;<>()*?!]/.test(value)) {
    const escaped = value
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"')
      .replace(/\$/g, '\\$')
      .replace(/`/g, '\\`');
    return `"${escaped}"`;
  }
  return value;
}

export class AutostartService {
  getDesktopFilePath(): string {
    if (process.env.MEMOSPACE_AUTOSTART_PATH && process.env.MEMOSPACE_AUTOSTART_PATH.trim()) {
      return path.resolve(process.env.MEMOSPACE_AUTOSTART_PATH.trim());
    }
    const xdgConfigHome = process.env.XDG_CONFIG_HOME;
    const configDir =
      xdgConfigHome && xdgConfigHome.trim().length > 0
        ? xdgConfigHome.trim()
        : path.join(os.homedir(), '.config');
    return path.join(configDir, 'autostart', 'memospace.desktop');
  }

  private buildExecCommand(): string {
    if (process.env.APPIMAGE && process.env.APPIMAGE.trim().length > 0) {
      return escapeDesktopExec(process.env.APPIMAGE.trim());
    }
    if (app.isPackaged) {
      return escapeDesktopExec(process.execPath);
    }
    return `${escapeDesktopExec(process.execPath)} ${escapeDesktopExec(app.getAppPath())}`;
  }

  isEnabled(): boolean {
    if (process.platform !== 'linux') {
      return app.getLoginItemSettings().openAtLogin;
    }
    const filePath = this.getDesktopFilePath();
    if (!fs.existsSync(filePath)) return false;
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      if (/^X-GNOME-Autostart-enabled=false$/m.test(content)) return false;
      if (/^Hidden=true$/m.test(content)) return false;
      return true;
    } catch {
      return false;
    }
  }

  setEnabled(enabled: boolean, iconPath?: string): boolean {
    if (process.platform !== 'linux') {
      app.setLoginItemSettings({ openAtLogin: enabled });
      return enabled;
    }

    const filePath = this.getDesktopFilePath();
    if (!enabled) {
      if (fs.existsSync(filePath)) {
        fs.rmSync(filePath, { force: true });
      }
      return false;
    }

    const dir = path.dirname(filePath);
    fs.mkdirSync(dir, { recursive: true, mode: 0o755 });

    const execCmd = this.buildExecCommand();
    const lines = [
      '[Desktop Entry]',
      'Type=Application',
      'Name=MemoSpace',
      'Comment=Local-first offline desktop sticky notes',
      `Exec=${execCmd}`,
      'Terminal=false',
      'Categories=Utility;Office;',
      'StartupNotify=false',
      'X-GNOME-Autostart-enabled=true',
      'Hidden=false',
    ];
    if (iconPath && fs.existsSync(iconPath)) {
      lines.splice(6, 0, `Icon=${iconPath}`);
    }

    fs.writeFileSync(filePath, lines.join('\n') + '\n', { encoding: 'utf8', mode: 0o644 });
    return true;
  }
}
