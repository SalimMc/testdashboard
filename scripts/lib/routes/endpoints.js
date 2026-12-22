/**
 * @file API endpoints declared in code, found with regular expressions (no parsing, no execution).
 *
 * Supported declarations:
 *   Express / Koa / Fastify / Hono  app.get('/path', …), router.post("/path", …)
 *   Flask                           @app.route('/path', methods=['POST']), @bp.get('/path')
 *   FastAPI                         @app.get('/path'), @router.post("/path")
 *   Django                          path('route/', view) in urls.py
 *   Spring                          @GetMapping("/path"), @RequestMapping(value = "/path")
 *   Ktor                            get("/path") { … } inside routing { }
 *   Laravel                         Route::get('/path', …)
 */

/** Source files worth scanning. */
export const ENDPOINT_FILE = /\.(js|mjs|cjs|ts|py|java|kt|php)$/;

/**
 * Patterns: `re` must capture the HTTP method (or null for "ANY") and the path, `file` restricts the files.
 * @type {{re: RegExp, file: RegExp, method: (m: RegExpExecArray) => string, path: (m: RegExpExecArray) => string}[]}
 */
const PATTERNS = [
  { file: /\.(m|c)?[jt]s$/, re: /\b(?:app|router|server|api|routes?)\.(get|post|put|patch|delete|all)\(\s*(['"`])(\/[^'"`]*)\2/g, method: (m) => m[1], path: (m) => m[3] },
  { file: /\.py$/, re: /@\w+\.(get|post|put|patch|delete)\(\s*(['"])([^'"]*)\2/g, method: (m) => m[1], path: (m) => m[3] },
  { file: /\.py$/, re: /@\w+\.route\(\s*(['"])([^'"]*)\1(?:[^)]*methods\s*=\s*\[\s*['"](\w+))?/g, method: (m) => m[3] || 'GET', path: (m) => m[2] },
  { file: /(^|\/)urls\.py$/, re: /\b(?:re_)?path\(\s*r?(['"])([^'"]*)\1/g, method: () => 'ANY', path: (m) => `/${m[2]}` },
  { file: /\.(java|kt)$/, re: /@(Get|Post|Put|Patch|Delete|Request)Mapping\(\s*(?:value\s*=\s*|path\s*=\s*)?"([^"]*)"/g, method: (m) => (m[1] === 'Request' ? 'ANY' : m[1]), path: (m) => m[2] },
  { file: /\.kt$/, re: /^\s*(get|post|put|patch|delete)\(\s*"(\/[^"]*)"\s*\)\s*\{/gm, method: (m) => m[1], path: (m) => m[2] },
  { file: /\.php$/, re: /Route::(get|post|put|patch|delete|any)\(\s*(['"])([^'"]*)\2/g, method: (m) => m[1], path: (m) => m[3] },
];

/**
 * Line number (1-based) of a character index.
 * @param {string} text - Source text.
 * @param {number} index - Character index.
 * @returns {number} The line number.
 */
function lineAt(text, index) {
  let line = 1;
  for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) line++;
  return line;
}

/**
 * Finds the endpoints declared in one source file.
 * @param {string} file - Repository-relative path (decides which patterns apply).
 * @param {string} text - File content.
 * @returns {{method: string, path: string, file: string, line: number}[]} Endpoints in file order.
 */
export function endpointsFromSource(file, text) {
  const out = [];
  for (const p of PATTERNS) {
    if (!p.file.test(file)) continue;
    for (const m of text.matchAll(p.re)) {
      out.push({ method: p.method(m).toUpperCase(), path: p.path(m) || '/', file, line: lineAt(text, m.index) });
    }
  }
  return out.sort((a, b) => a.line - b.line);
}
