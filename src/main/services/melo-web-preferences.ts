import path from "node:path";
import { NATIVE_WINDOW_DECORATIONS_ARGUMENT } from "../../shared/window-layout";

export const isolatedWebPreferences: Electron.WebPreferences = {
  sandbox: true,
  contextIsolation: true,
  nodeIntegration: false,
  nodeIntegrationInSubFrames: false,
  webSecurity: true,
};

export function meloWebPreferences(
  nativeDecorations = false
): Electron.WebPreferences {
  return {
    ...isolatedWebPreferences,
    preload: path.join(__dirname, "../preload/index.cjs"),
    additionalArguments: [
      ...(nativeDecorations ? [NATIVE_WINDOW_DECORATIONS_ARGUMENT] : []),
      ...(process.env.PORTABLE_EXECUTABLE_FILE ? ["--melo-portable"] : []),
      ...(process.platform === "linux" &&
      (process.env.XDG_SESSION_TYPE === "wayland" ||
        process.env.WAYLAND_DISPLAY)
        ? ["--melo-wayland"]
        : []),
    ],
  };
}
