import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { cloneDeep } from 'es-toolkit';
import type { Plugin, ProgramView } from 'swagger-typescript-api';
import { ts } from 'ts-morph';
import { callFunction } from 'yummies/common';
import type { AnyObject } from 'yummies/types';
import type {
  CodeGenProcess,
  CompilerConfig,
  GenerateApiConfiguration,
  GenerateQueryApiParamsWithInput,
  Hooks,
  ParsedRoute,
  RouteBaseInfo,
} from '../types/index.js';
import { DEFAULT_DATA_CONTRACT_TYPE_SUFFIX } from '../utils/data-contract-type-suffix.js';
import { projectSharedSchemas } from '../utils/project-shared-schemas.js';
import { createUtils, formatTSContent } from './format.js';
import { loadDocument } from './input.js';
import { createModels } from './models.js';
import { normalizePaths } from './paths.js';
import { deferMissingSchemas } from './references.js';
import { buildRoutes } from './routes.js';
import { decodePointer } from './routes-common.js';

const fileSystem: CodeGenProcess['fileSystem'] = {
  createDir(dir) {
    mkdirSync(dir, { recursive: true });
  },
  removeDir(dir) {
    rmSync(dir, { recursive: true, force: true });
  },
  createFile(file) {
    writeFileSync(path.join(file.path, file.fileName), file.content);
  },
};

function routeHooks(
  params: GenerateQueryApiParamsWithInput,
  schema: AnyObject,
  utils: GenerateApiConfiguration['utils'],
): Hooks {
  const hooks = params.otherCodegenParams?.hooks;
  return {
    ...hooks,
    onFormatRouteName(raw, usage) {
      const segment = params.addPathSegmentToRouteName;
      if (segment === true || typeof segment === 'number') {
        const part = raw.route.split('/').filter(Boolean)[
          segment === true ? 0 : segment
        ];
        usage = utils._.camelCase(`${part ?? ''}_${usage}`);
      }
      const name = params.formatEndpointName?.(usage, raw, schema) ?? usage;
      return hooks?.onFormatRouteName?.(raw, name) ?? name;
    },
    onCreateRoute(route) {
      const info: RouteBaseInfo = {
        operationId: route.raw.operationId,
        path: route.request.path!,
        method: route.request.method!,
        contractName: null,
        parsed: route,
      };
      const prefix = callFunction(params.requestPathPrefix, info, schema) || '';
      const suffix = callFunction(params.requestPathSuffix, info, schema) || '';
      route.request.path = prefix + info.path + suffix;
      route.raw.route = prefix + route.raw.route + suffix;
      return hooks?.onCreateRoute?.(route) ?? route;
    },
  };
}

async function compile(
  config: CompilerConfig,
  utils: GenerateApiConfiguration['utils'],
  plugins: readonly Plugin[] = [],
) {
  const document = cloneDeep(config.swaggerSchema);
  projectSharedSchemas(document);
  if (document.swagger === '2.0') {
    document.definitions = document.components.schemas;
    delete document.components;
    delete document.servers;
  } else delete document.definitions;
  normalizePaths(document);
  let program: ProgramView | undefined;
  const { generate } = await import('swagger-typescript-api');
  const result = await generate({
    source: { kind: 'document', value: document },
    client: false,
    enumStyle: config.enumStyle,
    plugins: [
      ...plugins,
      {
        name: 'mobx-tanstack-query-api',
        proposeName({ role, source, suggested }) {
          if (role === 'enum-key' && /\d[a-z]/.test(suggested))
            return utils._.startCase(suggested).replaceAll(' ', '');
          if (role !== 'model') return;
          const key = /^\/(?:components\/[^/]+|definitions)\/([^/]+)$/.exec(
            source.pointer,
          )?.[1];
          return utils.formatModelName(key ? decodePointer(key) : suggested);
        },
        selectEnumStyle: ({ inline }) => (inline ? 'union' : undefined),
        mapSchema({ schema }) {
          const missing = Array.isArray(schema.required)
            ? schema.required.filter(
                (key): key is string =>
                  typeof key === 'string' &&
                  !Object.hasOwn(Object(schema.properties), key),
              )
            : [];
          const tagged =
            typeof schema.discriminator === 'object' &&
            schema.discriminator &&
            'mapping' in schema.discriminator &&
            (schema.oneOf || schema.anyOf);
          if (tagged)
            return {
              discriminator: 'tagged',
              ...(missing.length ? { omitUndeclaredRequired: missing } : {}),
            };
          if (missing.length) return { omitUndeclaredRequired: missing };
        },
        mapScalar({ type, format }) {
          if (type === 'integer' && format === 'int64') return 'number';
          if (type === 'string' && format === 'byte') return 'Blob';
        },
        emitExtra(view) {
          program = view;
          return [];
        },
      },
    ],
  });
  if (!result.ok || !program) {
    const errors = result.diagnostics
      .filter((d) => d.severity === 'error')
      .map((d) =>
        [d.code, d.source?.pointer, d.message].filter(Boolean).join(' '),
      );
    throw new Error(`OpenAPI compilation failed\n${errors.join('\n')}`);
  }
  return program;
}

function groupRoutes(routes: ParsedRoute[]) {
  const groups = new Map<string, ParsedRoute[]>();
  for (const route of routes) {
    const name = route.raw.moduleName;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name)!.push(route);
  }
  return Array.from(groups, ([moduleName, items]) => ({
    moduleName,
    routes: items.sort((a, b) =>
      a.routeName.usage.localeCompare(b.routeName.usage),
    ),
  }));
}

function componentAliases(
  config: CompilerConfig,
  utils: GenerateApiConfiguration['utils'],
  external: ReadonlyMap<string, string>,
) {
  const { swaggerSchema } = config;
  // Custom response fragments and their referenced schema can share one
  // public identifier (e.g. "page" and "Page") in existing SDKs.
  const aliases = new Map<string, string>();
  const { schemas, responses } = swaggerSchema.components;
  for (const [name, ref] of external) {
    const canonical = utils._.upperFirst(name);
    if (
      canonical === name ||
      !responses?.[name] ||
      ref.includes('/components/responses/')
    )
      continue;
    if (
      Object.hasOwn(schemas, canonical) ||
      Object.hasOwn(responses, canonical)
    )
      aliases.set(name, canonical);
  }
  if (config.hooks?.onCreateComponent) {
    for (const [section, entries] of Object.entries<AnyObject>(
      swaggerSchema.components,
    )) {
      for (const [key, rawTypeData] of Object.entries<AnyObject>(entries)) {
        const component = {
          $ref: external.get(key) ?? `#/components/${section}/${key}`,
          typeName: key,
          componentName: section,
          rawTypeData,
        };
        const updated = config.hooks.onCreateComponent(component) ?? component;
        entries[key] = updated.rawTypeData;
        if (updated.typeName !== key) aliases.set(key, updated.typeName);
      }
    }
  }
  if (aliases.size) {
    const format = utils.formatModelName;
    utils.formatModelName = (name) => format(aliases.get(name) ?? name);
  }
  return aliases;
}

function resolveResponseAliases(
  modelTypes: GenerateApiConfiguration['modelTypes'],
  config: CompilerConfig,
  utils: GenerateApiConfiguration['utils'],
  aliases: Map<string, string>,
  external: ReadonlyMap<string, string>,
) {
  const { responses } = config.swaggerSchema.components;
  for (const [alias, canonical] of aliases) {
    const target =
      responses?.[alias]?.content?.['application/json']?.schema?.$ref;
    if (
      target !== `#/components/schemas/${canonical}` ||
      !external.has(canonical)
    )
      continue;
    const model = modelTypes.find(
      (item) => item.name === utils.formatModelName(canonical),
    );
    if (model) {
      // A self-referential response alias has no independent type definition.
      model.typeIdentifier = 'type';
      model.content = model.name;
      model.rawContent = model.name;
      model.description = responses[alias].description;
    }
  }
}

export async function compileApi(params: GenerateQueryApiParamsWithInput) {
  const external = new Map<string, string>();
  const schema = await loadDocument(
    params.input,
    params.fetchSchemaRequestOptions,
    external,
  );
  if (params.mixinInput) {
    const mixin = await loadDocument(
      params.mixinInput,
      params.fetchSchemaRequestOptions,
      external,
    );
    schema.paths = { ...schema.paths, ...mixin.paths };
    for (const [section, entries] of Object.entries<AnyObject>(
      mixin.components,
    )) {
      schema.components[section] = {
        ...schema.components[section],
        ...entries,
      };
    }
  }
  const config: CompilerConfig = {
    typeSuffix:
      params.dataContractTypeSuffix === false
        ? ''
        : (params.dataContractTypeSuffix ?? DEFAULT_DATA_CONTRACT_TYPE_SUFFIX),
    ...params.otherCodegenParams,
    enumStyle: params.enumStyle ?? 'enum',
    swaggerSchema: schema,
  };
  const utils = createUtils(config);
  const codegenProcess: CodeGenProcess = {
    fileSystem,
    getRenderTemplateData: () => ({ utils }),
  };
  const initialized = config.hooks?.onInit?.(config, codegenProcess);
  if (initialized) Object.assign(config, initialized);
  const swaggerSchema = config.swaggerSchema;
  const aliases = componentAliases(config, utils, external);
  const missing = params.removeUnusedTypes
    ? deferMissingSchemas(swaggerSchema)
    : [];
  const program = await compile(config, utils, params.compilerPlugins);
  const models = createModels({
    program,
    schema: swaggerSchema,
    params,
    utils,
  });
  resolveResponseAliases(models.modelTypes, config, utils, aliases, external);
  utils.getInlineParseContent = models.resolveType;
  const routes = buildRoutes({
    ...models,
    external,
    operations: program.operations,
    schema: swaggerSchema,
    params,
    utils,
    hooks: routeHooks(params, swaggerSchema, utils),
  });
  const modelTypes = models.modelTypes;
  if (config.sortTypes !== false)
    modelTypes.sort((a, b) =>
      a.name === b.name ? 0 : a.name > b.name ? 1 : -1,
    );
  const imports = program.files.flatMap((file) => {
    if (file.path !== 'index.ts' || !file.content.includes('import '))
      return [];
    const source = ts.createSourceFile(
      file.path,
      file.content,
      ts.ScriptTarget.Latest,
      true,
    );
    return source.statements
      .filter(ts.isImportDeclaration)
      .map((node) => node.getText());
  });
  if (modelTypes.some((model) => model.content.includes('UtilRequiredKeys<')))
    config.internalTemplateOptions = {
      ...config.internalTemplateOptions,
      addUtilRequiredKeysType: true,
    };
  const configuration: GenerateApiConfiguration = {
    config,
    modelTypes,
    utils,
    imports,
    routes: { combined: groupRoutes(routes) },
  };
  return {
    external: new Set(external.keys()),
    missing: missing.map(utils.formatModelName),
    configuration:
      config.hooks?.onPrepareConfig?.(configuration) ?? configuration,
    formatTSContent,
    codegenProcess,
  };
}
