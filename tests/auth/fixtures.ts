import { test as base, type TestInfo } from '@playwright/test';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const authCaptureOptions = {
  trace: 'off', video: 'off', screenshot: 'off',
} as const;

const templateDir = fileURLToPath(new URL('../..', import.meta.url));
const helperFiles = ['auth.ts', 'password-setup.ts', 'local-fixtures.ts'].map(
  name => fileURLToPath(new URL(`../../e2e/utils/${name}`, import.meta.url)),
);

function failureLocation(stack: string | undefined, info: TestInfo) {
  for (const frame of stack?.split('\n').slice(1) ?? []) {
    for (const file of [info.file, ...helperFiles]) {
      const start = frame.indexOf(`${file}:`);
      if (start === -1) continue;
      const position = frame.slice(start + file.length).match(/^:(\d+):(\d+)\)?$/);
      if (position) return `${relative(templateDir, file)}:${position[1]}:${position[2]}`;
    }
  }
  return `${relative(templateDir, info.file)}:${info.line}:${info.column}`;
}

export const test = base.extend<{ authCapture: void }>({
  authCapture: [async ({ browser }, provide, info) => {
    // Set up before page/context fixtures, so their teardown failures are included.
    void browser;
    try {
      await provide();
    } finally {
      for (let index = 0; index < info.errors.length; index += 1) {
        const error = info.errors[index];
        const category = error.message?.includes('expect(') ? 'assertion'
          : /^(?:Error: )?(?:page|locator|browserContext)\./.test(error.message ?? '')
            ? 'browser operation' : 'Auth check';
        // Do not retain arbitrary messages, causes, DOM context, values or stacks.
        // A stack would also make native reporters print nearby test input values.
        info.errors[index] = {
          message: `${category} failed at ${failureLocation(error.stack, info)}; credential-bearing details omitted.`,
        };
      }
    }
  }, { auto: true, box: true }],
});
