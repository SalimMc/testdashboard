/**
 * @file The "Profile" page of a group made from an account (a person or an organization): who they are, next to their
 * repositories. The dashboard of a person is about them, so their own work replaces the list of contributors.
 */

import { createUserContext } from './context.js';
import { runSections } from '../analyzers/index.js';
import { PROFILE_SECTIONS, profileSectionsFor, sectionInfo } from '../../site/js/shared/sections.js';
import { accountOf } from '../../site/js/shared/targets.js';

/**
 * Runs the profile sections of the account. An account that cannot be read gives one section with the error: the
 * repositories are still shown.
 * @param {object} config - Normalized config with a group target.
 * @param {object} group - Group context.
 * @param {(m: string) => void} log - Logger.
 * @returns {Promise<{sections: object[], person: string | null}>} Section entries with `tab: 'profile'` (none for a group that is
 *   not about an account), and the login of the account when it is a person.
 */
export async function runProfile(config, group, log) {
  const login = accountOf(config.target, config.settings);
  const chosen = config.profileSections || PROFILE_SECTIONS;
  if (!login) return { sections: [], person: null };
  const onPage = (sections) => sections.map((s) => ({ ...s, tab: 'profile' }));
  let user;
  try {
    user = await group.gh.rest(`/users/${login}`);
  } catch (err) {
    log(`Profile of @${login}: ${err.message}`);
    return { sections: chosen.length ? onPage([{ id: 'profile', title: sectionInfo('profile').title, error: err.message }]) : [], person: null };
  }
  const ids = profileSectionsFor(user.type).filter((id) => chosen.includes(id));
  log(`Profile of @${login}: ${ids.join(', ') || 'no section'}`);
  const ctx = { ...createUserContext({ config, gh: group.gh, user }), group };
  return { sections: onPage(await runSections(ids, ctx, null, log)), person: user.type === 'User' ? user.login : null };
}
