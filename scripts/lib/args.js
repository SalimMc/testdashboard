/**
 * @file Command-line options of scripts/build.js, with environment fallbacks for GitHub Actions.
 *
 *   --config <file>      config file (default: $CONFIG_PATH or dashboard.config.json)
 *   --out <dir>          output folder, published to Pages (default: dist)
 *   --work <dir>         working folder for clones (default: .work)
 *   --host-repo <o/n>    repository hosting the dashboard (default: $GITHUB_REPOSITORY)
 *   --host-branch <b>    its branch, used by the setup page's "create file" link (default: $HOST_BRANCH, $GITHUB_REF_NAME or main)
 *   --history <file>     history.json to read and update with today's snapshot (default: none, no history kept)
 * The token is read from $GITHUB_TOKEN only, never from the command line (it would show in process lists).
 */

import { CONFIG_FILE } from '../../site/js/shared/config.js';

const FLAGS = { '--config': 'config', '--out': 'out', '--work': 'work', '--host-repo': 'hostRepo', '--host-branch': 'hostBranch', '--history': 'history' };

/**
 * Parses the options.
 * @param {string[]} argv - Arguments after the script name.
 * @param {Record<string, string | undefined>} env - Environment variables.
 * @returns {{config: string, out: string, work: string, hostRepo: string | null, hostBranch: string, history: string | null,
 *   token: string | null}} Options.
 */
export function parseArgs(argv, env) {
  const opts = {
    config: env.CONFIG_PATH || CONFIG_FILE,
    out: 'dist',
    work: '.work',
    hostRepo: env.GITHUB_REPOSITORY || null,
    hostBranch: env.HOST_BRANCH || env.GITHUB_REF_NAME || 'main',
    history: null,
    token: env.GITHUB_TOKEN || null,
  };
  for (let i = 0; i < argv.length; i++) {
    const key = FLAGS[argv[i]];
    if (!key) throw new Error(`Unknown option ${argv[i]}. Options: ${Object.keys(FLAGS).join(', ')}`);
    const value = argv[++i];
    if (value === undefined) throw new Error(`Missing value after ${argv[i - 1]}`);
    opts[key] = value;
  }
  return opts;
}
