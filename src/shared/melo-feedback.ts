export const feedbackCategories = ["bug", "feature", "other"] as const;
export const feedbackLimits = {
  title: 100,
  description: 1800,
  attachments: 3,
  bytes: 8 * 1024 * 1024,
};
export const feedbackMedia = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "video/mp4",
  "video/webm",
];
export interface FeedbackReport {
  category: string;
  title: string;
  description: string;
  attachments: { type: string; bytes: ArrayBuffer }[];
}
export type FeedbackResult =
  | "sent"
  | "offline"
  | "sign_in"
  | "invalid"
  | "limited"
  | "failed";
