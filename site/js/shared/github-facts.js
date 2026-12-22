/**
 * @file The GitHub facts the setup page needs, in the form shared by its two sources: the build, which writes the
 * ones it has read in data.json (`known`), and the browser, which reads the others (js/setup/probe.js).
 */

import { isGroupCandidate } from './targets.js';

/**
 * Key of a fact.
 * @param {'account'|'repos'|'repo'|'detection'} fact - Account facts, its repositories, repository facts, or
 *   detected project type.
 * @param {string} name - Login or "owner/name".
 * @returns {string} Key, the same whatever the case of the name.
 */
export const factKey = (fact, name) => `${fact}:${name.toLowerCase()}`;

/**
 * Facts about a user or organization.
 * @param {object} user - GET /users/{login} response.
 * @returns {{login: string, type: string}} Facts; `type` is "User" or "Organization".
 */
export const accountFacts = (user) => ({ login: user.login, type: user.type });

/**
 * Facts about a repository.
 * @param {object} r - Repository from the API.
 * @returns {{repo: string, description: string | null, language: string | null, pushed: string}} Facts.
 */
export const repoFacts = (r) => ({ repo: r.full_name, description: r.description, language: r.language, pushed: r.pushed_at });

/**
 * API path of the repositories of an account, most recently pushed first (the first 100).
 * @param {string} login - GitHub login.
 * @returns {string} Path.
 */
export const reposPath = (login) => `/users/${login}/repos?type=owner&sort=pushed&per_page=100`;

/**
 * Facts about the repositories that a group made from an account would contain.
 * @param {object[]} repos - GET reposPath() response.
 * @returns {object[]} Facts of each (repoFacts()).
 */
export const groupFacts = (repos) => repos.filter(isGroupCandidate).map(repoFacts);
