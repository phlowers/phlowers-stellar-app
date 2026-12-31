/**
 * PreToolUse hook: refuses edits that ADD Tailwind utility classes to an HTML template.
 * Rule: .github/copilot-instructions.md ("Styling") and .github/instructions/scss.instructions.md.
 *
 * - Only classes added by the edit are checked: a class is reported when the edit makes it appear more often than
 *   before. For an edit on an existing file, "before" and "after" are the whole file with and without the edit, so a
 *   fragment edit (e.g. `old_str` = `my-block`, `new_str` = `my-block gap-2`) is judged in its real `class="..."`
 *   attribute. For an `apply_patch` (file content unavailable), the `-` lines are compared with the `+` lines.
 * - Variants (`md:`, `hover:`, `[&>*]:`) are split outside brackets and parentheses only, so a colon inside an
 *   arbitrary value (`w-[length:10px]`) or an arbitrary property (`[grid-area:c]`) is handled correctly.
 * - Not blocked: PrimeNG `styleClass`, the typography utilities `text-<xl|l|m|s|xs>-<400|600>` and `heading-*`,
 *   and `sr-only`.
 * - Fail-open: any unexpected error lets the tool call through (a crashing command hook would deny every edit).
 */
const fs = require('node:fs');
const path = require('node:path');

const HTML_FILE = /\.html$/i;

const KEYWORDS =
  'auto|full|screen|min|max|fit|none|start|end|center|between|around|evenly|stretch|baseline|flex-start|flex-end';

/** Tailwind utilities that cannot be a BEM class of this project (after variants, `!` and `-` prefix removal). */
const TAILWIND_PATTERNS = [
  /^(?:container|truncate|grow|shrink|italic|uppercase|lowercase|capitalize|underline|overline|line-through|no-underline|visible|invisible|hidden|block|inline|inline-block|relative|absolute|fixed|sticky|static|contents)$/,
  /^(?:inline-)?(?:flex|grid)(?:-(?:row|col|wrap|nowrap|1|auto|none|grow|shrink|row-reverse|col-reverse|wrap-reverse))?$/,
  new RegExp(
    String.raw`^(?:m|mx|my|mt|mr|mb|ml|ms|me|p|px|py|pt|pr|pb|pl|ps|pe|gap|gap-x|gap-y|space-x|space-y|w|h|size|min-w|max-w|min-h|max-h|top|left|right|bottom|inset|inset-x|inset-y|basis|z|order|col-span|row-span|col-start|col-end|grid-cols|grid-rows|line-clamp|opacity|duration|delay|rotate|scale|translate-x|translate-y|leading|tracking|indent|aspect)-(?:\d+(?:\.\d+)?|\d+/\d+|px|${KEYWORDS})$`
  ),
  new RegExp(String.raw`^(?:items|justify|content|self|place-items|place-content|place-self)-(?:${KEYWORDS})$`),
  /^overflow(?:-[xy])?-(?:auto|hidden|visible|scroll|clip)$/,
  /^text-(?:xs|sm|base|lg|xl|[2-9]xl|left|center|right|justify|start|end|ellipsis|clip|wrap|nowrap|balance|pretty|white|black|transparent|current|[a-z-]+-\d{2,3})$/,
  /^font-(?:thin|extralight|light|normal|medium|semibold|bold|extrabold|black|sans|serif|mono|\d+)$/,
  /^(?:bg|border|ring|outline|fill|stroke|divide|from|via|to|decoration|accent|caret|placeholder|shadow)-(?:[a-z-]+-\d{2,3}|white|black|transparent|current|inherit)$/,
  /^rounded(?:-(?:none|sm|md|lg|xl|[2-9]xl|full|[trbl]{1,2}(?:-(?:none|sm|md|lg|xl|full))?))?$/,
  /^shadow(?:-(?:sm|md|lg|xl|2xl|inner|none))?$/,
  /^border(?:-[trblxy])?(?:-(?:\d+|solid|dashed|dotted|none))?$/,
  /^cursor-[a-z-]+$/,
  /^whitespace-(?:normal|nowrap|pre|pre-line|pre-wrap|break-spaces)$/,
  /^break-(?:normal|words|all|keep)$/,
  /^object-(?:contain|cover|fill|none|scale-down|center)$/,
  /^pointer-events-(?:none|auto)$/,
  /^select-(?:none|text|all|auto)$/,
  /^transition(?:-(?:none|all|colors|opacity|shadow|transform))?$/,
  /^animate-(?:spin|ping|pulse|bounce|none)$/,
  /^list-(?:none|disc|decimal|inside|outside)$/,
  /^align-(?:baseline|top|middle|bottom|text-top|text-bottom|sub|super)$/,
  /^float-(?:left|right|none|start|end)$/,
  /^clear-(?:left|right|both|none|start|end)$/,
  /^resize(?:-(?:none|x|y))?$/,
  // Arbitrary value (`w-[10px]`, `bg-[color:var(--x)]`, `w-(length:--x)`) and arbitrary property (`[grid-area:c]`)
  /^[a-z-]+-(?:\[.+\]|\(.+\))$/,
  /^\[[a-z-]+:.+\]$/i
];

const ALLOWED_TYPOGRAPHY = /^(?:text-(?:xl|l|m|s|xs)-(?:400|600)|heading-[\w-]+)$/;

/** Utility of a class token: what follows the last variant separator (`:`) found outside `[]` and `()`. */
function stripVariants(token) {
  let depth = 0;
  let start = 0;
  for (let i = 0; i < token.length; i++) {
    const char = token[i];
    if (char === '[' || char === '(') depth++;
    else if (char === ']' || char === ')') depth = Math.max(0, depth - 1);
    else if (char === ':' && depth === 0) start = i + 1;
  }
  return token.slice(start);
}

/** True when the class (variants like `md:` or `hover:` allowed) is a Tailwind utility. */
function isTailwindClass(token) {
  const base = stripVariants(token).replace(/^!/, '').replace(/!$/, '').replace(/^-/, '');
  if (!base || ALLOWED_TYPOGRAPHY.test(base)) return false;
  return TAILWIND_PATTERNS.some((pattern) => pattern.test(base));
}

/** Occurrences of each class written in `class="..."`, `[class]="..."` / `[ngClass]="..."` (quoted strings) and `[class.name]`. */
function extractClasses(text) {
  const classes = new Map();
  const add = (value) => {
    for (const token of value.replaceAll(/\{\{.*?\}\}/g, ' ').split(/\s+/)) {
      if (token) classes.set(token, (classes.get(token) ?? 0) + 1);
    }
  };
  for (const match of text.matchAll(/(?<![\w-])class\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    add(match[1] ?? match[2] ?? '');
  }
  for (const match of text.matchAll(/\[(?:class|ngClass)\]\s*=\s*"([^"]*)"/g)) {
    for (const quoted of match[1].matchAll(/'([^']*)'/g)) add(quoted[1]);
  }
  for (const match of text.matchAll(/\[class\.([\w:!\-./[\]]+)\]/g)) add(match[1]);
  return classes;
}

/** Splits an `apply_patch` payload into the added and removed lines of each file. */
function editsByPatchFile(patch) {
  const files = new Map();
  let current = null;
  for (const line of patch.split('\n')) {
    const header = /^\*\*\* (?:Add|Update) File: (.+)$/.exec(line);
    if (header) {
      current = { path: header[1].trim(), added: [], removed: [] };
      files.set(current.path, current);
    } else if (current && line.startsWith('+') && !line.startsWith('+++')) {
      current.added.push(line.slice(1));
    } else if (current && line.startsWith('-') && !line.startsWith('---')) {
      current.removed.push(line.slice(1));
    }
  }
  return [...files.values()].map(({ path, added, removed }) => ({
    path,
    added: added.join('\n'),
    removed: removed.join('\n')
  }));
}

function safeParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const PATCH_MARKER = '*** Begin Patch';

/** Edits of the tool call: file path, text written and text replaced (empty for a creation). */
function collectEdits(toolInput) {
  // A raw `apply_patch` payload is not JSON: recognize it before any decoding
  if (typeof toolInput === 'string' && toolInput.includes(PATCH_MARKER)) return editsByPatchFile(toolInput);

  const input = typeof toolInput === 'string' ? safeParse(toolInput) : toolInput;
  if (!input || typeof input !== 'object') return [];

  const patch = Object.values(input).find((value) => typeof value === 'string' && value.includes(PATCH_MARKER));
  if (patch) return editsByPatchFile(patch);

  const filePath = input.path ?? input.filePath ?? input.file_path;
  if (typeof filePath !== 'string') return [];
  const removed = [];
  const added = [];
  for (const [key, value] of Object.entries(input)) {
    if (typeof value !== 'string' || /^(?:path|filePath|file_path)$/.test(key)) continue;
    (/^old/i.test(key) ? removed : added).push(value);
  }
  return [{ path: filePath, added: added.join('\n'), removed: removed.join('\n'), fromFile: true }];
}

/** Current content of the file, or null when it does not exist or cannot be read (creation, unexpected error). */
function readFileOrNull(filePath, cwd) {
  try {
    return fs.readFileSync(path.resolve(cwd, filePath), 'utf8');
  } catch {
    return null;
  }
}

/**
 * Texts to compare for an edit: `[before, after]`. When the target file is readable, they are the whole file without
 * and with the edit, so that a class-value fragment is judged in its complete attribute. Otherwise they are the
 * removed and the written text.
 */
function beforeAndAfter({ path: filePath, added, removed, fromFile }, cwd) {
  const content = fromFile ? readFileOrNull(filePath, cwd) : null;
  if (content === null) return [removed, added];
  if (!removed) return [content, added];
  return content.includes(removed) ? [content, content.replace(removed, () => added)] : [removed, added];
}

function findAddedTailwind(edits, cwd) {
  const found = [];
  for (const edit of edits) {
    if (!HTML_FILE.test(edit.path)) continue;
    const [before, after] = beforeAndAfter(edit, cwd);
    const existing = extractClasses(before);
    for (const [token, count] of extractClasses(after)) {
      if (count > (existing.get(token) ?? 0) && isTailwindClass(token)) found.push({ path: edit.path, token });
    }
  }
  return found;
}

function deny(found) {
  const list = found.map(({ path, token }) => `"${token}" (${path})`).join(', ');
  const reason =
    `Tailwind utility classes are forbidden in templates: ${list}. ` +
    'Give the element a BEM class and write plain CSS in the component SCSS file ' +
    '(see .github/instructions/scss.instructions.md). ' +
    'Allowed: PrimeNG `styleClass`, typography utilities (`text-l-600`, `heading-*`) and `sr-only`.';
  process.stdout.write(
    JSON.stringify({
      permissionDecision: 'deny',
      permissionDecisionReason: reason,
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: reason
      }
    })
  );
}

try {
  const event = JSON.parse(fs.readFileSync(0, 'utf8'));
  const found = findAddedTailwind(collectEdits(event.tool_input ?? event.toolArgs), event.cwd ?? process.cwd());
  if (found.length > 0) deny(found);
  else process.stdout.write('{}');
} catch {
  process.stdout.write('{}');
}
