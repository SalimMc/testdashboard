/**
 * @file Entry point of the build, run by the reusable workflow (and locally with `npm run build`).
 *
 *   1. Copy site/ to the output folder.
 *   2. Read the config of the dashboard repository: the newest file of dashboard-configs/, otherwise
 *      dashboard.config.json (scripts/lib/output.js).
 *      - missing or blank   -> data.json says "not configured": the site shows the setup page.
 *      - invalid            -> same, with the error messages, so the person can fix the file.
 *      - valid              -> build the dashboard data (scripts/lib/dashboard.js).
 *   3. Write data.json, and with --history the updated history.json (snapshots of the Trends section, achievements).
 * Errors are reported as GitHub Actions annotations (::error::) and on the published page; the job still
 * succeeds so that the page explaining the problem gets deployed.
 *
 * Options: see scripts/lib/args.js.
 */

import path from 'node:path';
import { parseArgs } from './lib/args.js';
import { buildDashboard } from './lib/dashboard.js';
import { channelsToKeep } from './lib/music.js';
import { copySite, engineVersion, findConfigFile, readConfigFile, writeData } from './lib/output.js';
import { nextHistory, readHistoryFile, writeHistoryFile } from './lib/snapshots.js';
import { normalizeConfig } from '../site/js/shared/config.js';

/**
 * Prints an error as a GitHub Actions annotation (plain text elsewhere).
 * @param {string} message - Error message.
 * @returns {void}
 */
function annotate(message) {
  console.log(process.env.GITHUB_ACTIONS ? `::error title=Dashboard::${message.replace(/\n/g, '%0A')}` : `Error: ${message}`);
}

/**
 * Runs the build.
 * @returns {Promise<void>} Resolves when data.json is written.
 */
async function main() {
  const opts = parseArgs(process.argv.slice(2), process.env);
  const engine = engineVersion();
  const host = { repo: opts.hostRepo, branch: opts.hostBranch };
  copySite(opts.out);

  const configPath = findConfigFile(opts.config);
  const configFile = path.relative(path.dirname(opts.config), configPath).split(path.sep).join('/');
  const file = readConfigFile(configPath);
  if (file.state === 'missing') {
    writeData(opts.out, { configured: false, engine, host, errors: [] });
    console.log(`No ${opts.config}: published the setup page.`);
    return;
  }
  console.log(`Config: ${configFile}`);
  const { ok, errors, config } = file.state === 'ok' ? normalizeConfig(file.value) : { ok: false, errors: [file.error] };
  if (!ok) {
    errors.forEach(annotate);
    writeData(opts.out, { configured: false, engine, host, configFile, errors });
    return;
  }
  const history = readHistoryFile(opts.history, config.target);
  const data = await buildDashboard(config, { token: opts.token, workDir: opts.work, host, engine, history, log: console.log });
  const next = data.fatal ? null : nextHistory(history, data.sections, channelsToKeep(data.channels, data.music));
  if (opts.history && next) {
    writeHistoryFile(opts.history, data.target, next);
    console.log(`History: ${next.snapshots.length} snapshots (${history.snapshots.length} before this build), ${Object.keys(next.achievements?.days || {}).length} levels reached`);
  }
  if (data.fatal) annotate(data.fatal);
  for (const s of data.sections || []) if (s.error) annotate(`Section "${s.id}" failed: ${s.error}`);
  console.log(`Wrote ${writeData(opts.out, { ...data, configFile })}`);
}

main().catch((err) => {
  annotate(err.stack || err.message);
  process.exit(1);
});
