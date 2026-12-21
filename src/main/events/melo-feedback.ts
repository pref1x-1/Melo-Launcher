import { registerEvent } from "./register-event";
import { HydraApi } from "../services/hydra-api";
import {
  feedbackCategories,
  feedbackLimits,
  feedbackMedia,
  type FeedbackReport,
  type FeedbackResult,
} from "../../shared/melo-feedback";

const configured = import.meta.env.MAIN_VITE_MELO_FEEDBACK_URL as
  | string
  | undefined;

registerEvent("meloFeedbackAvailable", () => {
  try {
    const url = new URL(configured ?? "");
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
});

function validate(report: FeedbackReport) {
  return (
    report &&
    feedbackCategories.some((category) => category === report.category) &&
    typeof report.title === "string" &&
    report.title.trim().length > 0 &&
    report.title.length <= feedbackLimits.title &&
    typeof report.description === "string" &&
    report.description.trim().length > 0 &&
    report.description.length <= feedbackLimits.description &&
    Array.isArray(report.attachments) &&
    report.attachments.length <= feedbackLimits.attachments &&
    report.attachments.every(
      (file) =>
        file &&
        feedbackMedia.includes(file.type) &&
        file.bytes instanceof ArrayBuffer &&
        file.bytes.byteLength > 0
    ) &&
    report.attachments.reduce(
      (size, file) => size + file.bytes.byteLength,
      0
    ) <= feedbackLimits.bytes
  );
}

let pending = false;
registerEvent(
  "sendMeloFeedback",
  async (_event, report: FeedbackReport): Promise<FeedbackResult> => {
    if (!validate(report)) return "invalid";
    if (!HydraApi.isLoggedIn()) return "sign_in";
    if (!configured) return "offline";
    if (pending) return "limited";
    pending = true;
    try {
      const form = new FormData();
      form.set("category", report.category);
      form.set("title", report.title.trim());
      form.set("description", report.description.trim());
      for (const file of report.attachments) {
        form.append("media", new Blob([file.bytes], { type: file.type }));
      }
      const status = await HydraApi.submitMeloFeedback(configured, form);
      if (status === 202) return "sent";
      if (status === 401) return "sign_in";
      if (status === 429) return "limited";
      if (status === 400 || status === 413) return "invalid";
      return "failed";
    } catch {
      return "failed";
    } finally {
      pending = false;
    }
  }
);
