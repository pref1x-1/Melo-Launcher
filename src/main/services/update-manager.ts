import updater, { type UpdateInfo } from "electron-updater";
import { app } from "electron";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parse } from "yaml";
import type { AppUpdaterEvent } from "@types";
import { logger, WindowManager } from "@main/services";
import { publishNotificationUpdateReadyToInstall } from "@main/services/notifications";

const { autoUpdater } = updater;

async function hasVerifiedUpdateChannel() {
  if (
    !app.isPackaged ||
    process.platform !== "win32" ||
    process.env.PORTABLE_EXECUTABLE_FILE
  )
    return false;

  try {
    const manifest = await readFile(
      path.join(process.resourcesPath, "app-update.yml"),
      "utf8"
    );
    const config = parse(manifest);
    const target = new URL(config.url);
    const publishers = Array.isArray(config.publisherName)
      ? config.publisherName
      : [config.publisherName];
    return (
      config.provider === "generic" &&
      target.protocol === "https:" &&
      !target.username &&
      !target.password &&
      publishers.length > 0 &&
      publishers.every(
        (name: unknown) => typeof name === "string" && name.trim().length > 0
      )
    );
  } catch {
    return false;
  }
}

export class UpdateManager {
  private static available: Promise<boolean> | undefined;
  private static checking = false;
  private static ready = false;

  private static sendEvent(event: AppUpdaterEvent) {
    WindowManager.mainWindow?.webContents.send("autoUpdaterEvent", event);
  }

  private static async configure() {
    if (!(await hasVerifiedUpdateChannel())) return false;
    autoUpdater.logger = logger;
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = false;
    autoUpdater.on("update-available", (info: UpdateInfo) => {
      this.sendEvent({ type: "update-available", info });
    });
    autoUpdater.on("update-downloaded", (info: UpdateInfo) => {
      if (this.ready) return;
      this.ready = true;
      this.sendEvent({ type: "update-downloaded" });
      publishNotificationUpdateReadyToInstall(info.version);
    });
    autoUpdater.on("error", () =>
      logger.warn("Melo update check or verification failed")
    );
    return true;
  }

  public static async checkForUpdates() {
    this.available ??= this.configure();
    if (!(await this.available)) return false;
    if (!this.checking && !this.ready) {
      this.checking = true;
      void autoUpdater
        .checkForUpdates()
        .then((result) => result?.downloadPromise)
        .catch(() => logger.warn("Unable to retrieve a verified Melo update"))
        .finally(() => {
          this.checking = false;
        });
    }
    return true;
  }

  public static installVerifiedUpdate() {
    if (!this.ready) return;
    this.ready = false;
    autoUpdater.quitAndInstall(false);
  }
}
