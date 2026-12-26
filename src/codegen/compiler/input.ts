import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cloneDeep } from 'es-toolkit';
import { camelCase, upperFirst } from 'es-toolkit/compat';
import { parse } from 'yaml';
import type { AnyObject } from 'yummies/types';

function referenceUrl(ref: string, base: URL) {
  const file =
    /^(.*\/api\/v4\/projects\/[^/]+\/repository\/files\/)([^/]+)\/raw$/.exec(
      base.pathname,
    );
  if (file && !/^(?:[a-z]+:|\/)/i.test(ref)) {
    const target = new URL(
      ref,
      new URL(`/${decodeURIComponent(file[2])}`, base.origin),
    );
    const url = new URL(base);
    url.pathname =
      file[1] +
      encodeURIComponent(decodeURIComponent(target.pathname.slice(1))) +
      '/raw';
    url.hash = target.hash;
    return url;
  }
  return new URL(ref, base);
}

function readPointer(value: AnyObject, hash: string) {
  const parts = decodeURIComponent(hash.slice(1)).split('/').slice(1);
  for (const part of parts) {
    const key = part.replaceAll('~1', '/').replaceAll('~0', '~');
    if (value == null || !Object.hasOwn(value, key))
      throw new Error(`Unresolved reference ${hash}`);
    value = value[key];
  }
  return cloneDeep(value);
}

function parseDocument(text: string) {
  try {
    return JSON.parse(text);
  } catch {
    // Preserve embedded newlines in split, double-quoted descriptions.
    const repaired = text.replace(
      /^([ \t]+[\w-]+:[ \t]*"[^"\r\n]*[^\\\r\n"])\r?\n[ \t]+([^"\r\n]+)"[ \t]*$/gm,
      '$1\\n$2"',
    );
    return parse(repaired, { merge: true, uniqueKeys: true });
  }
}

export async function loadDocument(
  input: string | AnyObject,
  options?: RequestInit,
  external = new Map<string, string>(),
) {
  const source =
    typeof input === 'string'
      ? /^https?:/i.test(input)
        ? new URL(input)
        : pathToFileURL(await realpath(input))
      : undefined;
  const docs = new Map<string, AnyObject>();
  async function load(url: URL) {
    const saved = docs.get(url.href);
    if (saved) return saved;
    let text: string;
    if (
      !source ||
      source.protocol !== url.protocol ||
      source.origin !== url.origin
    )
      throw new Error('External references must use the input origin');
    if (url.protocol === 'file:') {
      const filename = await realpath(fileURLToPath(url));
      const relative = path.relative(
        path.dirname(fileURLToPath(source)),
        filename,
      );
      if (
        relative === '..' ||
        relative.startsWith(`..${path.sep}`) ||
        path.isAbsolute(relative)
      )
        throw new Error('Reference outside input directory');
      text = await readFile(filename, 'utf8');
    } else {
      const response = await fetch(url.href, { ...options, redirect: 'error' });
      if (!response.ok)
        throw new Error(
          `error while fetching data from URL (HTTP ${response.status})`,
        );
      text = await response.text();
    }
    const value = parseDocument(text);
    docs.set(url.href, value);
    return value;
  }
  const document: AnyObject = source ? await load(source) : cloneDeep(input);
  if (
    !document ||
    typeof document !== 'object' ||
    (!document.openapi && !document.swagger)
  )
    throw new Error('Unsupported swagger/OpenAPI version');
  document.components ??= {};
  document.components.schemas ??= document.definitions ?? {};
  if (document.swagger === '2.0') {
    document.definitions = document.components.schemas;
    document.components.parameters ??= document.parameters ?? {};
    document.components.responses ??= document.responses ?? {};
    if (
      !document.servers &&
      (document.host || document.basePath) &&
      document.schemes?.length !== 0
    ) {
      document.servers = (
        document.host && document.schemes?.length ? document.schemes : ['https']
      ).map((scheme: string) => ({
        url:
          (document.host ? `${scheme}://${document.host}` : '') +
          (document.basePath ?? ''),
      }));
    }
  }
  if (source) await linkReferences(document, source, load, external);
  return document;
}

// Keep an explicit public name for each declared component. Additional
// fragments are named from their JSON pointer and qualified on collision.
async function linkReferences(
  root: AnyObject,
  source: URL,
  load: (url: URL) => Promise<AnyObject>,
  external: Map<string, string>,
) {
  const components = root.components;
  const declared = new Set(
    Object.values<AnyObject>(components).flatMap((group) =>
      Object.keys(group ?? {}),
    ),
  );
  const linked = new Map<string, string>();
  const seen = new WeakSet<object>();
  type Reference = { name: string; section: string; target: URL; ref: string };
  const queue: Reference[] = [];
  const local = (section: string, name: string) =>
    (root.swagger && section === 'schemas'
      ? '#/definitions/'
      : `#/components/${section}/`) +
    name.replaceAll('~', '~0').replaceAll('/', '~1');
  const put = (section: string, name: string, value: unknown) => {
    components[section] ??= {};
    Object.defineProperty(components[section], name, {
      value,
      writable: true,
      enumerable: true,
      configurable: true,
    });
  };
  async function fetchRef(target: URL) {
    const url = new URL(target);
    url.hash = '';
    return { value: readPointer(await load(url), target.hash), url };
  }

  function componentRef(target: URL, section: string, ref: string) {
    const address = `${section} ${target.href} ${ref}`;
    const known = linked.get(address);
    if (known) return known;
    const filename = path.parse(decodeURIComponent(target.pathname)).name;
    const filePrefix = upperFirst(camelCase(filename));
    const fragment = target.hash.split('/').pop();
    const raw = decodeURIComponent(fragment || filename)
      .replaceAll('~1', '/')
      .replaceAll('~0', '~');
    const component = /\/(?:schemas|definitions)\/[^/]+$/.test(target.hash);
    const collision = declared.has(raw);
    const name =
      collision && !component && filePrefix !== raw ? filePrefix + raw : raw;
    const pointer = local(section, name);
    linked.set(address, pointer);
    if (!Object.hasOwn(components[section] ?? {}, name)) {
      put(section, name, {});
      if (!component) external.set(name, ref);
      declared.add(name);
      queue.push({ name, section, target, ref });
    }
    return pointer;
  }

  async function linkNode(
    node: AnyObject,
    base: URL,
    kind: string,
    origin: string,
  ) {
    const target = referenceUrl(node.$ref, base);
    const ref = node.$ref.startsWith('#')
      ? origin.split('#')[0] + node.$ref
      : node.$ref;
    if (kind === 'paths') {
      const { value, url } = await fetchRef(target);
      await visit(value, url, '', ref);
      delete node.$ref;
      const merged = { ...value, ...node };
      for (const key of Object.keys(merged))
        Object.defineProperty(node, key, {
          value: merged[key],
          enumerable: true,
          configurable: true,
          writable: true,
        });
    } else {
      const section =
        kind === 'responses' ||
        kind === 'parameters' ||
        kind === 'requestBodies'
          ? kind
          : 'schemas';
      node.$ref = componentRef(target, section, ref);
    }
  }

  function childKind(key: string, kind: string) {
    if (key === 'requestBody') return 'requestBodies';
    return key === 'schema' || kind === 'schemas' ? 'schemas' : '';
  }

  async function visit(
    node: AnyObject,
    base: URL,
    kind = '',
    origin = '',
  ): Promise<void> {
    if (!node || typeof node !== 'object' || seen.has(node)) return;
    seen.add(node);
    if (
      typeof node.$ref === 'string' &&
      (base.href !== source.href || !node.$ref.startsWith('#'))
    ) {
      await linkNode(node, base, kind, origin);
    }
    for (const [key, child] of Object.entries<AnyObject>(node)) {
      if (
        !child ||
        typeof child !== 'object' ||
        ['example', 'examples', 'enum', 'const'].includes(key) ||
        key.startsWith('x-') ||
        (key === 'default' && kind === 'schemas')
      )
        continue;
      if (
        [
          'paths',
          'properties',
          'schemas',
          'definitions',
          '$defs',
          'responses',
          'parameters',
        ].includes(key)
      ) {
        for (const sub of Object.values<AnyObject>(child))
          await visit(
            sub,
            base,
            key === 'properties' ? 'schemas' : key,
            origin,
          );
      } else await visit(child, base, childKind(key, kind), origin);
    }
  }
  const initial: Reference[] = [];
  for (const [section, entries] of Object.entries<AnyObject>(components)) {
    if (
      !['schemas', 'parameters', 'requestBodies', 'responses'].includes(section)
    )
      continue;
    for (const [name, child] of Object.entries<AnyObject>(entries)) {
      if (child?.$ref && !child.$ref.startsWith('#')) {
        initial.push({
          name,
          section,
          ref: child.$ref,
          target: referenceUrl(child.$ref, source),
        });
      } else await visit(child, source, section);
    }
  }
  await visit({ paths: root.paths }, source);
  for (const { name, section, target, ref } of initial) {
    const { value, url } = await fetchRef(target);
    put(section, name, value);
    await visit(value, url, section, ref);
  }
  for (const { name, section, target, ref } of queue) {
    const { value, url } = await fetchRef(target);
    put(section, name, value);
    await visit(value, url, section, ref);
    // Fragments in custom collections have public names even if used as parameters.
    if (
      section === 'parameters' &&
      !/\/parameters\//.test(target.hash) &&
      !Object.hasOwn(components.schemas, name)
    ) {
      put('schemas', name, { description: value.description });
    }
  }
}
