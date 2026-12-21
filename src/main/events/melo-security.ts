import { app, safeStorage } from "electron";
import { HydraApi } from "../services/hydra-api";
import { registerEvent } from "./register-event";
import { isolatedWebPreferences } from "../services/melo-web-preferences";

registerEvent(
  "getMeloSecurityStatus",
  () => {
    const preferences = isolatedWebPreferences;
    const secureStorage =
      safeStorage.isEncryptionAvailable() &&
      (process.platform !== "linux" ||
        safeStorage.getSelectedStorageBackend() !== "basic_text");

    return {
      rendererIsolated:
        preferences?.contextIsolation === true &&
        preferences.sandbox === true &&
        preferences.nodeIntegration === false &&
        preferences.nodeIntegrationInSubFrames === false &&
        preferences.webSecurity !== false,
      webSecurityEnabled: preferences.webSecurity === true,
      nodeIntegrationEnabled: preferences.nodeIntegration !== false,
      hydraSession: HydraApi.isLoggedIn(),
      secureStorageAvailable: secureStorage,
      packaged: app.isPackaged,
      runtimeVersion: process.versions.electron,
    };
  },
  { jsonSafeResult: true }
);
