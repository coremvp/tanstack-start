import { describe, expect, test } from "bun:test";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const templateDir = process.cwd();

const listFiles = async (directory: string): Promise<string[]> => {
  const entries = await readdir(directory, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    if ([".git", ".output", ".tanstack", ".source", ".cache", "node_modules", "tmp"].includes(entry.name)) continue;
    if (entry.name.startsWith(".env") && !entry.name.endsWith(".example"))
      continue;
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await listFiles(absolutePath)));
    if (entry.isFile()) files.push(absolutePath);
  }

  return files;
};

describe("internationalization feature ownership boundary", () => {
  test("keeps the optional showcase catalog isolated from dashboard internationalization", async () => {
    const sourceFiles = (await listFiles(path.join(templateDir, "src"))).filter(
      (file) => !file.includes(`${path.sep}src${path.sep}tests${path.sep}`),
    );
    const relativeSourceFiles = sourceFiles.map((file) =>
      path.relative(templateDir, file),
    );

    expect(
      relativeSourceFiles.some((file) =>
        file.startsWith("src/routes/dashboard/") && file.includes("$locale"),
      ),
    ).toBe(false);

    const showcaseImportOwners: string[] = [];

    for (const file of sourceFiles) {
      const source = await readFile(file, "utf8");
      if (/from\s+["'][^"']*examples\/i18n\//.test(source)) {
        showcaseImportOwners.push(path.relative(templateDir, file));
      }
    }

    expect(showcaseImportOwners).toEqual([
      "src/routes/i18n/$.tsx",
    ]);
  });

  test("never exposes the hosted showcase override as a public env value", async () => {
    const files = await listFiles(templateDir);

    for (const file of files) {
      if (file.endsWith("i18n-feature-boundary.test.ts")) continue;
      const source = await readFile(file, "utf8").catch(() => "");
      expect(source).not.toContain("NEXT_PUBLIC_COREMVP_I18N_SHOWCASE");
    }
  });

});
