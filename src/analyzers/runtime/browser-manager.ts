/**
 * Manages a singleton Chromium browser instance with light/dark mode contexts.
 * Lazy-launched — no browser overhead if no HTML files or URLs to scan.
 */

import type { Browser, BrowserContext, Page } from '@playwright/test';

let pw: any = null;

async function loadPlaywright(): Promise<any> {
  if (pw) return pw;
  try {
    pw = await import('playwright');
    return pw;
  } catch {
    return null;
  }
}

interface DualContext {
  light: BrowserContext;
  dark: BrowserContext;
}

let browser: Browser | null = null;
let contexts: DualContext | null = null;

export async function isPlaywrightAvailable(): Promise<boolean> {
  return (await loadPlaywright()) !== null;
}

export async function launchBrowser(): Promise<DualContext | null> {
  if (contexts) return contexts;

  const playwright = await loadPlaywright();
  if (!playwright) return null;

  browser = await playwright.chromium.launch({ headless: true });
  if (!browser) return null;

  const light = await browser!.newContext({
    colorScheme: 'light',
    viewport: { width: 1280, height: 720 },
  });

  const dark = await browser!.newContext({
    colorScheme: 'dark',
    viewport: { width: 1280, height: 720 },
  });

  contexts = { light, dark };
  return contexts;
}

export async function closeBrowser(): Promise<void> {
  if (contexts) {
    await contexts.light.close().catch(() => {});
    await contexts.dark.close().catch(() => {});
    contexts = null;
  }
  if (browser) {
    await browser.close().catch(() => {});
    browser = null;
  }
}

export async function createPage(context: BrowserContext): Promise<Page> {
  return context.newPage();
}
