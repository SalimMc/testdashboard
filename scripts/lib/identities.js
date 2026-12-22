/**
 * @file Identities: turns git authors (name + email) into GitHub logins and keeps one record per person.
 *
 * Git only records a name and an email. GitHub links commits to accounts, so the commit list of the API
 * teaches us email -> login and name -> login. GitHub "noreply" emails carry the login themselves. What one commit
 * teaches serves for the others (learnGit()), and the repositories of a group share one registry: somebody linked in
 * one repository is recognized in all of them. Authors GitHub cannot link keep their git name as identifier.
 */

/** Emails of machines rather than people: the same one can belong to several persons. */
const SHARED_EMAIL = /@(localhost|example\.\w+|[^@]*\.local|[^@.]+)$|^$/;

const NOREPLY = /^(?:\d+\+)?([A-Za-z0-9-]+)@users\.noreply\.github\.com$/i;

/**
 * Whether a login belongs to a bot account (GitHub Apps, Dependabot, Renovate…).
 * @param {string} login - GitHub login or git name.
 * @returns {boolean} True for bots.
 */
export function isBot(login) {
  return /\[bot\]$|^(dependabot|renovate|github-actions|greenkeeper|snyk-bot|codecov)\b|-bot$/i.test(login);
}

/**
 * Name written the same way whatever the case, the accents and the spaces.
 * @param {string} name - Git author name.
 * @returns {string} Key.
 */
const nameKey = (name) => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Creates a resolver and person registry.
 * @returns {{learn: Function, learnGit: Function, loginOf: Function, resolve: Function, fromApiUser: Function,
 *   people: Record<string, object>, person: Function, teachers: (() => Promise<void>)[]}} The registry. `teachers` are the
 *   loaders of every repository sharing it, run before any author is resolved (context.js).
 */
export function createIdentities() {
  const byEmail = new Map();
  const byName = new Map();
  /** @type {Record<string, {login: string, name: string, avatar: string | null, url: string | null, bot: boolean}>} */
  const people = {};

  /**
   * Records (or completes) a person.
   * @param {string} login - Identifier (GitHub login, or git name for unlinked authors).
   * @param {{name?: string, avatar?: string | null, linked?: boolean, bot?: boolean}} [info] - Extra information.
   * @returns {string} The login.
   */
  function person(login, { name, avatar = null, linked = false, bot = false } = {}) {
    const p = people[login] || (people[login] = { login, name: name || login, avatar: null, url: null, bot: isBot(login) });
    if (bot || name?.endsWith('[bot]')) p.bot = true; // the account of an app can have another name, such as Copilot
    if (avatar && !p.avatar) p.avatar = avatar;
    if (linked && !p.url) p.url = `https://github.com/${login}`;
    if (name && p.name === login) p.name = name;
    return login;
  }

  /**
   * Learns identities from API objects: commits (author + commit.author) or users (login, avatar_url).
   * @param {object[]} apiCommits - Items of GET /repos/{repo}/commits.
   * @returns {void}
   */
  function learn(apiCommits) {
    for (const c of apiCommits) {
      const user = c.author;
      const gitAuthor = c.commit?.author;
      if (!user?.login || !gitAuthor) continue;
      byEmail.set(gitAuthor.email.toLowerCase(), user.login);
      if (!byName.has(nameKey(gitAuthor.name))) byName.set(nameKey(gitAuthor.name), user.login);
      person(user.login, { name: gitAuthor.name, avatar: user.avatar_url, linked: true, bot: user.type === 'Bot' });
    }
  }

  /**
   * Login of a git author, when something learned so far tells it.
   * @param {string} name - Git author name.
   * @param {string} email - Git author email.
   * @returns {string | undefined} The GitHub login.
   */
  function loginOf(name, email) {
    const mail = (email || '').toLowerCase();
    return byEmail.get(mail) || NOREPLY.exec(mail)?.[1] || byName.get(nameKey(name)) || (people[name]?.url ? name : undefined);
  }

  /**
   * Learns from the commits themselves: the name and the email of a commit whose author is known are theirs too.
   * @param {{name: string, email: string}[]} commits - Parsed commits.
   * @returns {void}
   */
  function learnGit(commits) {
    for (const c of [...commits, ...commits]) { // twice: an email learned last can explain the first commits
      const login = loginOf(c.name, c.email);
      if (!login) continue;
      const mail = c.email.toLowerCase();
      if (!SHARED_EMAIL.test(mail) && !byEmail.has(mail)) byEmail.set(mail, login);
      if (!byName.has(nameKey(c.name))) byName.set(nameKey(c.name), login);
    }
  }

  /**
   * Finds the identifier of a git author.
   * @param {string} name - Git author name.
   * @param {string} email - Git author email.
   * @returns {string} The GitHub login when known, otherwise the git name.
   */
  function resolve(name, email) {
    const login = loginOf(name, email);
    if (login) return person(login, { name, linked: true, avatar: `https://github.com/${login}.png?size=64` });
    return person(name, { name });
  }

  /**
   * Records a GitHub user seen in an API object (PR author, issue author…).
   * @param {{login: string, avatar_url?: string, type?: string} | null} user - API user object.
   * @returns {string | null} The login, or null for deleted accounts.
   */
  function fromApiUser(user) {
    return user?.login ? person(user.login, { avatar: user.avatar_url, linked: true, bot: user.type === 'Bot' }) : null;
  }

  return { learn, learnGit, loginOf, resolve, fromApiUser, people, person, teachers: [] };
}
