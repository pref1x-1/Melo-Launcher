import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";

const [executable, report, ...options] = process.argv.slice(2);
const baseline = options.includes("--baseline");
const startupOnly = baseline || options.includes("--startup-only");
const sampleMemory = options.includes("--sample-memory");
if (!executable || !report)
  throw new Error("Usage: node scripts/melo-smoke.mjs EXECUTABLE OUTPUT_JSON");
const profile = await fs.mkdtemp(path.join(os.tmpdir(), "melo-smoke-"));
const runtime = path.resolve(executable);
const start = performance.now();
const args = [
  `--melo-profile=${profile}`,
  `--user-data-dir=${profile}`,
  "--remote-debugging-pipe",
];
if (path.basename(runtime).toLowerCase() === "electron.exe")
  args.unshift(process.cwd());
const child = spawn(runtime, args, {
  stdio: ["ignore", "pipe", "pipe", "pipe", "pipe"],
  windowsHide: true,
});
let stderr = "";
const memorySamples = [];
let sampling = true;
const memoryPolling =
  sampleMemory && process.platform === "win32"
    ? sampleProcessTree()
    : undefined;
let launchError;
child.on("error", (error) => {
  launchError = error;
});
child.stdout.resume();
child.stderr.on("data", (chunk) => {
  stderr = (stderr + chunk).slice(-6000);
});

async function sampleProcessTree() {
  const root = child.pid;
  const readMetrics = promisify(execFile);
  const script =
    "$ErrorActionPreference='Stop'; " +
    "$metrics=Get-CimInstance Win32_PerfFormattedData_PerfProc_Process; " +
    "$ids=[System.Collections.Generic.HashSet[int]]::new(); [void]$ids.Add(" +
    root +
    "); " +
    "do {$count=$ids.Count; foreach($entry in $metrics){if($ids.Contains($entry.CreatingProcessID)){[void]$ids.Add($entry.IDProcess)}}} while($count -ne $ids.Count); " +
    "$selected=$metrics.Where({$ids.Contains($_.IDProcess)}); " +
    "[pscustomobject]@{processes=$selected.Count; privateWorkingSet=($selected | Measure-Object WorkingSetPrivate -Sum).Sum; workingSet=($selected | Measure-Object WorkingSet -Sum).Sum; privateBytes=($selected | Measure-Object PrivateBytes -Sum).Sum} | ConvertTo-Json -Compress";
  while (sampling && child.exitCode === null) {
    try {
      const { stdout } = await readMetrics(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-Command", script],
        { windowsHide: true, timeout: 8000 }
      );
      const sample = JSON.parse(stdout);
      if (sample.processes)
        memorySamples.push({
          ms: Math.round(performance.now() - start),
          ...sample,
        });
    } catch {
      return;
    }
    if (sampling) await delay(200);
  }
}

async function until(check, deadline = performance.now() + 35_000) {
  while (performance.now() < deadline) {
    if (launchError) throw launchError;
    if (child.exitCode !== null)
      throw new Error(`Application exited with code ${child.exitCode}`);
    const result = await check();
    if (result) return result;
    await delay(30);
  }
  throw new Error("Timed out waiting for the launcher");
}

try {
  let sequence = 0;
  const pending = new Map();
  const send = child.stdio[3];
  const receive = child.stdio[4];
  send.on("error", (error) => {
    launchError = error;
  });
  receive.setEncoding("utf8");
  let incomplete = "";
  receive.on("data", (chunk) => {
    const messages = (incomplete + chunk).split("\0");
    incomplete = messages.pop() ?? "";
    for (const data of messages) {
      if (!data) continue;
      const message = JSON.parse(data);
      const request = pending.get(message.id);
      if (!request) continue;
      pending.delete(message.id);
      clearTimeout(request.timer);
      if (message.error) request.reject(new Error(message.error.message));
      else request.resolve(message.result);
    }
  });
  let sessionId;
  const cdp = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++sequence;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error("CDP timeout in " + method));
      }, 15_000);
      pending.set(id, { resolve, reject, timer });
      send.write(JSON.stringify({ id, method, params, sessionId }) + "\0");
    });
  const target = await until(async () => {
    const { targetInfos } = await cdp("Target.getTargets");
    return targetInfos.find(({ url }) => /\/renderer\/index\.html/i.test(url));
  });
  ({ sessionId } = await cdp("Target.attachToTarget", {
    targetId: target.targetId,
    flatten: true,
  }));
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await cdp("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (exceptionDetails)
      throw new Error(result.description ?? exceptionDetails.text);
    return result.value;
  };
  const condition = baseline
    ? 'document.visibilityState === "visible" && !!document.querySelector(".home__content") && (await window.electron.getLibrary(true)).length >= 0'
    : 'document.visibilityState === "visible" && !!document.querySelector(".melo-home__heading h1") && !!document.querySelector(".melo-home__summary") && !!document.querySelector(\'a[href="#/library"]\')';
  await until(() => evaluate("(async () => " + condition + ")()"));
  const elapsed = performance.now() - start;
  if (startupOnly) {
    await delay(sampleMemory ? 3200 : 0);
    sampling = false;
    await memoryPolling;
    await fs.writeFile(
      report,
      JSON.stringify(
        {
          startupToVisibleLocalHomeMs: Math.round(elapsed),
          samples: 1,
          executable: path.basename(runtime),
          baseline,
          memorySamples,
        },
        null,
        2
      ) + "\n"
    );
    console.log(
      "Startup to visible local home: " + Math.round(elapsed) + " ms"
    );
  } else {
    assert.equal(await evaluate("document.title"), "Melo Launcher");
    assert.equal(await evaluate("typeof window.require"), "undefined");
    assert.equal(await evaluate("window.electron.rendererSandboxed"), true);
    const secretReadRejected = await evaluate(
      'window.electron.leveldb.get("auth", null, "json").then(()=>false,()=>true)'
    );
    assert.equal(secretReadRejected, true);
    const security = await evaluate("window.electron.getMeloSecurityStatus()");
    assert.equal(security.rendererIsolated, true);

    const capture = async (name) => {
      const { data } = await cdp("Page.captureScreenshot", { format: "png" });
      await fs.writeFile(
        path.join(path.dirname(report), name + ".png"),
        Buffer.from(data, "base64")
      );
    };
    await capture("melo-dark");
    await evaluate(
      `document.querySelector('.melo-home__text-link[href="#/library"]').click(); true`
    );
    await until(() => evaluate("location.hash.startsWith('#/library')"));
    await evaluate(`location.hash = "#/settings?tab=melo_appearance"; true`);
    await until(() => evaluate("!!document.querySelector('#melo-theme')"));
    await evaluate(`(() => {
    const select = document.querySelector("#melo-theme");
    select.value = "light";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  })()`);
    await until(() =>
      evaluate(`document.documentElement.dataset.meloTheme === "light"`)
    );
    await capture("melo-light");
    await evaluate(`location.hash = "#/settings?tab=melo_security"; true`);
    await until(() =>
      evaluate("!!document.querySelector('#melo-security-title')")
    );
    await evaluate(
      `document.querySelector("#melo-security-title").parentElement.querySelector("button").click(); true`
    );
    await until(() =>
      evaluate(`!!document.querySelector("#melo-security-title + button + dl") ||
    document.querySelector("#melo-security-title").parentElement.textContent.includes("Renderer isolation")`)
    );
    await evaluate(
      `window.electron.updateUserPreferences({language:"he"}); true`
    );
    await until(() =>
      evaluate(
        `document.documentElement.lang === "he" && document.documentElement.dir === "rtl"`
      )
    );
    await capture("melo-hebrew");
    await fs.writeFile(
      report,
      JSON.stringify(
        {
          startupToVisibleLocalHomeMs: Math.round(elapsed),
          samples: 1,
          security,
          checks: [
            "window",
            "sandbox",
            "library navigation",
            "theme selection",
            "diagnostics",
            "Hebrew direction",
          ],
        },
        null,
        2
      ) + "\n"
    );
    console.log(
      `Smoke checks passed. First visible local home took ${Math.round(elapsed)} ms.`
    );
  }
} catch (error) {
  console.error(error);
  console.error(stderr);
  process.exitCode = 1;
} finally {
  sampling = false;
  await memoryPolling;
  if (child.exitCode === null) {
    const stopped = new Promise((resolve) => child.once("exit", resolve));
    if (process.platform === "win32") {
      const cleanup = spawn(
        "taskkill.exe",
        ["/PID", String(child.pid), "/T", "/F"],
        { stdio: "ignore", windowsHide: true }
      );
      await new Promise((resolve) => cleanup.once("exit", resolve));
    } else {
      child.kill();
    }
    await stopped;
  }
}
