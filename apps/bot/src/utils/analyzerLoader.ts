// utils/analyzerLoader.ts
import { dirnameFromMeta } from '@lunareclipse/utilities';
import path from 'node:path';
import { AddonLoadingError } from '../errors/AddonLoadingError.js';
import { loadAddons } from '../handlers/addonHandler.js';
import type { MessageAnalyzer } from '../types/MessageAnalyzer.js';

const __dirname = dirnameFromMeta(import.meta.url);

function isMessageAnalyzer(value: unknown): value is MessageAnalyzer {
  return (
    typeof value === 'object' &&
    value !== null &&
    'name' in value &&
    typeof (value as MessageAnalyzer).name === 'string' &&
    'analyze' in value &&
    typeof (value as MessageAnalyzer).analyze === 'function'
  );
}

export function loadAnalyzers(
  onLoadError?: (error: AddonLoadingError) => void | Promise<void>,
): Promise<MessageAnalyzer[]> {
  return loadAddons<MessageAnalyzer>({
    addonType: 'Analyzer',
    directory: path.join(__dirname, '..', 'addons', 'analyzers'),
    isValid: isMessageAnalyzer,
    onLoadError,
  });
}
