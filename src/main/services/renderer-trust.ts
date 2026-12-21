import { app, type IpcMainInvokeEvent, type WebContents } from "electron";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { isTrustedEpicSender } from "../events/epic/epic-ipc-sender";

const appDocument = pathToFileURL(
  path.join(__dirname, "../renderer/index.html")
).href;
const trustedDocuments = [appDocument];
const trustedWindows = new WeakSet<WebContents>();

if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) {
  trustedDocuments.push(process.env.ELECTRON_RENDERER_URL);
}

const matchesDocument = (url: string) =>
  isTrustedEpicSender({ id: 0, isMainFrame: true, url }, 0, trustedDocuments);

export function protectAppRenderer(contents: WebContents) {
  if (trustedWindows.has(contents)) return;
  trustedWindows.add(contents);
  contents.on("will-frame-navigate", (event) => {
    if (event.isMainFrame && !matchesDocument(event.url))
      event.preventDefault();
  });
  contents.on("will-redirect", (event) => {
    if (event.isMainFrame && !matchesDocument(event.url))
      event.preventDefault();
  });
  contents.on("will-attach-webview", (event) => event.preventDefault());
}

export function assertAppRenderer(event: IpcMainInvokeEvent) {
  const frame = event.senderFrame;
  if (
    !trustedWindows.has(event.sender) ||
    !frame ||
    frame !== event.sender.mainFrame ||
    !matchesDocument(frame.url)
  ) {
    throw new Error("Untrusted renderer");
  }
}
