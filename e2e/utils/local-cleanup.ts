import type { TestInfo } from "@playwright/test";

/** Register fixture cleanup in Playwright's teardown lifecycle, including on timeout. */
export function localCleanup(test: typeof import("@playwright/test").test) {
  const cleanups = new WeakMap<TestInfo, () => Promise<void>>();

  test.afterEach(async ({}, testInfo) => {
    const cleanup = cleanups.get(testInfo);
    try {
      await cleanup?.();
    } finally {
      cleanups.delete(testInfo);
    }
  });

  return (cleanup: () => Promise<void>) => {
    const testInfo = test.info();
    if (cleanups.has(testInfo)) {
      throw new Error(
        "Local fixture cleanup is already registered for this test.",
      );
    }
    cleanups.set(testInfo, cleanup);
  };
}
