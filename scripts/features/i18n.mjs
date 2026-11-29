#!/usr/bin/env node

import { lstat, open, readFile, rename, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const templateDir = fileURLToPath(new URL("../..", import.meta.url));
const featureDir = join(templateDir, "examples/i18n");
const configPath = join(featureDir, "config.json");
const relativeConfigPath = "examples/i18n/config.json";
const routeAdapterPath = join(
  templateDir,
  "src/routes/i18n/$.tsx",
);
const relativeRouteAdapterPath =
  "src/routes/i18n/$.tsx";

const requiredSourceFiles = [
  "README.md",
  "config.ts",
  "messages.ts",
  "validation.ts",
  "messages/en.json",
  "messages/fr.json",
  "content/en/documentation.mdx",
  "content/fr/documentation.mdx",
  "components/locale-select.tsx",
  "components/showcase-shell.tsx",
  "pages/overview.tsx",
  "pages/landing.tsx",
  "pages/pricing.tsx",
  "pages/dashboard.tsx",
  "pages/documentation.tsx",
  "showcase-router.tsx",
];

const fail = (message) => {
  throw new Error(message);
};

const readRegularFile = async (relativePath) => {
  const absolutePath = join(featureDir, relativePath);
  let stats;

  try {
    stats = await lstat(absolutePath);
  } catch (error) {
    if (error?.code === "ENOENT") {
      fail(
        `Internationalization source is missing: examples/i18n/${relativePath}`,
      );
    }
    throw error;
  }

  if (!stats.isFile() || stats.isSymbolicLink()) {
    fail(
      `Internationalization source must be a regular file: examples/i18n/${relativePath}`,
    );
  }

  const source = await readFile(absolutePath, "utf8");
  if (source.trim().length === 0) {
    fail(`Internationalization source is empty: examples/i18n/${relativePath}`);
  }

  return { source, stats };
};

const parseJson = (source, relativePath) => {
  try {
    return JSON.parse(source);
  } catch {
    fail(
      `Internationalization JSON is malformed: examples/i18n/${relativePath}`,
    );
  }
};

const isPlainObject = (value) =>
  value !== null &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.getPrototypeOf(value) === Object.prototype;

const collectMessageShape = (value, relativePath, prefix = "") => {
  if (typeof value === "string") {
    if (value.trim().length === 0) {
      fail(
        `Internationalization message strings must not be empty: examples/i18n/${relativePath}`,
      );
    }
    return [`${prefix}:string`];
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return [`${prefix}:number:${value}`];
  }

  if (Array.isArray(value)) {
    return [
      `${prefix}:array:${value.length}`,
      ...value.flatMap((child, index) =>
        collectMessageShape(child, relativePath, `${prefix}[${index}]`),
      ),
    ];
  }

  if (isPlainObject(value)) {
    const entries = Object.entries(value);
    if (entries.length === 0) {
      fail(
        `Internationalization message objects must not be empty: examples/i18n/${relativePath}`,
      );
    }

    return entries.flatMap(([key, child]) => {
      if (key.length === 0 || key.includes(".")) {
        fail(
          `Internationalization message keys must be non-empty and cannot contain dots: examples/i18n/${relativePath}`,
        );
      }
      const path = prefix ? `${prefix}.${key}` : key;
      return collectMessageShape(child, relativePath, path);
    });
  }

  fail(
    `Internationalization messages contain an unsupported value: examples/i18n/${relativePath}`,
  );
};

const validateMessages = async () => {
  const catalogs = [];

  for (const locale of ["en", "fr"]) {
    const relativePath = `messages/${locale}.json`;
    const { source } = await readRegularFile(relativePath);
    const messages = parseJson(source, relativePath);
    if (!isPlainObject(messages) || Object.keys(messages).length === 0) {
      fail(
        `Internationalization messages must be a non-empty object: examples/i18n/${relativePath}`,
      );
    }
    catalogs.push({
      locale,
      paths: collectMessageShape(messages, relativePath).sort(),
    });
  }

  if (catalogs[0].paths.join("\n") !== catalogs[1].paths.join("\n")) {
    fail(
      "Internationalization message catalogs must contain the same keys and numeric values for en and fr",
    );
  }
};

const validateConfig = async () => {
  const { source, stats } = await readRegularFile("config.json");
  const config = parseJson(source, "config.json");

  if (!isPlainObject(config)) {
    fail("Internationalization config must be a JSON object");
  }

  const keys = Object.keys(config).sort();
  const expectedKeys = ["defaultLocale", "enabled", "locales"];
  if (keys.join("\n") !== expectedKeys.join("\n")) {
    fail(
      "Internationalization config must contain only enabled, defaultLocale, and locales",
    );
  }

  for (const key of expectedKeys) {
    const occurrences =
      source.match(new RegExp(`"${key}"\\s*:`, "g"))?.length ?? 0;
    if (occurrences !== 1) {
      fail(`Internationalization config key is missing or ambiguous: ${key}`);
    }
  }

  if (typeof config.enabled !== "boolean") {
    fail("Internationalization config enabled must be true or false");
  }
  if (config.defaultLocale !== "en") {
    fail('Internationalization config defaultLocale must be "en"');
  }
  if (
    !Array.isArray(config.locales) ||
    config.locales.length !== 2 ||
    config.locales[0] !== "en" ||
    config.locales[1] !== "fr"
  ) {
    fail('Internationalization config locales must be exactly ["en", "fr"]');
  }

  return { config, source, stats };
};

const validateFeature = async () => {
  const configSnapshot = await validateConfig();
  await Promise.all(requiredSourceFiles.map(readRegularFile));
  let routeAdapterStats;

  try {
    routeAdapterStats = await lstat(routeAdapterPath);
  } catch (error) {
    if (error?.code === "ENOENT") {
      fail(
        `Internationalization source is missing: ${relativeRouteAdapterPath}`,
      );
    }
    throw error;
  }

  if (!routeAdapterStats.isFile() || routeAdapterStats.isSymbolicLink()) {
    fail(
      `Internationalization source must be a regular file: ${relativeRouteAdapterPath}`,
    );
  }

  if ((await readFile(routeAdapterPath, "utf8")).trim().length === 0) {
    fail(`Internationalization source is empty: ${relativeRouteAdapterPath}`);
  }
  await validateMessages();
  return configSnapshot;
};

const enableConfig = (source) => {
  const matches = [...source.matchAll(/("enabled"\s*:\s*)(true|false)/g)];
  if (matches.length !== 1 || matches[0][2] !== "false") {
    fail("Internationalization config enabled state is ambiguous");
  }

  const match = matches[0];
  const valueStart = match.index + match[1].length;
  return `${source.slice(0, valueStart)}true${source.slice(valueStart + match[2].length)}`;
};

const writeAtomically = async (originalSource, nextSource, mode) => {
  const temporaryPath = join(
    dirname(configPath),
    `.config.json.${process.pid}.${randomUUID()}.tmp`,
  );
  let handle;

  try {
    handle = await open(temporaryPath, "wx", mode);
    await handle.writeFile(nextSource, "utf8");
    await handle.sync();
    await handle.close();
    handle = undefined;

    const currentSource = await readFile(configPath, "utf8");
    if (currentSource !== originalSource) {
      fail("Internationalization config changed while enablement was running");
    }

    await rename(temporaryPath, configPath);
  } finally {
    await handle?.close().catch(() => {});
    await unlink(temporaryPath).catch((error) => {
      if (error?.code !== "ENOENT") throw error;
    });
  }
};

const command = process.argv[2];
if (
  !command ||
  process.argv.length !== 3 ||
  !["enable", "status", "require-enabled"].includes(command)
) {
  console.error("Usage: node scripts/features/i18n.mjs enable|status");
  process.exit(1);
}

try {
  const snapshot = await validateFeature();

  if (command === "require-enabled") {
    if (!snapshot.config.enabled) {
      fail("Internationalization showcase is disabled");
    }
    process.exit(0);
  }

  if (command === "status") {
    console.log(
      `Internationalization showcase is ${snapshot.config.enabled ? "enabled" : "disabled"}`,
    );
    console.log(`  config   | ${relativeConfigPath}`);
    process.exit(0);
  }

  if (snapshot.config.enabled) {
    console.log("Internationalization showcase is already enabled");
    console.log(`  config   | ${relativeConfigPath}`);
    process.exit(0);
  }

  const nextSource = enableConfig(snapshot.source);
  parseJson(nextSource, "config.json");
  await writeAtomically(snapshot.source, nextSource, snapshot.stats.mode);

  console.log("Internationalization showcase enabled");
  console.log(`  config   | ${relativeConfigPath}`);
  console.log("  next     | Start Supabase, sync env, then run the app");
} catch (error) {
  console.error(`Internationalization feature error: ${error.message}`);
  process.exit(1);
}
