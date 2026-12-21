import { BrowserWindow, screen, type Menu, type Rectangle } from "electron";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { TrayMenu, TrayRow } from "../../shared/tray-menu";
import { isolatedWebPreferences } from "./melo-web-preferences";

export class TrayPopup {
  private window: BrowserWindow | null = null;
  private loading: Promise<void> | null = null;
  private actions: Array<() => void> = [];
  private request = 0;

  private createWindow() {
    const file = path.join(__dirname, "../renderer/tray.html");
    const devUrl = process.env.ELECTRON_RENDERER_URL;
    const url = devUrl
      ? new URL("tray.html", devUrl).href
      : pathToFileURL(file).href;
    const window = new BrowserWindow({
      show: false,
      frame: false,
      transparent: true,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      fullscreenable: false,
      webPreferences: {
        ...isolatedWebPreferences,
        preload: path.join(__dirname, "../preload/tray.cjs"),
      },
    });
    this.window = window;
    const { webContents } = window;
    webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    webContents.on("will-frame-navigate", (event) => event.preventDefault());
    webContents.on("will-redirect", (event) => event.preventDefault());
    webContents.on("will-attach-webview", (event) => event.preventDefault());
    const canAct = (event: Electron.IpcMainEvent) =>
      this.window === window &&
      window.isVisible() &&
      event.senderFrame === webContents.mainFrame &&
      event.senderFrame?.url === url;
    webContents.ipc.on("tray:choose", (event, key: unknown) => {
      if (!canAct(event) || typeof key !== "number" || !Number.isInteger(key))
        return;
      const action = this.actions[key];
      if (!action) return;
      window.hide();
      action();
    });
    webContents.ipc.on("tray:dismiss", (event) => {
      if (canAct(event)) window.hide();
    });
    window.on("blur", () => window.hide());
    window.on("closed", () => {
      this.window = null;
      this.loading = null;
      this.actions = [];
    });
    this.loading = devUrl ? window.loadURL(url) : window.loadFile(file);
    return window;
  }

  async show(anchor: Rectangle, menu: Menu, language: string) {
    const request = ++this.request;
    const window = this.window ?? this.createWindow();
    try {
      await this.loading;
    } catch (error) {
      if (!window.isDestroyed()) window.destroy();
      throw error;
    }
    if (request !== this.request || window.isDestroyed()) return;
    const actions: Array<() => void> = [];
    const serialize = (group: Menu): TrayRow[] =>
      group.items.map((item) => {
        const key = actions.length;
        actions.push(() => item.click(undefined, undefined, undefined));
        return {
          key,
          id: item.type === "separator" ? "separator" : item.id || "game",
          label: item.label,
          children: item.submenu && serialize(item.submenu),
        };
      });
    const payload: TrayMenu = { language, rows: serialize(menu) };
    this.actions = actions;
    const { bounds, workArea } = screen.getDisplayMatching(anchor);
    const margin = 8;
    const width = Math.min(236, workArea.width - 2 * margin);
    const height = Math.min(
      42 +
        payload.rows.reduce(
          (sum, row) => sum + (row.id === "separator" ? 9 : 31),
          0
        ),
      workArea.height - 2 * margin
    );
    const maxX = workArea.x + workArea.width;
    const maxY = workArea.y + workArea.height;
    const centerX = anchor.x + anchor.width / 2;
    const centerY = anchor.y + anchor.height / 2;
    const limit = (value: number, min: number, max: number) =>
      Math.max(min, Math.min(value, max));
    const besideLeft = centerX < workArea.x && workArea.x > bounds.x;
    const besideRight = centerX > maxX && maxX < bounds.x + bounds.width;
    const above = centerY >= workArea.y + workArea.height / 2;
    const x = besideLeft
      ? workArea.x + margin
      : besideRight
        ? maxX - width - margin
        : centerX - width / 2;
    const y =
      besideLeft || besideRight
        ? centerY - height / 2
        : above
          ? anchor.y - height - margin
          : anchor.y + anchor.height + margin;
    window.setBounds({
      x: Math.round(limit(x, workArea.x + margin, maxX - width - margin)),
      y: Math.round(limit(y, workArea.y + margin, maxY - height - margin)),
      width,
      height,
    });
    window.webContents.send("tray:menu", payload);
    window.show();
    window.focus();
  }
}
