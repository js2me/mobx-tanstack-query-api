import type { EnumStyle } from 'swagger-typescript-api';
import type { AnyObject } from 'yummies/types';
import type { CodegenDataUtils } from './codegen-data-utils.js';

/** Operation metadata exposed to config callbacks and endpoint templates. */
export interface RawRouteInfo extends AnyObject {
  operationId: string;
  method: string;
  route: string;
  moduleName: string;
  parameters?: AnyObject[];
  tags?: string[];
  summary?: string;
  description?: string;
  produces?: string[];
  consumes?: string[];
  responses?: AnyObject;
  requestBody?: AnyObject;
  responsesTypes: Array<{
    contentTypes: string[];
    contentKind: string;
    type: string;
    description: string;
    status: string | number;
    isSuccess: boolean;
  }>;
}

export interface ParsedRoute {
  id: string;
  namespace: string;
  raw: RawRouteInfo;
  routeName: { usage: string; original: string; duplicate: boolean };
  request: {
    contentTypes?: string[];
    formData?: boolean;
    headers?: { name: string | null; optional?: boolean; type: string };
    isQueryBody?: boolean;
    method?: string;
    parameters?: AnyObject[];
    path?: string;
    pathParams?: AnyObject;
    payload?: { name: string | null; optional?: boolean; type: string };
    query?: AnyObject;
    requestParams?: AnyObject | null;
    requestParamsOptional?: boolean;
    security?: boolean;
  };
  response: {
    contentTypes?: string[];
    errorType?: string;
    fullTypes?: string;
    type?: string;
  };
  requestBodyInfo?: AnyObject;
  responseBodyInfo?: AnyObject;
  queryObjectSchema?: AnyObject;
  pathObjectSchema?: AnyObject;
  headersObjectSchema?: AnyObject;
  requestBodySchema?: AnyObject;
  responseBodySchema?: AnyObject;
  routeParams?: AnyObject;
}

export interface ModelType {
  typeIdentifier: string;
  name: string;
  rawContent: string | AnyObject[];
  $content?: string | AnyObject[];
  description: string;
  content: string;
}

export interface CodeGenProcess {
  fileSystem: {
    createDir(path: string): void;
    removeDir(path: string): void;
    createFile(file: {
      path: string;
      fileName: string;
      content: string;
      withPrefix: boolean;
    }): void;
  };
  getRenderTemplateData(): { utils: CodegenDataUtils };
}

export interface SchemaComponent {
  $ref: string;
  typeName: string;
  componentName: string;
  rawTypeData: AnyObject;
}
export interface Hooks {
  onCreateComponent?(component: SchemaComponent): SchemaComponent | void;
  onInit?(
    config: CompilerConfig,
    process: CodeGenProcess,
  ): CompilerConfig | void;
  onFormatTypeName?(
    formatted: string,
    original: string,
    kind: string,
  ): string | void;
  onFormatRouteName?(route: RawRouteInfo, usage: string): string | void;
  onCreateRoute?(route: ParsedRoute): ParsedRoute | void | null | false;
  onCreateRequestParams?(schema: AnyObject): AnyObject | void;
  onPreBuildRoutePath?(path: string): string | void;
  onCreateRouteName?(
    name: ParsedRoute['routeName'],
    raw: RawRouteInfo,
  ): ParsedRoute['routeName'] | void;
  onPrepareConfig?(
    config: GenerateApiConfiguration,
  ): GenerateApiConfiguration | void;
}

type PrimitiveConstructs = Partial<
  Record<
    'object' | 'string' | 'number' | 'integer' | 'array' | 'file' | 'boolean',
    | string
    | ((schema: AnyObject) => string)
    | Record<string, string | ((schema: AnyObject) => string)>
  >
>;

export interface CompilerConfig {
  swaggerSchema: AnyObject;
  enumStyle: EnumStyle;
  typeSuffix: string;
  typePrefix?: string;
  typeNameSeparator?: string;
  disableFormatTypeNames?: boolean;
  fixInvalidTypeNamePrefix?: string;
  hooks?: Hooks;
  sortTypes?: boolean;
  silent?: boolean;
  extractRequestBody?: boolean;
  extractRequestParams?: boolean;
  extractResponseBody?: boolean;
  extractResponseError?: boolean;
  extractResponses?: boolean;
  addReadonly?: boolean;
  moduleNameFirstTag?: boolean;
  moduleNameIndex?: number;
  extractingOptions?: AnyObject;
  defaultResponseType?: string;
  defaultResponseAsSuccess?: boolean;
  successResponseStatusRange?: [number, number];
  primitiveTypeConstructs?:
    | PrimitiveConstructs
    | ((defaults: PrimitiveConstructs) => PrimitiveConstructs);
  internalTemplateOptions?: { addUtilRequiredKeysType?: boolean };
}

export interface GenerateApiConfiguration {
  config: CompilerConfig;
  modelTypes: ModelType[];
  imports?: string[];
  routes: { combined: Array<{ moduleName: string; routes: ParsedRoute[] }> };
  utils: CodegenDataUtils;
}
