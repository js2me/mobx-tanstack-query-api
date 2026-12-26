import type { GenerateApiConfiguration } from 'swagger-typescript-api';

type EnumStyle = GenerateApiConfiguration['config']['enumStyle'];

// The subset supplied by this adapter. Apps can pass the standalone generate
// function directly without replacing the v13 generator used for routes.
interface ContractsPlugin {
  name: string;
  proposeName(symbol: {
    role: string;
    suggested: string;
    source: { pointer: string };
  }): string | undefined;
  selectEnumStyle(view: { inline: boolean }): EnumStyle | undefined;
  mapScalar(view: {
    type: string;
    format?: string;
  }): 'number' | 'Blob' | undefined;
}

export type DataContractsCompiler = (options: {
  source: { kind: 'document'; value: unknown };
  client: false;
  enumStyle: EnumStyle;
  plugins: readonly ContractsPlugin[];
}) => Promise<
  | {
      readonly ok: true;
      readonly files: readonly { path: string; content: string }[];
    }
  | {
      readonly ok: false;
      readonly diagnostics: readonly {
        code: string;
        message: string;
        severity?: 'warning' | 'error';
        source?: { pointer: string };
      }[];
    }
>;
