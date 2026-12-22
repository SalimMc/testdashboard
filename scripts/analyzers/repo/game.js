/**
 * @file "Game content" section: engine, scenes, scripts and assets.
 *
 * Scenes are engine scene files (Unity .unity, Godot .tscn/.scn, Unreal .umap) or, for code-first games,
 * classes extending a screen/scene/state class (libGDX Screen, Phaser Scene…) found by a regex scan.
 *
 * Output:
 *   { engine: string | null, scenes: [{ name, file, creator, created, lastModified, commits }],
 *     scripts: [{ language, files }], assets: [{ category, files, bytes }], totalAssetBytes }
 */

import { historyOf } from '../../lib/history.js';
import { languageOf } from '../../../site/js/shared/languages.js';

const SCENE_FILE = /\.(unity|tscn|scn|umap)$/;
const SCENE_CLASS = /\bclass\s+(\w+)\s*(?:extends|:)\s*(?:\w+\.)*(Screen|ScreenAdapter|Scene|State|GameState|Level)\b/;
const MAX_SCANNED = 1000;

/** Asset categories by extension. */
const ASSETS = [
  { category: 'Images', re: /\.(png|jpe?g|gif|bmp|tga|psd|aseprite|ase|svg|webp|exr|hdr)$/i },
  { category: 'Audio', re: /\.(wav|ogg|mp3|flac|aiff?|m4a)$/i },
  { category: '3D models', re: /\.(fbx|obj|blend|gltf|glb|dae|3ds|max|ma|mb)$/i },
  { category: 'Shaders', re: /\.(shader|glsl|hlsl|frag|vert|gdshader|shadergraph|compute)$/i },
  { category: 'Fonts', re: /\.(ttf|otf|fnt|woff2?)$/i },
  { category: 'Maps & levels', re: /\.(tmx|tsx|ldtk|level|map)$/i },
  { category: 'Animations', re: /\.(anim|controller|tres|spine|atlas)$/i },
  { category: 'Video', re: /\.(mp4|webm|mov|avi)$/i },
];

/**
 * Engine from the detection reasons and frameworks.
 * @param {object} detection - Detection result.
 * @returns {string | null} The engine or library name.
 */
export function engineOf(detection) {
  const reason = (detection?.reasons || []).find((r) => /Unity|Godot|Unreal/.test(r));
  if (reason) return reason.replace(/ project$/, '');
  return (detection?.frameworks || []).find((f) => ['libGDX', 'LWJGL', 'Pygame', 'Phaser', 'Bevy'].includes(f)) || null;
}

/**
 * Groups asset files by category.
 * @param {string[]} paths - Project paths.
 * @param {(path: string) => number} sizeOf - File size reader.
 * @returns {{category: string, files: number, bytes: number}[]} Categories with at least one file, biggest first.
 */
export function assetCategories(paths, sizeOf) {
  const out = ASSETS.map((a) => ({ category: a.category, files: 0, bytes: 0 }));
  for (const p of paths) {
    const i = ASSETS.findIndex((a) => a.re.test(p));
    if (i < 0) continue;
    out[i].files++;
    out[i].bytes += sizeOf(p);
  }
  return out.filter((a) => a.files).sort((a, b) => b.files - a.files);
}

/**
 * Builds the game section.
 * @param {object} ctx - Repository context.
 * @param {object} detection - Detection result.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx, detection) {
  const paths = ctx.ownFiles();
  const histories = await ctx.histories();
  const scenes = paths.filter((p) => SCENE_FILE.test(p))
    .map((file) => ({ name: file.slice(file.lastIndexOf('/') + 1).replace(SCENE_FILE, ''), file, ...historyOf(histories, file) }));
  if (!scenes.length) {
    for (const file of paths.filter((p) => /\.(java|kt|ts|js|py|cs|gd)$/.test(p)).slice(0, MAX_SCANNED)) {
      const m = SCENE_CLASS.exec(ctx.readText(file) || '');
      if (m) scenes.push({ name: m[1], file, ...historyOf(histories, file) });
    }
  }
  const scripts = new Map();
  for (const p of paths) {
    const lang = languageOf(p);
    if (lang) scripts.set(lang, (scripts.get(lang) || 0) + 1);
  }
  const assets = assetCategories(paths, ctx.fileSize);
  return {
    engine: engineOf(detection),
    scenes: scenes.sort((a, b) => a.name.localeCompare(b.name)).slice(0, 200),
    scripts: [...scripts].map(([language, files]) => ({ language, files })).sort((a, b) => b.files - a.files).slice(0, 8),
    assets,
    totalAssetBytes: assets.reduce((s, a) => s + a.bytes, 0),
  };
}
