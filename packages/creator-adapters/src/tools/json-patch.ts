// A small RFC 6901 (JSON Pointer) + RFC 6902 (JSON Patch) implementation for the shared tool core.
// LLMs already know JSON Patch, so one generic edit tool replaces a dozen bespoke add-node/connect
// tools. Atomic: ops apply to a clone, and any failing op throws before the caller's doc changes.
// Supports add/remove/replace/move/copy/test (all six RFC 6902 ops).

export type PatchOp =
  | { op: 'add' | 'replace' | 'test'; path: string; value: unknown }
  | { op: 'remove'; path: string }
  | { op: 'move' | 'copy'; from: string; path: string };

export class PatchError extends Error {
  constructor(
    message: string,
    readonly opIndex: number,
  ) {
    super(message);
    this.name = 'PatchError';
  }
}

type Container = Record<string, unknown> | unknown[];

// Patches come from LLMs. Writing through `__proto__` would swap an object's prototype: Ajv's
// `required` counts inherited keys but JSON.stringify drops them, so a doc could validate and then
// export broken. No scenario field uses these names, so refuse them outright.
const FORBIDDEN_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype']);

function parsePointer(pointer: string): string[] {
  if (pointer === '') return [];
  if (!pointer.startsWith('/')) throw new Error(`JSON Pointer must start with "/": ${pointer}`);
  const tokens = pointer
    .slice(1)
    .split('/')
    .map((t) => t.replace(/~1/g, '/').replace(/~0/g, '~'));
  const bad = tokens.find((t) => FORBIDDEN_SEGMENTS.has(t));
  if (bad) throw new Error(`path segment "${bad}" is not allowed`);
  return tokens;
}

function isContainer(v: unknown): v is Container {
  return typeof v === 'object' && v !== null;
}

// Array index token: "-" (append, add only) or a canonical non-negative integer.
function arrayIndex(arr: unknown[], token: string, forAdd: boolean): number {
  if (forAdd && token === '-') return arr.length;
  if (!/^(0|[1-9]\d*)$/.test(token)) throw new Error(`invalid array index "${token}"`);
  const i = Number(token);
  if (i > arr.length || (!forAdd && i === arr.length)) throw new Error(`index ${i} out of range`);
  return i;
}

function hasOwn(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

/** Read the value at a JSON Pointer. Throws if any segment is missing. */
export function getPointer(doc: unknown, pointer: string): unknown {
  let cur = doc;
  for (const token of parsePointer(pointer)) {
    if (Array.isArray(cur)) cur = cur[arrayIndex(cur, token, false)];
    else if (isContainer(cur) && hasOwn(cur, token)) cur = (cur as Record<string, unknown>)[token];
    else throw new Error(`path not found: ${pointer}`);
  }
  return cur;
}

function parentOf(doc: unknown, pointer: string): { parent: Container; key: string } {
  const tokens = parsePointer(pointer);
  if (tokens.length === 0) throw new Error('operation on the document root is not supported');
  const key = tokens.pop()!;
  const parent = getPointer(doc, tokens.length ? '/' + tokens.map(escape).join('/') : '');
  if (!isContainer(parent)) throw new Error(`parent of ${pointer} is not an object or array`);
  return { parent, key };
}

function escape(token: string): string {
  return token.replace(/~/g, '~0').replace(/\//g, '~1');
}

function add(doc: unknown, path: string, value: unknown): void {
  const { parent, key } = parentOf(doc, path);
  if (Array.isArray(parent)) parent.splice(arrayIndex(parent, key, true), 0, value);
  else parent[key] = value;
}

function remove(doc: unknown, path: string): unknown {
  const { parent, key } = parentOf(doc, path);
  if (Array.isArray(parent)) return parent.splice(arrayIndex(parent, key, false), 1)[0];
  if (!hasOwn(parent, key)) throw new Error(`path not found: ${path}`);
  const old = parent[key];
  delete parent[key];
  return old;
}

function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
}

function canonical(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canonical);
  if (isContainer(v)) {
    return Object.fromEntries(
      Object.keys(v)
        .sort()
        .map((k) => [k, canonical((v as Record<string, unknown>)[k])]),
    );
  }
  return v;
}

/**
 * Apply `ops` to a clone of `doc` and return the clone. Throws `PatchError` (naming the failing op)
 * and leaves `doc` untouched if any op fails.
 */
export function applyPatch<T>(doc: T, ops: PatchOp[]): T {
  const next = structuredClone(doc);
  ops.forEach((op, i) => {
    try {
      switch (op.op) {
        case 'add':
          add(next, op.path, structuredClone(op.value));
          break;
        case 'remove':
          remove(next, op.path);
          break;
        case 'replace':
          remove(next, op.path);
          add(next, op.path, structuredClone(op.value));
          break;
        case 'move': {
          if (op.path.startsWith(op.from + '/')) throw new Error('cannot move a value into itself');
          add(next, op.path, remove(next, op.from));
          break;
        }
        case 'copy':
          add(next, op.path, structuredClone(getPointer(next, op.from)));
          break;
        case 'test':
          if (!deepEqual(getPointer(next, op.path), op.value)) {
            throw new Error(`test failed at ${op.path}`);
          }
          break;
        default:
          throw new Error(`unsupported op "${(op as { op: unknown }).op}"`);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      throw new PatchError(`op ${i} (${op.op} ${op.path}): ${msg}`, i);
    }
  });
  return next;
}
