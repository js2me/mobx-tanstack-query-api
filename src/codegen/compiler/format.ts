import { Biome, Distribution } from '@biomejs/js-api';
import * as toolkit from 'es-toolkit/compat';
import { ts } from 'ts-morph';
import type { CodegenDataUtils, CompilerConfig } from '../types/index.js';

export function createUtils(config: CompilerConfig): CodegenDataUtils {
  const names = new Map<string, string>();
  const reserved = new Set<string>();
  function formatModelName(name: string) {
    const cached = names.get(name);
    if (cached) return cached;
    const literal =
      config.disableFormatTypeNames || /^(?!\d)[A-Z0-9_]+$/.test(name);
    const base =
      literal || /^[a-zA-Z_$]/.test(name)
        ? name
        : `${config.fixInvalidTypeNamePrefix ?? 'Type'} ${name}`;
    const full = [config.typePrefix, base, config.typeSuffix]
      .filter(Boolean)
      .join(config.typeNameSeparator ?? '_');
    const formatted = literal
      ? full
      : toolkit.startCase(full).replaceAll(' ', '');
    const candidate =
      config.hooks?.onFormatTypeName?.(formatted, name, 'type-name') ||
      formatted;
    let unique = candidate;
    for (let index = 1; reserved.has(unique); index++)
      unique = candidate + index;
    names.set(name, unique);
    reserved.add(unique);
    return unique;
  }
  return {
    _: toolkit,
    Ts: ts,
    formatModelName,
    formatDescription(text, inline) {
      const escaped = String(text ?? '').replaceAll('*/', '*\\/');
      return inline && escaped.includes('\n')
        ? escaped
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
            .join(' ')
        : escaped.replace(/\n$/, '');
    },
    getInlineParseContent: (data) => data.content,
  };
}

// Endpoint templates intentionally over-import. Organize in memory without
// resolving user modules or loading an entire consumer TypeScript project.
function organize(content: string) {
  if (!content.includes('import ')) return content;
  const name = 'generated.ts';
  const service = ts.createLanguageService({
    getCompilationSettings: () => ({ noLib: true, noResolve: true }),
    getScriptFileNames: () => [name],
    getScriptVersion: () => '1',
    getScriptSnapshot: (file) =>
      file === name ? ts.ScriptSnapshot.fromString(content) : undefined,
    getCurrentDirectory: () => '',
    getDefaultLibFileName: () => '',
    readFile: () => undefined,
    fileExists: (file) => file === name,
  });
  try {
    const [change] = service.organizeImports(
      { type: 'file', fileName: name },
      { newLineCharacter: '\n' },
      {},
    );
    return (
      change?.textChanges.reduceRight(
        (text, { span, newText }) =>
          text.slice(0, span.start) +
          newText +
          text.slice(span.start + span.length),
        content,
      ) ?? content
    );
  } finally {
    service.dispose();
  }
}

async function createFormatter() {
  const biome = await Biome.create({ distribution: Distribution.NODE });
  const { projectKey } = biome.openProject();
  biome.applyConfiguration(projectKey, {
    files: { maxSize: Number.MAX_SAFE_INTEGER },
    formatter: { indentStyle: 'space' },
  });
  return (text: string) =>
    biome.formatContent(projectKey, text, { filePath: 'generated.ts' }).content;
}
let formatter: ReturnType<typeof createFormatter> | undefined;
export async function formatTSContent(content: string) {
  formatter ??= createFormatter();
  return (await formatter)(organize(content));
}
