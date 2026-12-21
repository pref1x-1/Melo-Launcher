import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRightIcon,
  DownloadIcon,
  StackIcon,
  TelescopeIcon,
} from "@primer/octicons-react";
import Skeleton, { SkeletonTheme } from "react-loading-skeleton";

import { Button, GameCard, Hero } from "@renderer/components";
import { buildGameDetailsPath, ensureArray } from "@renderer/helpers";
import { useAppSelector, useDownload, useLibrary } from "@renderer/hooks";
import { levelDBService } from "@renderer/services/leveldb.service";
import { CatalogueCategory, getDisplayedPlayTimeInMilliseconds } from "@shared";
import type { DownloadSource, ShopAssets, Steam250Game } from "@types";
import "./home.scss";

type CatalogueResult =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; games: ShopAssets[] };

const dateValue = (date: Date | string | null) =>
  date ? new Date(date).getTime() : 0;

export default function Home() {
  const gameRunning = useAppSelector((state) => Boolean(state.gameRunning.gameRunning));
  const { t, i18n } = useTranslation(["melo", "home", "sidebar"]);
  const navigate = useNavigate();
  const { library, downloadLibrary } = useLibrary();
  const { lastPacket } = useDownload();
  const hasLoaded = useAppSelector((state) => state.library.hasLoaded);
  const [randomGame, setRandomGame] = useState<Steam250Game | null>(null);
  const [category, setCategory] = useState(CatalogueCategory.Hot);
  const [retry, setRetry] = useState(0);
  const [catalogue, setCatalogue] = useState<CatalogueResult>({
    status: "loading",
  });

  const { recent, totalPlaytime } = useMemo(() => {
    const visible = library.filter((game) => !game.isDeleted);
    const recent = visible
      .filter((game) => dateValue(game.lastTimePlayed) > 0)
      .sort((a, b) => dateValue(b.lastTimePlayed) - dateValue(a.lastTimePlayed))
      .slice(0, 4);
    const totalPlaytime = visible.reduce(
      (total, game) =>
        total + Math.max(0, getDisplayedPlayTimeInMilliseconds(game) || 0),
      0
    );
    return { recent, totalPlaytime };
  }, [library]);

  const activeDownload = downloadLibrary.find(
    ({ download }) => download?.status === "active"
  );
  const liveProgress =
    activeDownload && lastPacket?.gameId === activeDownload.id
      ? lastPacket.progress
      : activeDownload?.download?.progress;
  const percent =
    typeof liveProgress === "number" && Number.isFinite(liveProgress)
      ? Math.min(1, Math.max(0, liveProgress))
      : undefined;
  const number = useMemo(
    () =>
      new Intl.NumberFormat(i18n.resolvedLanguage, {
        maximumFractionDigits: 1,
      }),
    [i18n.resolvedLanguage]
  );
  const percentFormat = useMemo(
    () =>
      new Intl.NumberFormat(i18n.resolvedLanguage, {
        maximumFractionDigits: 0,
        style: "percent",
      }),
    [i18n.resolvedLanguage]
  );

  useEffect(() => {
    let cancelled = false;
    setCatalogue({ status: "loading" });
    const fetchCatalogue = async () => {
      try {
        const sources = (await levelDBService.values(
          "downloadSources"
        )) as DownloadSource[];
        if (cancelled) return;
        const downloadSourceIds = [...sources]
          .sort((a, b) => dateValue(b.createdAt) - dateValue(a.createdAt))
          .map((source) => source.id);
        const games = await window.electron.hydraApi.get<ShopAssets[]>(
          `/catalogue/${category}`,
          { params: { take: 12, skip: 0, downloadSourceIds }, needsAuth: false }
        );
        if (!cancelled)
          setCatalogue({
            status: "ready",
            games: ensureArray(games, `/catalogue/${category}`),
          });
      } catch {
        if (!cancelled) setCatalogue({ status: "error" });
      }
    };
    void fetchCatalogue();
    return () => {
      cancelled = true;
    };
  }, [category, retry]);

  useEffect(() => {
    let cancelled = false;
    window.electron.getRandomGame().then(
      (game) => {
        if (!cancelled && game) setRandomGame(game);
      },
      () => {}
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const lead = recent[0];
  const artwork = lead?.customHeroImageUrl ?? lead?.libraryHeroImageUrl;

  return (
    <SkeletonTheme
      baseColor="var(--melo-surface)"
      highlightColor="var(--melo-elevated)"
    >
      <div className="melo-home" data-game-running={gameRunning}>
        <header className="melo-home__heading">
          <h1>{t("dashboard")}</h1>
          <Link to="/library" className="melo-home__text-link">
            <StackIcon size={16} /> {t("library", { ns: "sidebar" })}
          </Link>
        </header>

        <div className="melo-home__overview">
          <section
            className="melo-home__lead"
            aria-labelledby="melo-continue-title"
          >
            <h2 id="melo-continue-title">{t("continue_playing")}</h2>
            {lead ? (
              <Link
                className="melo-home__feature"
                to={buildGameDetailsPath(lead)}
              >
                {artwork && (
                  <img
                    className="melo-home__art"
                    src={artwork}
                    alt=""
                    decoding="async"
                  />
                )}
                <div className="melo-home__feature-caption">
                  <span>{lead.title}</span>
                  <ArrowRightIcon size={20} />
                </div>
              </Link>
            ) : (
              <div className="melo-home__empty" aria-busy={!hasLoaded}>
                <p>{hasLoaded ? t("no_recent_games") : t("loading_library")}</p>
                <Link to="/library" className="melo-home__text-link">
                  {t("open_library")} <ArrowRightIcon size={14} />
                </Link>
              </div>
            )}
          </section>

          <section
            className="melo-home__activity"
            aria-labelledby="melo-activity-title"
          >
            <h2 id="melo-activity-title">{t("library_activity")}</h2>
            <div className="melo-home__activity-panel">
              {hasLoaded && (
                <dl className="melo-home__summary">
                  <div>
                    <dt>{t("games_in_library")}</dt>
                    <dd>{number.format(library.length)}</dd>
                  </div>
                  <div>
                    <dt>{t("hours_played")}</dt>
                    <dd>{number.format(totalPlaytime / 3_600_000)}</dd>
                  </div>
                </dl>
              )}
              {recent.length > 1 && (
                <ul className="melo-home__recent">
                  {recent.slice(1).map((game) => (
                    <li key={game.id}>
                      <Link to={buildGameDetailsPath(game)}>
                        {(game.customIconUrl ?? game.iconUrl) && (
                          <img
                            src={
                              game.customIconUrl ?? game.iconUrl ?? undefined
                            }
                            alt=""
                            loading="lazy"
                            decoding="async"
                          />
                        )}
                        <span>{game.title}</span>
                        <ArrowRightIcon size={14} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <Link to="/downloads" className="melo-home__download">
                <DownloadIcon size={16} />
                <span>
                  <strong>
                    {activeDownload
                      ? activeDownload.title
                      : t("downloads", { ns: "sidebar" })}
                  </strong>
                  {hasLoaded && (
                    <small>
                      {activeDownload
                        ? t("download_active")
                        : t("no_active_downloads")}
                    </small>
                  )}
                </span>
                {percent !== undefined && (
                  <span>{percentFormat.format(percent)}</span>
                )}
              </Link>
            </div>
          </section>
        </div>

        <section
          className="melo-home__discover"
          aria-labelledby="melo-discover-title"
        >
          <header className="melo-home__heading">
            <h2 id="melo-discover-title">{t("discover")}</h2>
            <Link to="/catalogue" className="melo-home__text-link">
              {t("browse_catalogue")} <ArrowRightIcon size={14} />
            </Link>
          </header>
          <Hero />
          <div className="melo-home__filters">
            <div role="group" aria-label={t("discovery_filters")}>
              {Object.values(CatalogueCategory).map((option) => (
                <button
                  type="button"
                  key={option}
                  aria-pressed={option === category}
                  onClick={() => setCategory(option)}
                >
                  <span className="melo-home__emoji" aria-hidden="true">
                    {{ hot: "🔥", weekly: "🗓️", achievements: "🏆" }[option]}
                  </span>
                  {t(option)}
                </button>
              ))}
            </div>
            <Button
              type="button"
              theme="outline"
              disabled={!randomGame}
              onClick={() => {
                if (randomGame)
                  navigate(
                    buildGameDetailsPath(
                      { ...randomGame, shop: "steam" },
                      { fromRandomizer: "1" }
                    )
                  );
              }}
            >
              <TelescopeIcon size={16} /> {t("surprise_me", { ns: "home" })}
            </Button>
          </div>
          {catalogue.status === "error" && (
            <div className="melo-home__feedback" role="status">
              <p>{t("catalogue_unavailable")}</p>
              <Button
                type="button"
                theme="outline"
                onClick={() => setRetry((value) => value + 1)}
              >
                {t("retry")}
              </Button>
            </div>
          )}
          {catalogue.status === "ready" && catalogue.games.length === 0 && (
            <p className="melo-home__feedback">
              {t("no_results", { ns: "home" })}
            </p>
          )}
          {catalogue.status !== "error" && (
            <div
              className="melo-home__games"
              aria-busy={catalogue.status === "loading"}
            >
              {catalogue.status === "loading"
                ? Array.from({ length: 6 }, (_, index) => (
                    <Skeleton key={index} className="melo-home__skeleton" />
                  ))
                : catalogue.games.map((game) => (
                    <GameCard
                      key={`${game.shop}:${game.objectId}`}
                      game={game}
                      onClick={() => navigate(buildGameDetailsPath(game))}
                    />
                  ))}
            </div>
          )}
        </section>
      </div>
    </SkeletonTheme>
  );
}
