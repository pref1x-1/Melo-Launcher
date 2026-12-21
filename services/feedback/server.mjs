import { createServer } from "node:http";
import {
  feedbackCategories,
  feedbackLimits,
} from "../../src/shared/melo-feedback.ts";

const discord = new URL(process.env.DISCORD_WEBHOOK_URL ?? "");
if (
  discord.origin !== "https://discord.com" ||
  discord.username ||
  discord.password ||
  !/^\/api\/(?:v10\/)?webhooks\/\d+\/[\w-]+$/.test(discord.pathname) ||
  discord.search ||
  discord.hash
) {
  throw new Error(
    "Configure a Discord incoming webhook using the host secret manager"
  );
}
discord.searchParams.set("wait", "true");
const hydra = new URL(
  "/profile/me",
  process.env.HYDRA_API_ORIGIN ?? "https://hydra-api-us-east-1.losbroxas.org"
);
if (hydra.protocol !== "https:" || hydra.username || hydra.password)
  throw new Error("Invalid Hydra API origin");

const maxBody = feedbackLimits.bytes + 64 * 1024;
const accounts = new Map();
const imageSignatures = {
  "image/png": (bytes) =>
    bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) &&
    "png",
  "image/jpeg": (bytes) =>
    bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex")) && "jpg",
  "image/webp": (bytes) =>
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP" &&
    "webp",
  "video/mp4": (bytes) => bytes.toString("ascii", 4, 8) === "ftyp" && "mp4",
  "video/webm": (bytes) =>
    bytes.subarray(0, 4).equals(Buffer.from("1a45dfa3", "hex")) && "webm",
};
const reply = (response, status) => {
  response.writeHead(status, { "Cache-Control": "no-store" });
  response.end();
};

async function readForm(request, length, contentType) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > length) return null;
    chunks.push(chunk);
  }
  if (size !== length) return null;
  try {
    return await new Response(Buffer.concat(chunks), {
      headers: { "Content-Type": contentType },
    }).formData();
  } catch {
    return null;
  }
}

let active = 0;
async function submit(request, response) {
  const authorization = request.headers.authorization ?? "";
  if (!/^Bearer [\x21-\x7e]{1,4096}$/.test(authorization))
    return reply(response, 401);
  const length = Number(request.headers["content-length"]);
  if (!Number.isSafeInteger(length) || length < 1 || length > maxBody)
    return reply(response, 413);
  const contentType = request.headers["content-type"] ?? "";
  if (!contentType.startsWith("multipart/form-data;"))
    return reply(response, 400);

  const identity = await fetch(hydra, {
    headers: { authorization },
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (identity.status === 401 || identity.status === 403)
    return reply(response, 401);
  if (!identity.ok) return reply(response, 502);
  const { id } = await identity.json();
  if (typeof id !== "string" || !id || id.length > 128)
    return reply(response, 401);
  const now = Date.now();
  for (const [account, expires] of accounts) {
    if (expires < now) accounts.delete(account);
  }
  if (accounts.has(id) || accounts.size >= 5000) return reply(response, 429);
  accounts.set(id, now + 60_000);

  const form = await readForm(request, length, contentType);
  const category = form?.get("category");
  const title = form?.get("title");
  const description = form?.get("description");
  const files = form?.getAll("media") ?? [];
  if (
    !feedbackCategories.includes(category) ||
    typeof title !== "string" ||
    !title.trim() ||
    title.length > feedbackLimits.title ||
    typeof description !== "string" ||
    !description.trim() ||
    description.length > feedbackLimits.description ||
    files.length > feedbackLimits.attachments ||
    files.some((file) => !(file instanceof File) || !file.size) ||
    files.reduce((size, file) => size + file.size, 0) > feedbackLimits.bytes
  )
    return reply(response, 400);

  const outgoing = new FormData();
  outgoing.set(
    "payload_json",
    JSON.stringify({
      allowed_mentions: { parse: [] },
      embeds: [
        {
          title: title.trim(),
          description: description.trim(),
          fields: [{ name: "Category", value: category }],
        },
      ],
    })
  );
  for (const [index, file] of files.entries()) {
    const inspect =
      Object.hasOwn(imageSignatures, file.type) && imageSignatures[file.type];
    const extension =
      inspect && inspect(Buffer.from(await file.slice(0, 16).arrayBuffer()));
    if (!extension) return reply(response, 400);
    outgoing.append(
      `files[${index}]`,
      file,
      `attachment-${index + 1}.${extension}`
    );
  }
  const delivery = await fetch(discord, {
    method: "POST",
    body: outgoing,
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  await delivery.body?.cancel();
  reply(response, delivery.ok ? 202 : delivery.status === 429 ? 429 : 502);
}

createServer(
  { requestTimeout: 15000, headersTimeout: 5000 },
  (request, response) => {
    if (request.method === "GET" && request.url === "/healthz")
      return reply(response, 204);
    if (request.method !== "POST" || request.url !== "/feedback")
      return reply(response, 404);
    if (active >= 8) return reply(response, 429);
    active++;
    void submit(request, response)
      .catch(() => {
        if (!response.headersSent) reply(response, 502);
      })
      .finally(() => {
        active--;
      });
  }
).listen(Number(process.env.PORT ?? 8080), process.env.HOST ?? "127.0.0.1");
