/**
 * @file Test helper: creates temporary git repositories with dated commits by given authors.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Creates an empty git repository in a temporary folder.
 * @returns {{dir: string, commit: (name: string, email: string, date: string, files: Record<string, string>) => void}}
 *   Its folder, and a function committing files (path -> content) as an author at an ISO date.
 */
export function createGitRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'repo-'));
  execFileSync('git', ['-C', dir, 'init', '-q', '-b', 'main'], { stdio: 'pipe' });
  const commit = (name, email, date, files) => {
    for (const [file, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
      fs.writeFileSync(path.join(dir, file), text);
    }
    execFileSync('git', ['-C', dir, 'add', '-A'], { stdio: 'pipe' });
    execFileSync('git', ['-C', dir, '-c', `user.name=${name}`, '-c', `user.email=${email}`, 'commit', '-q', '-m', `add ${Object.keys(files)[0]}`],
      { env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } });
  };
  return { dir, commit };
}
