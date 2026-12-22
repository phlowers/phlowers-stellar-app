/**
 * PreToolUse hook: refuses edits that ADD Tailwind utility classes to an HTML template.
 * Rule: .github/copilot-instructions.md ("Styling") and .github/instructions/scss.instructions.md.
 *
 * - Only classes added by the edit are checked: those already present in the replaced text (`old_str`, or the `-` lines
 *   of an `apply_patch`) stay untouched.
 * - Not blocked: PrimeNG `styleClass`, the typography utilities `text-<xl|l|m|s|xs>-<400|600>` and `heading-*`,
 *   and `sr-only`.
 * - Fail-open: any unexpected error lets the tool call through (a crashing command hook would deny every edit).
 */
const fs = require('node:fs');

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
  /^[a-z-]+-\[.+\]$/
];

const ALLOWED_TYPOGRAPHY = /^(?:text-(?:xl|l|m|s|xs)-(?:400|600)|heading-[\w-]+)$/;

/** True when the class (variants like `md:` or `hover:` allowed) is a Tailwind utility. */
function isTailwindClass(token) {
  const base = token.split(':').pop().replace(/^!/, '').replace(/^-/, '');
  if (!base || ALLOWED_TYPOGRAPHY.test(base)) return false;
  return TAILWIND_PATTERNS.some((pattern) => pattern.test(base));
}

/** Classes written in `class="..."`, `[class]="..."` / `[ngClass]="..."` (quoted strings) and `[class.name]`. */
function extractClasses(text) {
  const classes = new Set();
  const add = (value) => {
    for (const token of value.replaceAll(/\{\{.*?\}\}/g, ' ').split(/\s+/)) {
      if (token) classes.add(token);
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

  const path = input.path ?? input.filePath ?? input.file_path;
  if (typeof path !== 'string') return [];
  let added = '';
  let removed = '';
  for (const [key, value] of Object.entries(input)) {
    if (typeof value !== 'string' || /^(?:path|filePath|file_path)$/.test(key)) continue;
    if (/^old/i.test(key)) removed += `\n${value}`;
    else added += `\n${value}`;
  }
  return [{ path, added, removed }];
}

function findAddedTailwind(edits) {
  const found = [];
  for (const { path, added, removed } of edits) {
    if (!HTML_FILE.test(path)) continue;
    const existing = extractClasses(removed);
    for (const token of extractClasses(added)) {
      if (!existing.has(token) && isTailwindClass(token)) found.push({ path, token });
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
  const found = findAddedTailwind(collectEdits(event.tool_input ?? event.toolArgs));
  if (found.length > 0) deny(found);
  else process.stdout.write('{}');
} catch {
  process.stdout.write('{}');
}
