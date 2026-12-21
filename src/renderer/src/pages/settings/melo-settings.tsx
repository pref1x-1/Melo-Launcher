import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@renderer/components";
import {
  accents,
  loadMeloAppearance,
  saveMeloAppearance,
  themes,
  type Accent,
  type MeloAppearance,
  type ThemeMode,
} from "@renderer/melo-appearance";
import "./melo-settings.scss";

type Diagnostics = Awaited<
  ReturnType<typeof window.electron.getMeloSecurityStatus>
>;

export function MeloAppearanceSettings() {
  const { t } = useTranslation("melo");
  const [appearance, setAppearance] = useState(loadMeloAppearance);
  const [failed, setFailed] = useState(false);
  const update = (change: Partial<MeloAppearance>) => {
    const next = { ...appearance, ...change };
    try {
      saveMeloAppearance(next);
      setAppearance(next);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };

  return (
    <section className="melo-settings" aria-labelledby="melo-appearance-title">
      <h2 id="melo-appearance-title">{t("appearance")}</h2>
      <div className="melo-settings__row">
        <label htmlFor="melo-theme">{t("theme")}</label>
        <select
          id="melo-theme"
          value={appearance.theme}
          onChange={(event) =>
            update({ theme: event.target.value as ThemeMode })
          }
        >
          {themes.map((theme) => (
            <option key={theme} value={theme}>
              {t(theme)}
            </option>
          ))}
        </select>
      </div>
      <div className="melo-settings__row">
        <label htmlFor="melo-accent">{t("accent")}</label>
        <select
          id="melo-accent"
          value={appearance.accent}
          onChange={(event) => update({ accent: event.target.value as Accent })}
        >
          {accents.map((accent) => (
            <option key={accent} value={accent}>
              {t(accent)}
            </option>
          ))}
        </select>
      </div>
      {failed && <p role="alert">{t("preference_failed")}</p>}
    </section>
  );
}

export function MeloSecuritySettings() {
  const { t } = useTranslation("melo");
  const [feedbackReady, setFeedbackReady] = useState(false);
  const [status, setStatus] = useState<Diagnostics>();
  const [result, setResult] = useState<"idle" | "running" | "failed">("idle");

  const runDiagnostics = async () => {
    setResult("running");
    try {
      const [diagnostics, feedbackConfigured] = await Promise.all([
        window.electron.getMeloSecurityStatus(),
        window.electron.meloFeedbackAvailable(),
      ]);
      setStatus(diagnostics);
      setFeedbackReady(feedbackConfigured);
      setResult("idle");
    } catch {
      setStatus(undefined);
      setResult("failed");
    }
  };

  return (
    <section className="melo-settings" aria-labelledby="melo-security-title">
      <h2 id="melo-security-title">{t("security")}</h2>
      <Button
        type="button"
        theme="outline"
        onClick={runDiagnostics}
        disabled={result === "running"}
      >
        {t(result === "running" ? "checking" : "run_diagnostics")}
      </Button>
      {result === "failed" && <p role="alert">{t("diagnostics_failed")}</p>}
      {status && (
        <dl aria-live="polite">
          {(
            [
              [
                "security_network",
                status.webSecurityEnabled ? "enabled" : "security_disabled",
              ],
              [
                "security_node",
                status.nodeIntegrationEnabled ? "enabled" : "security_disabled",
              ],
              [
                "security_hydra",
                status.hydraSession ? "security_active" : "security_inactive",
              ],
              [
                "security_feedback",
                feedbackReady ? "available" : "unavailable",
              ],
            ] as const
          ).map(([label, value]) => (
            <div className="melo-settings__row" key={label}>
              <dt>{t(label)}</dt>
              <dd>{t(value)}</dd>
            </div>
          ))}
          <div className="melo-settings__row">
            <dt>{t("renderer_isolation")}</dt>
            <dd>
              {t(
                status.rendererIsolated && window.electron.rendererSandboxed
                  ? "enabled"
                  : "configuration_mismatch"
              )}
            </dd>
          </div>
          <div className="melo-settings__row">
            <dt>{t("os_credential_storage")}</dt>
            <dd>
              {t(status.secureStorageAvailable ? "available" : "unavailable")}
            </dd>
          </div>
          <div className="melo-settings__row">
            <dt>{t("build_type")}</dt>
            <dd>{t(status.packaged ? "packaged" : "development")}</dd>
          </div>
          <div className="melo-settings__row">
            <dt>{t("electron_version")}</dt>
            <dd>{status.runtimeVersion}</dd>
          </div>
        </dl>
      )}
      <p>{t("update_channel_status")}</p>
    </section>
  );
}

export function MeloAboutSettings() {
  const { t } = useTranslation("melo");
  const [version, setVersion] = useState("");
  useEffect(() => {
    let mounted = true;
    window.electron.getVersion().then(
      (value) => {
        if (mounted) setVersion(value);
      },
      () => {}
    );
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <section className="melo-settings" aria-labelledby="melo-about-title">
      <h2 id="melo-about-title">{t("about")}</h2>
      <p className="melo-settings__tagline">{t("tagline")}</p>
      {version && <p>{t("version", { version })}</p>}
      <p>{t("attribution")}</p>
      <Button
        type="button"
        theme="outline"
        onClick={() =>
          window.electron.openExternal(
            "https://github.com/hydralauncher/hydra/blob/main/LICENSE"
          )
        }
      >
        {t("upstream_license")}
      </Button>
    </section>
  );
}
