# mobx-tanstack-query-api

## 0.61.2

### Patch Changes

- [#116](https://github.com/js2me/mobx-tanstack-query-api/pull/116) [`90965d8`](https://github.com/js2me/mobx-tanstack-query-api/commit/90965d8a29b055f3a5b5bae29be5e1a4f454afee) Thanks [@js2me](https://github.com/js2me)! - Keep abort signals out of cached query keys and reusable mutation inputs. Queries and infinite queries can now refetch after cancellation when `requestParams` is provided. Explicit request signals still take precedence.

## 0.61.1

### Patch Changes

- [#114](https://github.com/js2me/mobx-tanstack-query-api/pull/114) [`e8fb363`](https://github.com/js2me/mobx-tanstack-query-api/commit/e8fb363090c4d49b53980be3435b7f8c4896db3a) Thanks [@js2me](https://github.com/js2me)! - Allow queries and mutations to use an explicit HTTP client rather than resolving it when they run. Direct requests retain their client across asynchronous contract validation.

## 0.61.0

### Minor Changes

- [#112](https://github.com/js2me/mobx-tanstack-query-api/pull/112) [`d739651`](https://github.com/js2me/mobx-tanstack-query-api/commit/d739651ff515de013573d00e1cdd10adc6cf0cc7) Thanks [@js2me](https://github.com/js2me)! - Add support for `mobx-tanstack-query` 8 alongside the existing `^7.4.0` range. With the v8 defaults, endpoint queries and infinite queries preserve the `data` reference when a refetch returns equal JSON data. Set `structuralSharing: false` on a query or in `EndpointQueryClient` query defaults to keep the previous behavior.

## 0.60.1

### Patch Changes

- [#110](https://github.com/js2me/mobx-tanstack-query-api/pull/110) [`4d6e664`](https://github.com/js2me/mobx-tanstack-query-api/commit/4d6e6641c574531d093ebe7f0c465cd3ddfb0db2) Thanks [@js2me](https://github.com/js2me)! - Bump yummies to 7.23.2 to fix MobX 6 bundler compatibility.

## 0.60.0

### Minor Changes

- [#108](https://github.com/js2me/mobx-tanstack-query-api/pull/108) [`0e5a5b5`](https://github.com/js2me/mobx-tanstack-query-api/commit/0e5a5b5efce007170d266396ca5d86c57fc2c887) Thanks [@js2me](https://github.com/js2me)! - Add MobX 7 peer support and use Yummies' cross-major MobX annotation compatibility helpers for runtime observable initialization.

## 0.59.0

### Minor Changes

- [`f0b5854`](https://github.com/js2me/mobx-tanstack-query-api/commit/f0b585444fc287234dc64d8e001115111b9cb293) Thanks [@js2me](https://github.com/js2me)! - Update `swagger-typescript-api` to 13.13.0 and add regression coverage for its schema generation fixes.

## 0.58.3

### Patch Changes

- [`2869233`](https://github.com/js2me/mobx-tanstack-query-api/commit/286923336b3244e2f0da95a90c063dd69b4b338c) Thanks [@js2me](https://github.com/js2me)! - stop relying on `crypto.randomUUID()` for `endpointId` so endpoints work in insecure contexts (plain HTTP)

## 0.58.2

### Patch Changes

- [`c2a9e89`](https://github.com/js2me/mobx-tanstack-query-api/commit/c2a9e891d8bf227a15bafbaf75e2cb88da90e9cd) Thanks [@js2me](https://github.com/js2me)! - add support generate typings for `headers` from swagger schema for endpoints

## 0.58.1

### Patch Changes

- [`36354df`](https://github.com/js2me/mobx-tanstack-query-api/commit/36354df8a8131cc315585073f8303249374578fd) Thanks [@js2me](https://github.com/js2me)! - add getters for http client and query client inside endpoint class

- [`36e129c`](https://github.com/js2me/mobx-tanstack-query-api/commit/36e129c33ae297cb9bc68185c010e6aaa4dfe076) Thanks [@js2me](https://github.com/js2me)! - add 'omit' option for httpClient and queryClient

## 0.58.0

### Minor Changes

- [`c85c803`](https://github.com/js2me/mobx-tanstack-query-api/commit/c85c803126d99634a6798b05f3180d8464be2723) Thanks [@js2me](https://github.com/js2me)! - add MockHttpResponse.fromEndpoint static method

### Patch Changes

- [`c85c803`](https://github.com/js2me/mobx-tanstack-query-api/commit/c85c803126d99634a6798b05f3180d8464be2723) Thanks [@js2me](https://github.com/js2me)! - [internal] add perf benchmarks

## 0.57.4

### Patch Changes

- [`147e7c4`](https://github.com/js2me/mobx-tanstack-query-api/commit/147e7c4078c83eb21f9035b573eac122bb03e833) Thanks [@js2me](https://github.com/js2me)! - update deps to latest

- [`147e7c4`](https://github.com/js2me/mobx-tanstack-query-api/commit/147e7c4078c83eb21f9035b573eac122bb03e833) Thanks [@js2me](https://github.com/js2me)! - migrate to new fresh documentation (docusite)

- [`e09d85c`](https://github.com/js2me/mobx-tanstack-query-api/commit/e09d85c7aabfab0774d2d8addb57a874e8f66e6f) Thanks [@js2me](https://github.com/js2me)! - fix intercepting requests from mockEndpointRequest and stubEndpointThrow when endpoint is calling as function

- [`6c985e6`](https://github.com/js2me/mobx-tanstack-query-api/commit/6c985e63154e4c98745e88d181c2e1678d632ad5) Thanks [@js2me](https://github.com/js2me)! - fix type guards for http response (cross realm)

- [`72e7644`](https://github.com/js2me/mobx-tanstack-query-api/commit/72e7644b19c430eb57438fae008f8c8b8fb3cbe1) Thanks [@js2me](https://github.com/js2me)! - migration npm publish to trusted gh actions

## 0.57.3

### Patch Changes

- [`3a059a7`](https://github.com/js2me/mobx-tanstack-query-api/commit/3a059a7213ad28e464d82d3e59a68504c197e022) Thanks [@js2me](https://github.com/js2me)! - chore update sta to latest

## 0.57.2

### Patch Changes

- [`bd62a2e`](https://github.com/js2me/mobx-tanstack-query-api/commit/bd62a2e749a760c2be6f831fe811b0f4504c835c) Thanks [@js2me](https://github.com/js2me)! - Fix cleanOutput wiping files when swagger fetch fails, add debug option

  - `cleanOutput` now runs after swagger fetch succeeds, preventing data loss when input URL is unreachable
  - Add `debug` option to show full error details (stack trace, cause chain) for troubleshooting
  - Error messages are now user-friendly and compact by default (no stack trace in output)

## 0.57.1

### Patch Changes

- [`9845537`](https://github.com/js2me/mobx-tanstack-query-api/commit/9845537f155b7e3a54df8333aba039450e5c2fdd) Thanks [@js2me](https://github.com/js2me)! - Do not wipe `output` when OpenAPI parsing fails; run `cleanOutput` cleanup only after swagger succeeds.

## 0.57.0

### Minor Changes

- [`7bcb665`](https://github.com/js2me/mobx-tanstack-query-api/commit/7bcb6656e4a991712218c68c40f0485946e03be0) Thanks [@js2me](https://github.com/js2me)! - added option `enumStyle` `const-enum`

### Patch Changes

- [`2844ca3`](https://github.com/js2me/mobx-tanstack-query-api/commit/2844ca3677569b22ccae3fe49dceab92c403320a) Thanks [@js2me](https://github.com/js2me)! - Fix duplicate enum keys in Tag/Group when tag names differ only by casing or separators

## 0.56.3

### Patch Changes

- [`52d1000`](https://github.com/js2me/mobx-tanstack-query-api/commit/52d10003b244a1a7943151c95463026f81bb78f6) Thanks [@js2me](https://github.com/js2me)! - Fix data-contracts exclusion for externally-aliased types referenced from shared contracts

  Types with external prefixes (e.g. `Openapi*DC`) that are referenced by other shared contracts were incorrectly excluded from `data-contracts.ts`, causing import errors. The exclusion logic now iteratively checks cross-references and keeps such types in data-contracts. The logic was also extracted into a dedicated `data-contract-exclusion` utility with support for both string and array content types.

- [`3bb5a9e`](https://github.com/js2me/mobx-tanstack-query-api/commit/3bb5a9e792fad1ae28ed89e82378fdf8fc4c6052) Thanks [@js2me](https://github.com/js2me)! - Update mobx-tanstack-query to ^7.1.1

## 0.56.2

### Patch Changes

- [`9855578`](https://github.com/js2me/mobx-tanstack-query-api/commit/9855578151efdfa3f62282a038cf627cde40dea3) Thanks [@js2me](https://github.com/js2me)! - Update swagger-typescript-api to ^13.11.1

## 0.56.1

### Patch Changes

- [`05c0be2`](https://github.com/js2me/mobx-tanstack-query-api/commit/05c0be27040d0899ad65c3793155f48ae1f034e9) Thanks [@js2me](https://github.com/js2me)! - fixed bug with nested yaml schemas

## 0.56.0

### Minor Changes

- [`e63677b`](https://github.com/js2me/mobx-tanstack-query-api/commit/e63677b479023b4687a2db5108ed0e53fa1ec3c3) Thanks [@js2me](https://github.com/js2me)! - Add top-level `enumStyle` codegen option (`enum`, `union`, `const`) forwarded to `swagger-typescript-api` for data contracts, and apply the same styles to `Group` / `Tag` in `meta-info.ts` with matching endpoint references.

### Patch Changes

- [`6b73c4d`](https://github.com/js2me/mobx-tanstack-query-api/commit/6b73c4d0594c0dd23afdeadeee5251444a8a57e1) Thanks [@js2me](https://github.com/js2me)! - Return the promise from `Endpoint.invalidateQuery()` so callers can `await` invalidation like with `queryClient.invalidateQueries()`.

## 0.55.0

### Minor Changes

- [`8454694`](https://github.com/js2me/mobx-tanstack-query-api/commit/84546947cd1712d6b15803f180bdc48f79ea7ad3) Thanks [@js2me](https://github.com/js2me)! - add `Definements` type to enhance internal typings by user

- [`e63677b`](https://github.com/js2me/mobx-tanstack-query-api/commit/e63677b479023b4687a2db5108ed0e53fa1ec3c3) Thanks [@js2me](https://github.com/js2me)! - support `enumStyle` from `swagger-typescript-api` for internal codegen

### Patch Changes

- [`d07ecc3`](https://github.com/js2me/mobx-tanstack-query-api/commit/d07ecc3b201fb401797c7bb4d754dc65714421b4) Thanks [@js2me](https://github.com/js2me)! - update swagger-typescript-api to 13.10.0

- [`7975c17`](https://github.com/js2me/mobx-tanstack-query-api/commit/7975c17159510ab50d0d326a11af90063851c9d9) Thanks [@js2me](https://github.com/js2me)! - better import template codegen

## 0.54.1

### Patch Changes

- [`47e516c`](https://github.com/js2me/mobx-tanstack-query-api/commit/47e516c1a3df91fc852c0cbef9eb00f609f163df) Thanks [@js2me](https://github.com/js2me)! - fixed codegen path prefix suffix (jsdoc comment)

- [`4cba0e7`](https://github.com/js2me/mobx-tanstack-query-api/commit/4cba0e73e2a5c0892742b3840b80ae8b677d5fcd) Thanks [@js2me](https://github.com/js2me)! - update swagger-typescript-api to 13.9.3

- [`a80d875`](https://github.com/js2me/mobx-tanstack-query-api/commit/a80d8754c6155e1886043b7499d706091c28f8a8) Thanks [@js2me](https://github.com/js2me)! - more user friendly catch exception during codegne

## 0.54.0

### Minor Changes

- [#81](https://github.com/js2me/mobx-tanstack-query-api/pull/81) [`c819c75`](https://github.com/js2me/mobx-tanstack-query-api/commit/c819c75588e407751590ae620a80d9bb3231c99e) Thanks [@js2me](https://github.com/js2me)! - Refactor endpoint query runtime: remove internal MobX `reaction` / `lazyObserve` from `EndpointQuery` and `EndpointInfiniteQuery`. State (`params`, `uniqKey`, dynamic options, response) is synced via a compact `_sync` model inside the `options` callback; the public `response` field is updated directly—fewer redundant writes and reaction-loop risk, and more reliable initialization order in derived classes (including function `queryOptions` and structural comparers).

- [#81](https://github.com/js2me/mobx-tanstack-query-api/pull/81) [`c819c75`](https://github.com/js2me/mobx-tanstack-query-api/commit/c819c75588e407751590ae620a80d9bb3231c99e) Thanks [@js2me](https://github.com/js2me)! - Infinite queries: when `mergePageParam` is a string shortcut (`'params' | 'body' | 'query' | 'headers'`), `pageParam` must be an object; otherwise a documented error is thrown (minified `#1` in production). Infinite-query docs now include an errors section with examples; tests expanded.

### Patch Changes

- [`0b769ce`](https://github.com/js2me/mobx-tanstack-query-api/commit/0b769cec58a8e60a19ae7e5afb75306cdb871883) Thanks [@js2me](https://github.com/js2me)! - minify query warnings

## 0.53.0

### Minor Changes

- [`b57b661`](https://github.com/js2me/mobx-tanstack-query-api/commit/b57b6616c19ef8c73cc959c83a1a955823235a90) Thanks [@js2me](https://github.com/js2me)! - added `'skip'` for `queryClient` and `httpClient` codegen

### Patch Changes

- [`63b58e2`](https://github.com/js2me/mobx-tanstack-query-api/commit/63b58e260450c3af47a9847f6a5c6295b1c7de72) Thanks [@js2me](https://github.com/js2me)! - sanitizing input param names for request to fix codegen

- [`63b58e2`](https://github.com/js2me/mobx-tanstack-query-api/commit/63b58e260450c3af47a9847f6a5c6295b1c7de72) Thanks [@js2me](https://github.com/js2me)! - support type: text in openapi

## 0.52.9

### Patch Changes

- [`940f509`](https://github.com/js2me/mobx-tanstack-query-api/commit/940f509061a6f56a6a66c25052774d8b261d3780) Thanks [@js2me](https://github.com/js2me)! - fixed wrong enum keys formatting for groups

- [`940f509`](https://github.com/js2me/mobx-tanstack-query-api/commit/940f509061a6f56a6a66c25052774d8b261d3780) Thanks [@js2me](https://github.com/js2me)! - fixed zod contracts (imports)

## 0.52.8

### Patch Changes

- [`80c7800`](https://github.com/js2me/mobx-tanstack-query-api/commit/80c78009b0d489f6fe465dcaf20143edfbecb4af) Thanks [@js2me](https://github.com/js2me)! - fixed jsdoc wrong lines

## 0.52.7

### Patch Changes

- [`7e2ebb2`](https://github.com/js2me/mobx-tanstack-query-api/commit/7e2ebb2367bda3fc95cc5c23ac17e9605996fa8f) Thanks [@js2me](https://github.com/js2me)! - fixed codegen with wrong http status codes for HttpMultistatusResponse

## 0.52.6

### Patch Changes

- [`b0b4d53`](https://github.com/js2me/mobx-tanstack-query-api/commit/b0b4d537b254def3926eaa61773f435b205478c0) Thanks [@js2me](https://github.com/js2me)! - passing `endpointMeta` to `EndpointQueryMeta` type

- [`f655231`](https://github.com/js2me/mobx-tanstack-query-api/commit/f6552319f88d8d889d4c474826e9b99255afa821) Thanks [@js2me](https://github.com/js2me)! - update swagger-typescript-api to 13.9.0 local fragment ref partial support

## 0.52.5

### Patch Changes

- [`f9a267a`](https://github.com/js2me/mobx-tanstack-query-api/commit/f9a267aa8d357eddfbb6a48bc879d213109da4df) Thanks [@js2me](https://github.com/js2me)! - fixed external refs usage (e.g. gitlab refs)

## 0.52.4

### Patch Changes

- [`3def9fa`](https://github.com/js2me/mobx-tanstack-query-api/commit/3def9fa2966d02b60cae4ca9d60b7a3c8417e9e5) Thanks [@js2me](https://github.com/js2me)! - update all deps to mihor latest + swagger-typescript-api to 13.8.0

## 0.52.3

### Patch Changes

- [`caeaf56`](https://github.com/js2me/mobx-tanstack-query-api/commit/caeaf565003e4743b2ffe244622d8b65a8182130) Thanks [@js2me](https://github.com/js2me)! - missing forwarding `hook` from `otherCodegenParams` to codegen

- [`d095ffa`](https://github.com/js2me/mobx-tanstack-query-api/commit/d095ffab3289570c57e84cb8c605f13eb38f40c7) Thanks [@js2me](https://github.com/js2me)! - widen `GenerateQueryApiParams` types: `removeUnusedTypes` accepts `boolean` or options object (replacing narrow `false` / literal `true` in the public typings)

- [`8e94d54`](https://github.com/js2me/mobx-tanstack-query-api/commit/8e94d549b1c014431583938f35d5fac3763e90b8) Thanks [@js2me](https://github.com/js2me)! - fixed `filterGroups` and `filterEndpoints` leaking filtered-out routes/types into generated output:

  - `filterGroups`: operation-level alias types (e.g. `Op*DataDC`, `Op*ErrorDC`) of routes from filtered-out groups no longer appear in `data-contracts.ts`
  - `filterEndpoints` with `outputType: 'endpoints-per-file'` (with or without `groupBy`): filtered-out endpoints are no longer emitted into `endpoints.ts`, and their operation-level alias types no longer leak into `data-contracts.ts`

- [`cf6cb86`](https://github.com/js2me/mobx-tanstack-query-api/commit/cf6cb86a2a6140b03f07ef1df6e71a160899803f) Thanks [@js2me](https://github.com/js2me)! - fixed bug with not existed responses types in data contracts

- [`76813da`](https://github.com/js2me/mobx-tanstack-query-api/commit/76813daf0cd3ec9b4e0dbb265372e385ce54baa2) Thanks [@js2me](https://github.com/js2me)! - add more log messages

## 0.52.2

### Patch Changes

- [`87adbaa`](https://github.com/js2me/mobx-tanstack-query-api/commit/87adbaa53606d40e7c9e1019f2a1299e8aca52f1) Thanks [@js2me](https://github.com/js2me)! - update swagger-typescript-api to 13.7.0

- [`451a36f`](https://github.com/js2me/mobx-tanstack-query-api/commit/451a36f2bf5751059ebafc6ea0b3b5b53e437bbc) Thanks [@js2me](https://github.com/js2me)! - removed lodash fully

## 0.52.1

### Patch Changes

- [`ddbf7d1`](https://github.com/js2me/mobx-tanstack-query-api/commit/ddbf7d1c8178dc4309a99c0a1f83c687e8f8ec24) Thanks [@js2me](https://github.com/js2me)! - fixed binary export local endpoint types

- [`4c3fbbb`](https://github.com/js2me/mobx-tanstack-query-api/commit/4c3fbbb800a582bb3c7b95e1dfe9b6cff7d55bda) Thanks [@js2me](https://github.com/js2me)! - fix endpoint data/error alias generation and keep generated aliases out of shared data-contract exports

- [`2ebec4c`](https://github.com/js2me/mobx-tanstack-query-api/commit/2ebec4c2ff3fdba367f93d201adede798fa690cd) Thanks [@js2me](https://github.com/js2me)! - allow chooseServer to return false to skip openapi server selection and omit baseUrl from servers

## 0.52.0

### Minor Changes

- [`90026f2`](https://github.com/js2me/mobx-tanstack-query-api/commit/90026f25f196581164d1e6a3016ae1047e8897f7) Thanks [@js2me](https://github.com/js2me)! - passing swaggerSchema to all dynamic functions for codegen

- [`d936b44`](https://github.com/js2me/mobx-tanstack-query-api/commit/d936b4452f596d6ca03959644f633067e8827836) Thanks [@js2me](https://github.com/js2me)! - new `chooseServer` option to choose openapi server for route

## 0.51.1

### Patch Changes

- [`96fb793`](https://github.com/js2me/mobx-tanstack-query-api/commit/96fb793ef5a8b01a7883373f67f070fe8fec988e) Thanks [@js2me](https://github.com/js2me)! - fixed circular updates due to react accessing

## 0.51.0

### Minor Changes

- [`c6d4ec4`](https://github.com/js2me/mobx-tanstack-query-api/commit/c6d4ec4463103acbdfb501fd8ae9c9de32180be3) Thanks [@js2me](https://github.com/js2me)! - improved `isHttpResponse` `isHttpBadResponse` with passing generic types (+ add unit tests)

## 0.50.0

### Minor Changes

- [`baa9d2a`](https://github.com/js2me/mobx-tanstack-query-api/commit/baa9d2a92d876dce1dd40f290a81911c0d2ee741) Thanks [@js2me](https://github.com/js2me)! - added ability to modify type suffix for all (default `'DC'`)

## 0.49.2

### Patch Changes

- [`c0687ca`](https://github.com/js2me/mobx-tanstack-query-api/commit/c0687ca3460c99a54845eb3d2d8bf9e40a6d7624) Thanks [@js2me](https://github.com/js2me)! - fixed removed endpoint only data contracts in files

## 0.49.1

### Patch Changes

- [`dd1fc10`](https://github.com/js2me/mobx-tanstack-query-api/commit/dd1fc10d10e7820592ec2bf4e3a4c3b69a537773) Thanks [@js2me](https://github.com/js2me)! - fixed resolving duplicate output data contracts

## 0.49.0

### Minor Changes

- [`0462f4d`](https://github.com/js2me/mobx-tanstack-query-api/commit/0462f4d0baf807691a218f343886de73ccfd3281) Thanks [@js2me](https://github.com/js2me)! - add warning about skipping codegen due to input missing

- [`0462f4d`](https://github.com/js2me/mobx-tanstack-query-api/commit/0462f4d0baf807691a218f343886de73ccfd3281) Thanks [@js2me](https://github.com/js2me)! - add moduleResolution for codegen

- [`03b9cd0`](https://github.com/js2me/mobx-tanstack-query-api/commit/03b9cd066bad441655971f942157c44a5e767433) Thanks [@js2me](https://github.com/js2me)! - Add `overrideRequestParams` codegen option: a static `Partial<FullRequestParams>`, a non-empty string (inserted as a TypeScript expression in `...(<expr>),`), or a `(routeInfo: RouteBaseInfo) => …` factory evaluated at codegen time. The result is spread into each generated endpoint `params` return value before `...requestParams`, so runtime `requestParams` can still override those keys. Falsy values and whitespace-only strings emit nothing.

### Patch Changes

- [`050927b`](https://github.com/js2me/mobx-tanstack-query-api/commit/050927bef7d2db2a56bd47dff771c6fe5ea9079e) Thanks [@js2me](https://github.com/js2me)! - fix yummies usage

- [`118f36b`](https://github.com/js2me/mobx-tanstack-query-api/commit/118f36b987574622f309eef3b6f1c30167890a65) Thanks [@js2me](https://github.com/js2me)! - Add documentation link for `zodContracts` in `GenerateQueryApiParams` JSDoc (points to the codegen config guide).

## 0.48.1

### Patch Changes

- [`a170fd0`](https://github.com/js2me/mobx-tanstack-query-api/commit/a170fd0ba445969ea2e6efdd7d52acc662abe859) Thanks [@js2me](https://github.com/js2me)! - update docs

- [`7fedc81`](https://github.com/js2me/mobx-tanstack-query-api/commit/7fedc812c934641e1314091c3bf8d8086d3815cc) Thanks [@js2me](https://github.com/js2me)! - update swagger-typescript-api to 13.6.7

## 0.48.0

### Minor Changes

- [`3aa57c3`](https://github.com/js2me/mobx-tanstack-query-api/commit/3aa57c33c174ee8b2d2eeaf2635d5ee3ce49da29) Thanks [@js2me](https://github.com/js2me)! - improved mswEndpointHandler fn

## 0.47.0

### Minor Changes

- [`f9186b6`](https://github.com/js2me/mobx-tanstack-query-api/commit/f9186b61e94b17a4c4a218c0113e722bec970e4c) Thanks [@js2me](https://github.com/js2me)! - passing `abortSignal` to restorable testing utils

### Patch Changes

- [`f9186b6`](https://github.com/js2me/mobx-tanstack-query-api/commit/f9186b61e94b17a4c4a218c0113e722bec970e4c) Thanks [@js2me](https://github.com/js2me)! - fixed bug with incorrect work of `captureInvalidations` testing helper

## 0.46.0

### Minor Changes

- [`6f9d707`](https://github.com/js2me/mobx-tanstack-query-api/commit/6f9d7075b69b93b4cae3e3b77e805b80606f8ecc) Thanks [@js2me](https://github.com/js2me)! - change exports /vitest -> /testing

## 0.45.1

### Patch Changes

- [`73d2be1`](https://github.com/js2me/mobx-tanstack-query-api/commit/73d2be1dad8fe864448265758cf9d98e6a0f4d57) Thanks [@js2me](https://github.com/js2me)! - fixed `MockHttpResponse` handling dut to create .error .data

## 0.45.0

### Minor Changes

- [`1f26711`](https://github.com/js2me/mobx-tanstack-query-api/commit/1f26711b38b0632fbb803cca18ee614ef11e7957) Thanks [@js2me](https://github.com/js2me)! - added vitest utils for endpoints

## 0.44.0

### Minor Changes

- [`30ffd01`](https://github.com/js2me/mobx-tanstack-query-api/commit/30ffd015e18c583b17d81ca74ef962941d6af51a) Thanks [@js2me](https://github.com/js2me)! - Improved `tmplData` accepts objects for getRequestMeta, getEndpointMeta

- [`fa1828e`](https://github.com/js2me/mobx-tanstack-query-api/commit/fa1828eeb0f3941332edacef01211d318222a499) Thanks [@js2me](https://github.com/js2me)! - [docs] improve docs for options codegen

- [`fa1828e`](https://github.com/js2me/mobx-tanstack-query-api/commit/fa1828eeb0f3941332edacef01211d318222a499) Thanks [@js2me](https://github.com/js2me)! - improved meta info passing for requests and endpoints

## 0.43.1

### Patch Changes

- [`483512c`](https://github.com/js2me/mobx-tanstack-query-api/commit/483512c0de61532f25972c14376c96d697f75000) Thanks [@js2me](https://github.com/js2me)! - fix docs links (anchors) in source code

## 0.43.0

### Minor Changes

- [`3abe927`](https://github.com/js2me/mobx-tanstack-query-api/commit/3abe927b0d1879a2ad5a78064b2379cb0e7851b4) Thanks [@js2me](https://github.com/js2me)! - [internal] update all deps to latest

- [`eb45f85`](https://github.com/js2me/mobx-tanstack-query-api/commit/eb45f852a2c9009d65fd0f2258c33711fc3aafcf) Thanks [@js2me](https://github.com/js2me)! - enhance `requestPathSuffix` `requestPathPrefix` options

## 0.42.0

### Minor Changes

- [`04be7f8`](https://github.com/js2me/mobx-tanstack-query-api/commit/04be7f808f4336864ad4670b6088a235b5b2b503) Thanks [@js2me](https://github.com/js2me)! - rewrite `EndpointInfiniteQuery` and `toInfiniteQuery` to solve problem with working with `pageParam` + add docs

- [`394cc3a`](https://github.com/js2me/mobx-tanstack-query-api/commit/394cc3a9c6340108ce181f4654084a97bb28bf52) Thanks [@js2me](https://github.com/js2me)! - update mobx-tanstack-query to 6.13.0

## 0.41.1

### Patch Changes

- [`125100e`](https://github.com/js2me/mobx-tanstack-query-api/commit/125100ebe3c0d062c8a66b003fdd4375143d5cea) Thanks [@js2me](https://github.com/js2me)! - fixed circular zod contracts

## 0.41.0

### Minor Changes

- [`6924304`](https://github.com/js2me/mobx-tanstack-query-api/commit/6924304c08bdc419c0718618055094111c89ba6f) Thanks [@js2me](https://github.com/js2me)! - improve zod contracts and runtime codegen based on it

## 0.40.1

### Patch Changes

- [`31222a6`](https://github.com/js2me/mobx-tanstack-query-api/commit/31222a61387982f1c9e5c0d5d4a3a23e8d9a7661) Thanks [@js2me](https://github.com/js2me)! - mkdir is not a function bug

## 0.40.0

### Minor Changes

- [`9d9ee3a`](https://github.com/js2me/mobx-tanstack-query-api/commit/9d9ee3a499ac7599872dbd94d257cfe339970795) Thanks [@js2me](https://github.com/js2me)! - fixed codegen (binary responses)

## 0.39.1

### Patch Changes

- [`da425d1`](https://github.com/js2me/mobx-tanstack-query-api/commit/da425d1bc0bc2defdc992c41bf2c79bbc8b6db76) Thanks [@js2me](https://github.com/js2me)! - update swagger-typescript-api 13.6.1

## 0.39.0

### Minor Changes

- [`c00b34f`](https://github.com/js2me/mobx-tanstack-query-api/commit/c00b34f6aa6d026948e1ec8b2633d5defd6f3cff) Thanks [@js2me](https://github.com/js2me)! - update swagger-typescript-api (binary types)

- [`5e2ec12`](https://github.com/js2me/mobx-tanstack-query-api/commit/5e2ec126074255cfe7c86225260c6c50aed030a2) Thanks [@js2me](https://github.com/js2me)! - added `appendRule` function for `zodContracts`

## 0.38.2

### Patch Changes

- [`2d5144f`](https://github.com/js2me/mobx-tanstack-query-api/commit/2d5144f5d5f1a8bb7c2e87f316242ed0e89c84a0) Thanks [@js2me](https://github.com/js2me)! - fixes zod contracts

## 0.38.1

### Patch Changes

- [`a929d45`](https://github.com/js2me/mobx-tanstack-query-api/commit/a929d457ca769a354ad6f058086e09e779c0f328) Thanks [@js2me](https://github.com/js2me)! - fixes zod contracts (recursive, better parsing)

## 0.38.0

### Minor Changes

- [`42592f5`](https://github.com/js2me/mobx-tanstack-query-api/commit/42592f56a6c4be6b865b1be16f79321de9dcad15) Thanks [@js2me](https://github.com/js2me)! - added zod contracts support

  - PR https://github.com/js2me/mobx-tanstack-query-api/pull/51

## 0.37.1

### Patch Changes

- [`4ccb805`](https://github.com/js2me/mobx-tanstack-query-api/commit/4ccb8052bf221b5beede944ecc3e267f6b5453ff) Thanks [@js2me](https://github.com/js2me)! - updated swagger-typescript-api to 13.3.1

## 0.37.0

### Minor Changes

- [`7ad0ecc`](https://github.com/js2me/mobx-tanstack-query-api/commit/7ad0ecca7c2fe109b1362a3ccb078eea9c930f4b) Thanks [@js2me](https://github.com/js2me)! - better processing fields: `consumes`, `produces` (pass more correct `format`, `contentType` fields)

- [`7ad0ecc`](https://github.com/js2me/mobx-tanstack-query-api/commit/7ad0ecca7c2fe109b1362a3ccb078eea9c930f4b) Thanks [@js2me](https://github.com/js2me)! - more jsdoc content for endpoints

## 0.36.1

### Patch Changes

- [`8f6bfde`](https://github.com/js2me/mobx-tanstack-query-api/commit/8f6bfde12fd612890206f611f92fb44683e55117) Thanks [@js2me](https://github.com/js2me)! - fixed incorrect handling outputType

- [`fb118b8`](https://github.com/js2me/mobx-tanstack-query-api/commit/fb118b8cbb1ff23bbe40f1382a9688924476b108) Thanks [@js2me](https://github.com/js2me)! - fixed `removeUnusedTypes` property work

- [`8f6bfde`](https://github.com/js2me/mobx-tanstack-query-api/commit/8f6bfde12fd612890206f611f92fb44683e55117) Thanks [@js2me](https://github.com/js2me)! - update docs

## 0.36.0

### Minor Changes

- [`2c461c9`](https://github.com/js2me/mobx-tanstack-query-api/commit/2c461c9c732635455c57612076defadf67f4926d) Thanks [@js2me](https://github.com/js2me)! - [internal] update all deps to latest

- [`db30774`](https://github.com/js2me/mobx-tanstack-query-api/commit/db307745bc1f3d1c230a88c75b7d463069e7b300) Thanks [@js2me](https://github.com/js2me)! - update swagger-typescript-api (13.3.0) support paths/urls in refs

## 0.35.1

### Patch Changes

- [`23844d6`](https://github.com/js2me/mobx-tanstack-query-api/commit/23844d6eb732691037c4ca86396d791aa6637d5f) Thanks [@js2me](https://github.com/js2me)! - fixed strange http response with non response input

## 0.35.0

### Minor Changes

- [`dcd89c9`](https://github.com/js2me/mobx-tanstack-query-api/commit/dcd89c9837736f2a9ea8195d0830efc2a447a3f4) Thanks [@js2me](https://github.com/js2me)! - better throw\catch errors during processing http response (`HttpClient`)

## 0.34.1

### Patch Changes

- [`e81fdbf`](https://github.com/js2me/mobx-tanstack-query-api/commit/e81fdbfd40e9ad9873913f3ae1e8330fd88a99b8) Thanks [@js2me](https://github.com/js2me)! - fixed types for `MultipleHttpResponse`

## 0.34.0

### Minor Changes

- [`67b8305`](https://github.com/js2me/mobx-tanstack-query-api/commit/67b83054aee49ecdc77ff69576eb647153b42905) Thanks [@js2me](https://github.com/js2me)! - add `HttpResponse` as own class for http responses with using composition

## 0.33.1

### Patch Changes

- [`12efd58`](https://github.com/js2me/mobx-tanstack-query-api/commit/12efd58cd4b2d6e3a4bdf3dfe0e51e671e08b07f) Thanks [@js2me](https://github.com/js2me)! - try to fix rewrite data error request fields for Response class instance

## 0.33.0

### Minor Changes

- [`c766f3d`](https://github.com/js2me/mobx-tanstack-query-api/commit/c766f3d0bfe2cfa5ced5a448c53806539643c77a) Thanks [@js2me](https://github.com/js2me)! - [internal] refresh dependecies (add new http status codes, update qs, yummies)

## 0.32.1

### Patch Changes

- [`20e5099`](https://github.com/js2me/mobx-tanstack-query-api/commit/20e50993cb61cd76e41450341d21e01c4c6c4a7d) Thanks [@js2me](https://github.com/js2me)! - fixed empty responses should ignore transforming response body

## 0.32.0

### Minor Changes

- [`7bf4717`](https://github.com/js2me/mobx-tanstack-query-api/commit/7bf4717776181fd6f85ca193516520325aaaf688) Thanks [@js2me](https://github.com/js2me)! - added `ContentType` object with predefined content types

### Patch Changes

- [`9b58769`](https://github.com/js2me/mobx-tanstack-query-api/commit/9b5876943b42cb5ffc1f38b7e2e0d428ab2b34ee) Thanks [@js2me](https://github.com/js2me)! - fixed ResponseFormat

## 0.31.0

### Minor Changes

- [`966a72c`](https://github.com/js2me/mobx-tanstack-query-api/commit/966a72c824d7ac1bf63e8eeeb8ff0b1cfaa722c9) Thanks [@js2me](https://github.com/js2me)! - remove default json format

- [`19a142d`](https://github.com/js2me/mobx-tanstack-query-api/commit/19a142d8bae20b475e6b63346c4681dfde202d85) Thanks [@js2me](https://github.com/js2me)! - remove json defaults for requests

## 0.30.0

### Minor Changes

- [`1e89559`](https://github.com/js2me/mobx-tanstack-query-api/commit/1e895597db9a8726f6f1a70b63fc1e4c31298565) Thanks [@js2me](https://github.com/js2me)! - added `noBarrelFiles` flag

## 0.29.0

### Minor Changes

- [`426365a`](https://github.com/js2me/mobx-tanstack-query-api/commit/426365ada14ec286edacda791e2baa60bde70d47) Thanks [@js2me](https://github.com/js2me)! - added `exclude` parameter for `invalidateEndpoints` method in QueryClient

## 0.28.0

### Minor Changes

- [`aff5a80`](https://github.com/js2me/mobx-tanstack-query-api/commit/aff5a8027a687d2175d0766c2b4744fbb61c1aa0) Thanks [@js2me](https://github.com/js2me)! - [internal] update yummies to latest (7.x)

## 0.27.0

### Minor Changes

- [`b0e5192`](https://github.com/js2me/mobx-tanstack-query-api/commit/b0e519223670fb0d84a3a8b58aa9770e263c51c4) Thanks [@js2me](https://github.com/js2me)! - added `checkResponse()` method for Endpoint

## 0.26.3

### Patch Changes

- [`55b8ad9`](https://github.com/js2me/mobx-tanstack-query-api/commit/55b8ad9d86b4a90198af897240e8f8436e74e4a5) Thanks [@js2me](https://github.com/js2me)! - error typings for multi status http response in queries

## 0.26.2

### Patch Changes

- [`0307872`](https://github.com/js2me/mobx-tanstack-query-api/commit/0307872747fbf3b71145f2c75c24f48847e5fa83) Thanks [@js2me](https://github.com/js2me)! - fix typings for multi status http response

## 0.26.1

### Patch Changes

- [`d9112bb`](https://github.com/js2me/mobx-tanstack-query-api/commit/d9112bbda0a7e2b755eb45cdb3f9512a4f7bf085) Thanks [@js2me](https://github.com/js2me)! - try to fix #50 bug

## 0.26.0

### Minor Changes

- [`757b34f`](https://github.com/js2me/mobx-tanstack-query-api/commit/757b34f0efc1d6b52cee61a1997ae0b6220028ba) Thanks [@js2me](https://github.com/js2me)! - [internal] build modification (use vite)

### Patch Changes

- [`4459943`](https://github.com/js2me/mobx-tanstack-query-api/commit/4459943a3b9d8753112836073559d64f1f163c2f) Thanks [@js2me](https://github.com/js2me)! - try to fix bug #30 (missing shebang in the binary)

## 0.25.0

### Minor Changes

- [`851defc`](https://github.com/js2me/mobx-tanstack-query-api/commit/851defc8335f33928c73ab34111724aed1e2710a) Thanks [@js2me](https://github.com/js2me)! - [internal] migration to yummies 6.x

## 0.24.0

### Minor Changes

- [`058dc9c`](https://github.com/js2me/mobx-tanstack-query-api/commit/058dc9cc0b7550db58c8c6a66147efc6c3198023) Thanks [@js2me](https://github.com/js2me)! - better support stringify the query params (use `qs`)

## 0.23.4

### Patch Changes

- [`a648808`](https://github.com/js2me/mobx-tanstack-query-api/commit/a648808d465f70d105c936606ee84d8e5c2c825e) Thanks [@js2me](https://github.com/js2me)! - update yummies package to latest

## 0.23.3

### Patch Changes

- [`2fa18dc`](https://github.com/js2me/mobx-tanstack-query-api/commit/2fa18dc70cc691f9fc4125cdcdddc862eb5a7bda) Thanks [@js2me](https://github.com/js2me)! - fix `mixinInput` missing typings

## 0.23.2

### Patch Changes

- [`3c58ec4`](https://github.com/js2me/mobx-tanstack-query-api/commit/3c58ec4b25dc43c52ce5b71fa2796ca8284a7b65) Thanks [@js2me](https://github.com/js2me)! - fix `mixinInput`

## 0.23.1

### Patch Changes

- [`50e62b3`](https://github.com/js2me/mobx-tanstack-query-api/commit/50e62b38ad2780490920936cb54854ee439860d4) Thanks [@js2me](https://github.com/js2me)! - fix `mixinInput` feature

## 0.23.0

### Minor Changes

- [`254588e`](https://github.com/js2me/mobx-tanstack-query-api/commit/254588ebdb121b6a71f34ca0ec30e30dcef9db8d) Thanks [@js2me](https://github.com/js2me)! - added ability to filter type (`filterTypes` option)

### Patch Changes

- [`2358aef`](https://github.com/js2me/mobx-tanstack-query-api/commit/2358aef5bca9be24886e27b6ad3207137b34d358) Thanks [@js2me](https://github.com/js2me)! - fix sorting types with use `mixinInput` property

## 0.22.1

### Patch Changes

- [`4312da3`](https://github.com/js2me/mobx-tanstack-query-api/commit/4312da38fc9bcb8c168c9c115e8e3c62ab42f6c0) Thanks [@js2me](https://github.com/js2me)! - fix `mixinInput`

## 0.22.0

### Minor Changes

- [`321581a`](https://github.com/js2me/mobx-tanstack-query-api/commit/321581aa93f04a89928c901875eb13c92e7b20cd) Thanks [@js2me](https://github.com/js2me)! - added `mixinInput` feature

- [`db0f8eb`](https://github.com/js2me/mobx-tanstack-query-api/commit/db0f8ebade2d36da14ede1ccc4c9d1a596915cc5) Thanks [@js2me](https://github.com/js2me)! - added `noMetaInfo` flag

## 0.21.1

### Patch Changes

- [`780b91a`](https://github.com/js2me/mobx-tanstack-query-api/commit/780b91abc6c260805114d763f07bc5cbb4c152ea) Thanks [@js2me](https://github.com/js2me)! - missing codegen typings

## 0.21.0

### Minor Changes

- [`22401be`](https://github.com/js2me/mobx-tanstack-query-api/commit/22401be492286a19d6787459939234be4e254477) Thanks [@js2me](https://github.com/js2me)! - add ability to stay output dir (`cleanOutput: false` option)

## 0.20.0

### Minor Changes

- [`bdab7c3`](https://github.com/js2me/mobx-tanstack-query-api/commit/bdab7c318d4acb04c087a73d241770720eadc139) Thanks [@js2me](https://github.com/js2me)! - added `ToEndpointMutation` and `ToEndpointQuery` utility types

## 0.19.1

### Patch Changes

- [`d9c58dc`](https://github.com/js2me/mobx-tanstack-query-api/commit/d9c58dcfc39f6998ffeea9318110648a7a58b906) Thanks [@js2me](https://github.com/js2me)! - update yummies to latest (better treeshaking)

## 0.19.0

### Minor Changes

- [`b9d4f71`](https://github.com/js2me/mobx-tanstack-query-api/commit/b9d4f71adc151e679cad45942cf2330760c66350) Thanks [@js2me](https://github.com/js2me)! - pass endpoint to request mehtod in `HttpClient` from `Endpoint`

## 0.18.1

### Patch Changes

- [`6808a44`](https://github.com/js2me/mobx-tanstack-query-api/commit/6808a447b24c3262a494c7b1e87cbb9e4d3fabb5) Thanks [@js2me](https://github.com/js2me)! - update readme

## 0.18.0

### Minor Changes

- [`a17a540`](https://github.com/js2me/mobx-tanstack-query-api/commit/a17a54079daeb84b0ca322a0c57df8a7c8733d03) Thanks [@js2me](https://github.com/js2me)! - support new `mobx-tanstack-query` version (6.7.0)

- [`a52efbe`](https://github.com/js2me/mobx-tanstack-query-api/commit/a52efbe00d88bfdf8f1841fadf04af12be8a2027) Thanks [@js2me](https://github.com/js2me)! - support newest version of `@tanstack/query-core` (5.90.2)

- [`a52efbe`](https://github.com/js2me/mobx-tanstack-query-api/commit/a52efbe00d88bfdf8f1841fadf04af12be8a2027) Thanks [@js2me](https://github.com/js2me)! - support newest version of `mobx-tanstack-query` (6.8.2)

## 0.17.3

### Patch Changes

- [`697939c`](https://github.com/js2me/mobx-tanstack-query-api/commit/697939c1b2d5dcf74d81d369de55ecf8692f24f1) Thanks [@js2me](https://github.com/js2me)! - fixed bin (type module)

## 0.17.2

### Patch Changes

- [`5d10f8f`](https://github.com/js2me/mobx-tanstack-query-api/commit/5d10f8ff58ba2cb162a7619290aecd8f2b6d2a36) Thanks [@js2me](https://github.com/js2me)! - added getParamsFromContext for Endpoint class

## 0.17.1

### Patch Changes

- [`b4d8c66`](https://github.com/js2me/mobx-tanstack-query-api/commit/b4d8c6643555ed77c68435ea6443685dfbf15d10) Thanks [@js2me](https://github.com/js2me)! - fix zshy build

## 0.17.0

### Minor Changes

- [`ec9e1eb`](https://github.com/js2me/mobx-tanstack-query-api/commit/ec9e1eb8091b31a87694678ad1bb5f096d736150) Thanks [@js2me](https://github.com/js2me)! - migrate to zshy for bundle this library

## 0.16.0

### Minor Changes

- [`07786f7`](https://github.com/js2me/mobx-tanstack-query-api/commit/07786f7f6f38fc9c40a4be88698be71084a6ac83) Thanks [@js2me](https://github.com/js2me)! - update mobx-tanstack-query to latest (6.6.1)

## 0.15.0

### Minor Changes

- [`55b0086`](https://github.com/js2me/mobx-tanstack-query-api/commit/55b0086b144b44cab2c1eeaa87da87f666e37c0d) Thanks [@js2me](https://github.com/js2me)! - cumulativeQueryHash for queries

## 0.14.0

### Minor Changes

- [`c101099`](https://github.com/js2me/mobx-tanstack-query-api/commit/c101099a4ed9f33e504e1a9beccf2627c84f3d06) Thanks [@js2me](https://github.com/js2me)! - update `mobx-tanstack-query` to latest (`remove()` methods and `removeOnDestroy` option)

## 0.13.3

### Patch Changes

- [`880f119`](https://github.com/js2me/mobx-tanstack-query-api/commit/880f1198079f965f9d252fb128f8861639853a05) Thanks [@js2me](https://github.com/js2me)! - fixed missing passing requestParams for endpoint queries/mutations

## 0.13.2

### Patch Changes

- [`44da419`](https://github.com/js2me/mobx-tanstack-query-api/commit/44da4190c354282247585387b7ec00a06e7cdc9e) Thanks [@js2me](https://github.com/js2me)! - fixes missing doc links in api codegen params

## 0.13.1

### Patch Changes

- [`a4aca79`](https://github.com/js2me/mobx-tanstack-query-api/commit/a4aca79c7841234cca345c4c2dd4640c8d2398c5) Thanks [@js2me](https://github.com/js2me)! - docs update README

## 0.13.0

### Minor Changes

- [`a943d44`](https://github.com/js2me/mobx-tanstack-query-api/commit/a943d441e30317db397a00222e749ef7cb09b527) Thanks [@js2me](https://github.com/js2me)! - improved filterGroups option

- [`a943d44`](https://github.com/js2me/mobx-tanstack-query-api/commit/a943d441e30317db397a00222e749ef7cb09b527) Thanks [@js2me](https://github.com/js2me)! - added docs for codegen config properties

### Patch Changes

- [`a943d44`](https://github.com/js2me/mobx-tanstack-query-api/commit/a943d441e30317db397a00222e749ef7cb09b527) Thanks [@js2me](https://github.com/js2me)! - fixed missing `cac` dependecny

## 0.12.0

### Minor Changes

- [`5126703`](https://github.com/js2me/mobx-tanstack-query-api/commit/5126703958422850657aadf80b4f82c76cbedb4d) Thanks [@js2me](https://github.com/js2me)! - added typescript config support

- [`5126703`](https://github.com/js2me/mobx-tanstack-query-api/commit/5126703958422850657aadf80b4f82c76cbedb4d) Thanks [@js2me](https://github.com/js2me)! - added github doc site

## 0.11.0

### Minor Changes

- [`a355703`](https://github.com/js2me/mobx-tanstack-query-api/commit/443191d436ee20a11b6dc7b51654f6619a355703) Thanks [@js2me](https://github.com/js2me)! - make queryClient and httpClient public for endpoint
