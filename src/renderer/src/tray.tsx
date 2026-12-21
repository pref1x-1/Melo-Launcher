import {
  ArrowLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  GearIcon,
  HistoryIcon,
  HomeIcon,
  PlayIcon,
  SignOutIcon,
  SyncIcon,
} from "@primer/octicons-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import type { TrayMenu, TrayRow } from "../../shared/tray-menu";
import MeloMark from "./assets/melo-mark.svg?react";
import "@fontsource/noto-sans/400.css";
import "@fontsource/noto-sans/700.css";
import "./melo-appearance";
import "./scss/melo-tokens.scss";
import "./tray.scss";

declare global {
  interface Window {
    meloTray: {
      onMenu: (show: (menu: TrayMenu) => void) => void;
      choose: (key: number) => void;
      dismiss: () => void;
    };
  }
}

const icons: Record<string, typeof HomeIcon> = {
  open: HomeIcon,
  recent: HistoryIcon,
  downloads: DownloadIcon,
  pause: DownloadIcon,
  resume: PlayIcon,
  settings: GearIcon,
  restart: SyncIcon,
  quit: SignOutIcon,
};

function Tray({ menu }: Readonly<{ menu: TrayMenu }>) {
  const [recent, setRecent] = useState<TrayRow | null>(null);
  const actions = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.lang = menu.language;
    document.documentElement.dir = /^(ar|fa|he|ur)(-|$)/i.test(menu.language)
      ? "rtl"
      : "ltr";
  }, [menu.language]);

  useLayoutEffect(() => {
    actions.current?.querySelector("button")?.focus();
  }, [recent]);

  return (
    <main
      className="tray"
      aria-label="Melo Launcher"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          if (recent) setRecent(null);
          else window.meloTray.dismiss();
          return;
        }
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        const buttons = Array.from(
          actions.current?.querySelectorAll("button") ?? []
        );
        const index = buttons.findIndex((button) => button === event.target);
        const step = event.key === "ArrowDown" ? 1 : -1;
        buttons[(index + step + buttons.length) % buttons.length]?.focus();
        event.preventDefault();
      }}
    >
      <header className="tray__header">
        <MeloMark width={18} height={18} aria-hidden="true" />
        <span>Melo Launcher</span>
      </header>
      <div className="tray__actions" ref={actions}>
        {recent && (
          <button className="tray__row" onClick={() => setRecent(null)}>
            <ArrowLeftIcon className="tray__direction" />
            <span>{recent.label}</span>
          </button>
        )}
        {(recent?.children ?? menu.rows).map((row) => {
          if (row.id === "separator")
            return <hr className="tray__divider" key={row.key} />;
          const Icon = icons[row.id] ?? PlayIcon;
          return (
            <button
              className={`tray__row${row.id === "quit" ? " tray__row--danger" : ""}`}
              key={row.key}
              onClick={() =>
                row.children ? setRecent(row) : window.meloTray.choose(row.key)
              }
              title={row.id === "game" ? row.label : undefined}
            >
              <Icon size={16} />
              <span>{row.label}</span>
              {row.children && (
                <ChevronRightIcon className="tray__direction" size={12} />
              )}
            </button>
          );
        })}
      </div>
    </main>
  );
}

const root = createRoot(document.getElementById("root")!);
let menuVersion = 0;
window.meloTray.onMenu((menu) => root.render(<Tray key={menuVersion++} menu={menu} />));
