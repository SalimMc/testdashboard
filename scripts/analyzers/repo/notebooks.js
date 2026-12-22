/**
 * @file "Notebooks" section: Jupyter notebooks and data files.
 *
 * Output:
 *   { notebooks: [{ path, cells, code, markdown, outputs, kernel, creator, created, lastModified, commits }],
 *     totals: { notebooks, cells, code, markdown },
 *     data: [{ format, files, bytes }] (CSV, Parquet, Excel, JSON in data folders…) }
 */

import { historyOf } from '../../lib/history.js';

const DATA_FORMATS = [
  { format: 'CSV / TSV', re: /\.(csv|tsv)$/i },
  { format: 'Parquet / Feather / Arrow', re: /\.(parquet|feather|arrow)$/i },
  { format: 'Excel', re: /\.(xlsx?|ods)$/i },
  { format: 'HDF5 / NetCDF', re: /\.(h5|hdf5|nc)$/i },
  { format: 'Pickles & models', re: /\.(pkl|pickle|joblib|pt|pth|onnx|ckpt|safetensors)$/i },
  { format: 'JSON data', re: /(^|\/)(data|datasets?)\/.*\.(json|jsonl|ndjson)$/i },
];

/**
 * Summarizes the cells of a notebook.
 * @param {string} text - Content of an .ipynb file (JSON).
 * @returns {{cells: number, code: number, markdown: number, outputs: number, kernel: string | null} | null} The summary, or null when the JSON is invalid.
 */
export function summarizeNotebook(text) {
  try {
    const nb = JSON.parse(text);
    const cells = Array.isArray(nb.cells) ? nb.cells : [];
    return {
      cells: cells.length,
      code: cells.filter((c) => c.cell_type === 'code').length,
      markdown: cells.filter((c) => c.cell_type === 'markdown').length,
      outputs: cells.reduce((n, c) => n + (Array.isArray(c.outputs) ? c.outputs.length : 0), 0),
      kernel: nb.metadata?.kernelspec?.display_name || nb.metadata?.language_info?.name || null,
    };
  } catch {
    return null;
  }
}

/**
 * Builds the notebooks section.
 * @param {object} ctx - Repository context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const paths = ctx.ownFiles();
  const histories = await ctx.histories();
  const notebooks = [];
  for (const path of paths.filter((p) => /\.ipynb$/.test(p)).slice(0, 300)) {
    const summary = summarizeNotebook(ctx.readText(path) || '') || { cells: 0, code: 0, markdown: 0, outputs: 0, kernel: null };
    notebooks.push({ path, ...summary, ...historyOf(histories, path) });
  }
  const sum = (key) => notebooks.reduce((n, nb) => n + nb[key], 0);
  const data = DATA_FORMATS.map((f) => {
    const files = paths.filter((p) => f.re.test(p));
    return { format: f.format, files: files.length, bytes: files.reduce((n, p) => n + ctx.fileSize(p), 0) };
  }).filter((f) => f.files);
  return {
    notebooks: notebooks.sort((a, b) => (b.lastModified || 0) - (a.lastModified || 0)),
    totals: { notebooks: notebooks.length, cells: sum('cells'), code: sum('code'), markdown: sum('markdown') },
    data,
  };
}
