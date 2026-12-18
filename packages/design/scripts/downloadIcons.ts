
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { stdin, stdout } from 'node:process';
import { createInterface } from 'node:readline/promises';

const OUT_DIR = resolve(process.cwd(), 'src/svgs');
const BASE_URL =
  'https://raw.githubusercontent.com/lucide-icons/lucide/main/icons';

const ICON_NAME_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

type DownloadResult = {
  iconName: string;
  status: 'success' | 'skipped' | 'failed';
  error?: unknown;
};

async function fileExists(filePath: string): Promise<boolean> {
  try {
    const fileStat = await stat(filePath);
    return fileStat.isFile();
  } catch {
    return false;
  }
}

async function confirmOverwrite(
  iconNames: string[],
): Promise<Set<string>> {
  if (iconNames.length === 0) {
    return new Set();
  }

  const readline = createInterface({
    input: stdin,
    output: stdout,
  });

  try {
    const answer = await readline.question(
      `The following icons already exist:\n` +
        `${iconNames.map((name) => `  - ${name}`).join('\n')}\n\n` +
        'Replace all existing icons? (y/N): ',
    );

    return ['y', 'yes'].includes(answer.trim().toLowerCase())
      ? new Set(iconNames)
      : new Set();
  } finally {
    readline.close();
  }
}

async function downloadIcon(iconName: string): Promise<void> {
  const url = `${BASE_URL}/${iconName}.svg`;

  console.log(`Downloading: ${iconName}`);

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(
      `HTTP ${response.status}: ${response.statusText}`,
    );
  }

  const svg = await response.text();

  if (!svg.trimStart().startsWith('<svg')) {
    throw new Error(`Invalid SVG resource for "${iconName}".`);
  }

  const outputPath = resolve(OUT_DIR, `${iconName}.svg`);

  await writeFile(outputPath, svg, 'utf-8');

  console.log(`Successfully saved: ${iconName}`);
}

async function downloadIcons(iconNames: string[]): Promise<void> {
  const uniqueNames = [...new Set(iconNames)];

  const invalidNames = uniqueNames.filter(
    (name) => !ICON_NAME_REGEX.test(name),
  );

  if (invalidNames.length > 0) {
    console.error(
      `Invalid icon names: ${invalidNames.join(', ')}`,
    );
    process.exitCode = 1;
    return;
  }

  await mkdir(OUT_DIR, { recursive: true });

  const existingIcons: string[] = [];

  for (const iconName of uniqueNames) {
    const outputPath = resolve(OUT_DIR, `${iconName}.svg`);

    if (await fileExists(outputPath)) {
      existingIcons.push(iconName);
    }
  }

  const overwriteIcons = await confirmOverwrite(existingIcons);

  const results: DownloadResult[] = [];

  for (const iconName of uniqueNames) {
    if (
      existingIcons.includes(iconName) &&
      !overwriteIcons.has(iconName)
    ) {
      console.log(`Skipped: ${iconName}`);

      results.push({
        iconName,
        status: 'skipped',
      });

      continue;
    }

    try {
      await downloadIcon(iconName);

      results.push({
        iconName,
        status: 'success',
      });
    } catch (error) {
      console.error(`Failed: ${iconName}`, error);

      results.push({
        iconName,
        status: 'failed',
        error,
      });
    }
  }

  const successful = results.filter(
    (result) => result.status === 'success',
  ).length;

  const skipped = results.filter(
    (result) => result.status === 'skipped',
  ).length;

  const failed = results.filter(
    (result) => result.status === 'failed',
  ).length;

  console.log('\nDownload summary:');
  console.log(`  Successful: ${successful}`);
  console.log(`  Skipped:    ${skipped}`);
  console.log(`  Failed:     ${failed}`);

  if (failed > 0) {
    process.exitCode = 1;
  }
}

const iconNames = process.argv.slice(2);

if (iconNames.length === 0) {
  console.error(
    'Usage: pnpm download:icons <iconName...>',
  );
  process.exitCode = 1;
} else {
  downloadIcons(iconNames).catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
}
