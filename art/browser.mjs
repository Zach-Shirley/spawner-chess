// A muted, lowest-priority browser for rendering.
import os from "node:os";
import { chromium } from "playwright";

export async function openStudio(viewport) {
  os.setPriority(19);
  const args = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
  let browser;
  try {
    // The shared helper on Zach's PC keeps Chrome's own processes quiet too.
    const { quiet, QUIET_ARGS } = await import("../../quiet-chrome.mjs");
    browser = await quiet(await chromium.launch({ args: [...args, ...QUIET_ARGS] }));
  } catch {
    browser = await chromium.launch({ args: [...args, "--mute-audio"] });
  }
  const page = await browser.newPage({ viewport });
  page.setDefaultTimeout(300000);
  return { browser, page, close: () => browser.close() };
}
