/**
 * @file "Gallery" section: the files of a repository that are not text: pictures, audio, scores, 3D models, fonts, and the
 * tables of a dataset.
 *
 * Output:
 *   { groups: [{ id: 'images' | 'audio' | 'scores' | 'models' | 'fonts' | 'tables', files: number, bytes: number, formats: [{ format, files }],
 *       items: [{ path, bytes, creator, created, lastModified, commits, rows?: number, columns?: [text], known?: number (columns in all) }] (latest changed first, 200 at most) }] }
 *   `rows` and `columns` are only known for text tables under 1 MB.
 */

import { historyOf } from '../../lib/history.js';

const LISTED = 200;
const COLUMNS = 12;
const TEXT_TABLE = /\.(csv|tsv)$/i;

const GROUPS = [
  ['images', /\.(png|jpe?g|gif|webp|svg|avif|bmp|psd|ai|sketch|fig|xd|xcf)$/i], ['audio', /\.(mp3|m4a|wav|flac|ogg|opus|aiff?)$/i],
  ['scores', /\.(mid|midi|mscz|mscx|musicxml|mxl|ly|gp[345x]?)$/i], ['models', /\.(stl|3mf|obj|step|stp|scad|f3d|fcstd|sldprt|sldasm|blend|gltf|glb|fbx|dxf|dwg)$/i],
  ['fonts', /\.(ttf|otf|woff2?|glyphs|sfd)$/i], ['tables', /\.(csv|tsv|parquet|feather|arrow|jsonl|ndjson|geojson|xlsx?|ods)$/i],
];

/**
 * Size and columns of a text table.
 * @param {string} text - CSV or TSV.
 * @returns {{rows: number, columns: string[], known: number}} Rows without the header, the first column names, and how many there are.
 */
export function describeTable(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const head = lines[0] || '';
  const separator = ['\t', ';', ','].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  const columns = head.replace(/^﻿/, '').split(separator).map((c) => c.trim().replace(/^"|"$/g, '').slice(0, 60));
  return { rows: Math.max(0, lines.length - 1), columns: columns.slice(0, COLUMNS), known: columns.length };
}

/**
 * Builds the section.
 * @param {object} ctx - Repository context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const histories = await ctx.histories();
  const paths = ctx.ownFiles();
  const groups = GROUPS.map(([id, re]) => {
    const files = paths.filter((p) => re.test(p)).map((path) => ({ path, bytes: ctx.fileSize(path), ...historyOf(histories, path) }));
    const formats = new Map();
    for (const { path } of files) {
      const format = path.split('.').pop().toUpperCase();
      formats.set(format, (formats.get(format) || 0) + 1);
    }
    const items = files.sort((a, b) => (b.lastModified || 0) - (a.lastModified || 0) || a.path.localeCompare(b.path)).slice(0, LISTED).map((f) => {
      const text = TEXT_TABLE.test(f.path) ? ctx.readText(f.path) : null;
      return text == null ? f : { ...f, ...describeTable(text) };
    });
    return { id, files: files.length, bytes: files.reduce((n, f) => n + f.bytes, 0), formats: [...formats].map(([format, n]) => ({ format, files: n })).sort((a, b) => b.files - a.files), items };
  });
  return { groups: groups.filter((g) => g.files) };
}
