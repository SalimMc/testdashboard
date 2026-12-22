/**
 * @file "Versions & dependencies" section, for what people install: packages, command-line tools, plugins, desktop apps.
 *
 * Output:
 *   { manifests: [{ path, name, version, license, commands: [text], permissions: [text], dependencies: [{ name, version, dev }] }]
 *       (see scripts/lib/manifests.js; shallowest first, 10 at most),
 *     versions: [{ tag, name, time: unix, prerelease, downloads: number | null, url }] (latest first, 100 at most; GitHub
 *       releases, or the tags when there is none), releases: boolean (whether they are releases), total: number,
 *     downloads: number, medianDays: number | null (between two versions), waiting: number (commits since the latest one) }
 */

import { isManifest, readManifest } from '../../lib/manifests.js';
import { unix } from '../../lib/time.js';
import { median } from '../../../site/js/shared/item-stats.js';

const LISTED = 100;
const MANIFESTS = 10;
const DEPTH = 3;

/**
 * Versions of the project, from its releases or else its tags.
 * @param {object[]} releases - API releases.
 * @param {{tag: string, time: number}[]} tags - Tags of the clone.
 * @param {string} repo - "owner/name".
 * @returns {object[]} Versions, latest first.
 */
export function versionsOf(releases, tags, repo) {
  const published = releases.filter((r) => r.published_at && !r.draft).map((r) => ({
    tag: r.tag_name, name: r.name || r.tag_name, time: unix(r.published_at), prerelease: Boolean(r.prerelease),
    downloads: (r.assets || []).reduce((n, a) => n + (a.download_count || 0), 0), url: r.html_url,
  }));
  const tagged = tags.map(({ tag, time }) => ({ tag, name: tag, time, prerelease: false, downloads: null, url: `https://github.com/${repo}/releases/tag/${encodeURIComponent(tag)}` }));
  return (published.length ? published : tagged).sort((a, b) => b.time - a.time);
}

/**
 * Builds the section.
 * @param {object} ctx - Repository context.
 * @returns {Promise<object>} The section data described above.
 */
export async function analyze(ctx) {
  const releases = await ctx.gh.rest(`/repos/${ctx.repo}/releases?per_page=100`, { all: true, maxItems: 300 });
  const versions = versionsOf(releases, ctx.tags(), ctx.repo);
  const depth = (p) => p.split('/').length;
  const manifests = ctx.ownFiles().filter((p) => isManifest(p) && depth(p) <= DEPTH).sort((a, b) => depth(a) - depth(b) || a.localeCompare(b))
    .map((path) => ({ path, ...readManifest(path, ctx.readText(path) || '') })).filter((m) => m.name || m.dependencies?.length).slice(0, MANIFESTS);
  const gaps = versions.slice(1).map((v, i) => (versions[i].time - v.time) / 86400);
  const between = median(gaps);
  return {
    manifests, versions: versions.slice(0, LISTED), releases: releases.length > 0, total: versions.length,
    downloads: versions.reduce((n, v) => n + (v.downloads || 0), 0), medianDays: between == null ? null : Math.round(between * 10) / 10,
    waiting: versions.length ? (await ctx.commits()).filter((c) => !c.merge && c.time > versions[0].time).length : 0,
  };
}
