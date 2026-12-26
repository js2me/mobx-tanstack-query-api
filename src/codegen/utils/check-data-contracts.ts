import path from 'node:path';
import { Project, type SourceFile, ts } from 'ts-morph';

// TypeScript treats const enums in separate modules as nominal, even when
// identical. Compare their ordinary enum forms and check the modifiers separately.
function normalizeConstEnums(file: SourceFile) {
  const names = new Set<string>();
  const text = file.getFullText();
  const parts: string[] = [];
  let offset = 0;
  for (const node of file.compilerNode.statements) {
    if (!ts.isEnumDeclaration(node)) continue;
    const modifier = node.modifiers?.find(
      (m) => m.kind === ts.SyntaxKind.ConstKeyword,
    );
    if (!modifier) continue;
    names.add(node.name.text);
    parts.push(text.slice(offset, modifier.getStart()));
    offset = modifier.end;
  }
  if (offset) file.replaceWithText(parts.join('') + text.slice(offset));
  return names;
}

function readExports(file: SourceFile, checker: ts.TypeChecker) {
  const types = new Map<string, ts.Symbol>();
  const values = new Map<string, ts.Symbol>();

  for (const entry of file.getExportSymbols()) {
    const exported = entry.compilerSymbol;
    const symbol =
      exported.flags & ts.SymbolFlags.Alias
        ? checker.getAliasedSymbol(exported)
        : exported;

    if (symbol.flags & ts.SymbolFlags.Type) {
      types.set(exported.name, symbol);
    }
    if (
      symbol.flags & ts.SymbolFlags.Value &&
      !exported.declarations?.some(ts.isTypeOnlyExportDeclaration)
    ) {
      values.set(exported.name, symbol);
    }
  }

  return { types, values };
}

function genericText(symbol: ts.Symbol) {
  return symbol.declarations
    ?.filter(
      (node) =>
        (ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node)) &&
        node.typeParameters?.length,
    )
    .map((node) => node.getText())
    .join('\n');
}

function equivalent(checker: ts.TypeChecker, a: ts.Type, b: ts.Type) {
  // `any` is mutually assignable with almost every type, including unknown.
  return (
    (a.flags & ts.TypeFlags.Any) === (b.flags & ts.TypeFlags.Any) &&
    checker.isTypeAssignableTo(a, b) &&
    checker.isTypeAssignableTo(b, a)
  );
}

function sameType(checker: ts.TypeChecker, a: ts.Symbol, b: ts.Symbol) {
  // Generic contracts are passed through unchanged. Comparing their unbound
  // type parameters across modules would reject even identical declarations.
  const generic = genericText(a);
  const next = genericText(b);
  if (generic || next) return generic === next;

  const left = checker.getDeclaredTypeOfSymbol(a);
  const right = checker.getDeclaredTypeOfSymbol(b);
  if (!equivalent(checker, left, right)) return false;

  // Mutual assignability alone misses extra optional keys, removed index
  // signatures and nested any substitutions.
  const seen = new Map<ts.Type, Set<ts.Type>>();
  function sameShape(x: ts.Type | undefined, y: ts.Type | undefined): boolean {
    if (!x || !y) return x === y;
    if (x === y || seen.get(x)?.has(y)) return true;
    if ((x.flags & ts.TypeFlags.Any) !== (y.flags & ts.TypeFlags.Any)) {
      return false;
    }
    const first = x.getNonNullableType();
    const second = y.getNonNullableType();
    if (first === second || !(first.flags & ts.TypeFlags.Object)) return true;
    seen.set(x, (seen.get(x) ?? new Set()).add(y));

    if (
      !sameShape(first.getNumberIndexType(), second.getNumberIndexType()) ||
      !sameShape(first.getStringIndexType(), second.getStringIndexType())
    ) {
      return false;
    }
    if (checker.isArrayType(first)) return true;
    const properties = new Map(
      second.getProperties().map((field) => [field.escapedName, field]),
    );
    if (first.getProperties().length !== properties.size) return false;
    return first.getProperties().every((property) => {
      const other = properties.get(property.escapedName);
      return (
        !!other &&
        sameShape(
          checker.getTypeOfSymbol(property),
          checker.getTypeOfSymbol(other),
        )
      );
    });
  }
  return sameShape(left, right);
}

function sameValue(checker: ts.TypeChecker, a: ts.Symbol, b: ts.Symbol) {
  const left = checker.getTypeOfSymbol(a);
  const right = checker.getTypeOfSymbol(b);
  if (!equivalent(checker, left, right)) return false;
  if (!(left.flags & ts.TypeFlags.Object)) return true;

  // Object properties may widen to string or number without an `as const`.
  const memberType = (member: ts.Symbol) => {
    const node = member.valueDeclaration;
    return node && ts.isPropertyAssignment(node)
      ? checker.getTypeAtLocation(node.initializer)
      : checker.getTypeOfSymbol(member);
  };

  const keys = left.getProperties();
  return (
    keys.length === right.getProperties().length &&
    keys.every((key) => {
      const other = right.getProperty(key.name);
      return other && equivalent(checker, memberType(key), memberType(other));
    })
  );
}

/** Compare both modules in a single TypeScript program without emitting files. */
export function checkDataContracts(
  previous: string,
  candidate: string,
  directory: string,
): void {
  const project = new Project({
    compilerOptions: {
      strict: true,
      exactOptionalPropertyTypes: true,
      target: ts.ScriptTarget.ESNext,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      moduleDetection: ts.ModuleDetectionKind.Force,
      lib: ['lib.esnext.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
      types: [],
      skipLibCheck: true,
      noEmit: true,
    },
  });

  const create = (role: string, content: string) =>
    project.createSourceFile(
      path.resolve(directory, `${role}.data-contracts.ts`),
      content,
      { overwrite: true },
    );
  const before = create('previous', previous);
  const after = create('candidate', candidate);
  const error = project
    .getPreEmitDiagnostics()
    .find((d) => d.getCategory() === ts.DiagnosticCategory.Error);
  if (error) {
    const file = error.getSourceFile()?.getBaseName() ?? 'data-contracts.ts';
    const message = ts.flattenDiagnosticMessageText(
      error.compilerObject.messageText,
      ' ',
    );
    throw new Error(
      `Invalid ${file} (TS${error.getCode()}): ${message.slice(0, 240)}`,
    );
  }

  const oldConst = normalizeConstEnums(before);
  const newConst = normalizeConstEnums(after);
  const checker = project.getTypeChecker().compilerObject;
  const oldExports = readExports(before, checker);
  const newExports = readExports(after, checker);
  const issues: string[] = [];

  for (const [kind, oldSymbols, newSymbols, matches] of [
    ['type', oldExports.types, newExports.types, sameType],
    ['value', oldExports.values, newExports.values, sameValue],
  ] as const) {
    for (const [name, oldSymbol] of oldSymbols) {
      const newSymbol = newSymbols.get(name);
      if (!newSymbol) {
        issues.push(`missing ${kind} ${name}`);
      } else if (
        (kind === 'value' &&
          oldConst.has(oldSymbol.name) !== newConst.has(newSymbol.name)) ||
        !matches(checker, oldSymbol, newSymbol)
      ) {
        issues.push(`changed ${kind} ${name}`);
      }
    }
    for (const name of newSymbols.keys()) {
      if (!oldSymbols.has(name)) issues.push(`unexpected ${kind} ${name}`);
    }
  }

  if (issues.length) {
    const summary = issues.slice(0, 6).join(', ');
    const more = issues.length > 6 ? ` (+${issues.length - 6} more)` : '';
    throw new Error(`Incompatible data-contracts.ts: ${summary}${more}`);
  }
}
