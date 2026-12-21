import { contextBridge, ipcRenderer } from "electron";
import type { TrayMenu } from "../shared/tray-menu";

contextBridge.exposeInMainWorld("meloTray", {
  onMenu: (show: (menu: TrayMenu) => void) => {
    ipcRenderer.on("tray:menu", (_event, menu: TrayMenu) => show(menu));
  },
  choose: (key: number) => ipcRenderer.send("tray:choose", key),
  dismiss: () => ipcRenderer.send("tray:dismiss"),
});
