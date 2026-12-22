/**
 * @file Discord servers, through one of their invitations: members, and how many are online.
 */

/** @type {import('./index.js').Reader} */
export const discord = {
  every: 10,
  async read(id, get) {
    const { guild, approximate_member_count: members, approximate_presence_count: online } = await get(`https://discord.com/api/v10/invites/${id}?with_counts=true`);
    const picture = guild?.icon ? `https://cdn.discordapp.com/icons/${encodeURIComponent(guild.id)}/${encodeURIComponent(guild.icon)}.png?size=128` : undefined;
    return { name: guild?.name || id, picture, counts: { members, online }, lines: [] };
  },
};
