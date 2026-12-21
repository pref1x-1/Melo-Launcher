import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  BugIcon,
  LightBulbIcon,
  CommentIcon,
  XIcon,
} from "@primer/octicons-react";
import { useAppSelector } from "@renderer/hooks";
import {
  feedbackCategories,
  feedbackLimits,
  feedbackMedia,
  type FeedbackResult,
} from "../../../../shared/melo-feedback";
import "./melo-feedback.scss";

const categoryIcons = {
  bug: BugIcon,
  feature: LightBulbIcon,
  other: CommentIcon,
};

export function MeloFeedback({ close }: Readonly<{ close: () => void }>) {
  const { t } = useTranslation("melo");
  const dialog = useRef<HTMLDialogElement>(null);
  const signedIn = useAppSelector((state) =>
    Boolean(state.userDetails.userDetails?.id)
  );
  const [category, setCategory] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [mediaError, setMediaError] = useState(false);
  const [ready, setReady] = useState<boolean | null>(null);
  const [result, setResult] = useState<FeedbackResult>();
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);

  useEffect(() => {
    let active = true;
    window.electron.meloFeedbackAvailable().then(
      (value) => {
        if (active) setReady(value);
      },
      () => {
        if (active) setReady(false);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending || !signedIn || !ready || !title.trim() || !description.trim())
      return;
    setSending(true);
    setResult(undefined);
    try {
      const attachments = await Promise.all(
        files.map(async (file) => ({
          type: file.type,
          bytes: await file.arrayBuffer(),
        }))
      );
      setResult(
        await window.electron.sendMeloFeedback({
          category,
          title,
          description,
          attachments,
        })
      );
    } catch {
      setResult("failed");
    } finally {
      setSending(false);
    }
  }

  return (
    <dialog
      className="melo-feedback"
      ref={dialog}
      aria-labelledby="feedback-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!sending) close();
      }}
    >
      <header>
        <div>
          <h2 id="feedback-title">{t("feedback")}</h2>
          <p>{t("feedback_destination")}</p>
        </div>
        <button
          className="melo-feedback__close"
          type="button"
          aria-label={t("feedback_close")}
          disabled={sending}
          onClick={close}
        >
          <XIcon />
        </button>
      </header>
      {result === "sent" ? (
        <p role="status">{t("feedback_sent")}</p>
      ) : (
        <form onSubmit={submit}>
          <fieldset disabled={sending}>
            <legend>{t("feedback_category")}</legend>
            <div className="melo-feedback__categories">
              {feedbackCategories.map((option) => {
                const Icon = categoryIcons[option];
                return (
                  <label key={option}>
                    <input
                      type="radio"
                      name="category"
                      value={option}
                      required
                      checked={category === option}
                      onChange={() => setCategory(option)}
                    />
                    <Icon aria-hidden />
                    {t(`feedback_${option}`)}
                  </label>
                );
              })}
            </div>
          </fieldset>
          {category && (
            <>
              <label>
                {t("feedback_title")}{" "}
                <small>
                  {title.length}/{feedbackLimits.title}
                </small>
                <input
                  required
                  maxLength={feedbackLimits.title}
                  value={title}
                  disabled={sending}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </label>
              <label>
                {t("feedback_description")}{" "}
                <small>
                  {description.length}/{feedbackLimits.description}
                </small>
                <textarea
                  required
                  rows={4}
                  maxLength={feedbackLimits.description}
                  value={description}
                  disabled={sending}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </label>
              <label>
                {t("feedback_media")}
                <input
                  type="file"
                  multiple
                  accept={feedbackMedia.join(",")}
                  disabled={sending}
                  onChange={(event) => {
                    const selection = Array.from(
                      event.currentTarget.files ?? []
                    );
                    const invalid =
                      selection.length > feedbackLimits.attachments ||
                      selection.some(
                        (file) =>
                          !feedbackMedia.includes(file.type) || file.size === 0
                      ) ||
                      selection.reduce((size, file) => size + file.size, 0) >
                        feedbackLimits.bytes;
                    setMediaError(invalid);
                    setFiles(invalid ? [] : selection);
                    if (invalid) event.currentTarget.value = "";
                  }}
                />
              </label>
              {mediaError && <p role="alert">{t("feedback_invalid")}</p>}
            </>
          )}
          {!signedIn && <p role="status">{t("feedback_sign_in")}</p>}
          {ready === false && <p role="status">{t("feedback_offline")}</p>}
          {result && <p role="alert">{t(`feedback_${result}`)}</p>}
          <footer>
            <button
              type="submit"
              disabled={
                sending ||
                !category ||
                !signedIn ||
                !ready ||
                mediaError ||
                !title.trim() ||
                !description.trim()
              }
            >
              {t(sending ? "feedback_sending" : "feedback_send")}
            </button>
          </footer>
        </form>
      )}
    </dialog>
  );
}
