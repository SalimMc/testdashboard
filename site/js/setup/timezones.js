/**
 * @file Search of time zones by city, region, country or offset ("lausanne", "japan", "utc+9").
 * Pure functions on the zones the browser knows; js/setup/timezone-field.js is the field.
 */

/** Countries and big cities that zone names do not contain, in English and in the local language. */
const ALIASES = {
  'Africa/Algiers': 'algeria algerie', 'Africa/Cairo': 'egypt egypte', 'Africa/Casablanca': 'morocco maroc rabat', 'Africa/Johannesburg': 'south africa',
  'Africa/Lagos': 'nigeria', 'Africa/Nairobi': 'kenya', 'Africa/Tunis': 'tunisia tunisie', 'Africa/Dakar': 'senegal', 'Africa/Abidjan': 'ivory coast cote d ivoire',
  'America/Argentina/Buenos_Aires': 'argentina', 'America/Bogota': 'colombia', 'America/Chicago': 'usa united states central texas houston dallas',
  'America/Denver': 'usa united states mountain colorado', 'America/Los_Angeles': 'usa united states pacific california san francisco seattle',
  'America/Mexico_City': 'mexico', 'America/New_York': 'usa united states eastern boston washington miami', 'America/Sao_Paulo': 'brazil brasil rio',
  'America/Toronto': 'canada montreal ottawa quebec', 'America/Vancouver': 'canada pacific', 'Asia/Bangkok': 'thailand', 'Asia/Calcutta': 'india kolkata mumbai delhi bangalore',
  'Asia/Dubai': 'emirates uae abu dhabi', 'Asia/Ho_Chi_Minh': 'vietnam hanoi', 'Asia/Saigon': 'vietnam hanoi ho chi minh', 'Asia/Jakarta': 'indonesia',
  'Asia/Jerusalem': 'israel tel aviv', 'Asia/Karachi': 'pakistan', 'Asia/Kolkata': 'india mumbai delhi bangalore', 'Asia/Manila': 'philippines', 'Asia/Riyadh': 'saudi arabia',
  'Asia/Beirut': 'lebanon liban', 'Asia/Seoul': 'south korea coree', 'Asia/Shanghai': 'china chine beijing shenzhen', 'Asia/Taipei': 'taiwan', 'Asia/Tokyo': 'japan japon osaka',
  'Australia/Sydney': 'australia canberra', 'Europe/Amsterdam': 'netherlands pays bas', 'Europe/Athens': 'greece grece', 'Europe/Berlin': 'germany deutschland allemagne munich',
  'Europe/Brussels': 'belgium belgique', 'Europe/Bucharest': 'romania', 'Europe/Copenhagen': 'denmark', 'Europe/Dublin': 'ireland', 'Europe/Helsinki': 'finland',
  'Europe/Istanbul': 'turkey turquie ankara', 'Europe/Kiev': 'ukraine kyiv', 'Europe/Kyiv': 'ukraine', 'Europe/Lisbon': 'portugal', 'Europe/London': 'united kingdom uk england',
  'Europe/Luxembourg': 'luxembourg', 'Europe/Madrid': 'spain espana espagne barcelona', 'Europe/Moscow': 'russia russie', 'Europe/Oslo': 'norway norvege',
  'Europe/Paris': 'france lyon marseille', 'Europe/Prague': 'czech', 'Europe/Rome': 'italy italia italie milan', 'Europe/Stockholm': 'sweden suede',
  'Europe/Vienna': 'austria autriche', 'Europe/Warsaw': 'poland pologne', 'Europe/Zurich': 'switzerland schweiz suisse lausanne geneva geneve bern basel epfl',
  'Pacific/Auckland': 'new zealand',
};

/** Most zones listed at once. */
const MAX_RESULTS = 50;

/**
 * Lower case, without accents, "_" and "/" read as spaces.
 * @param {string} text - Text.
 * @returns {string} Comparable text.
 */
const plain = (text) => text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[_/]/g, ' ').trim();

/**
 * Current offset of a zone.
 * @param {string} zone - IANA name.
 * @returns {string} "UTC", "UTC+1" or "UTC+5:30".
 */
export function zoneOffset(zone) {
  const parts = new Intl.DateTimeFormat('en', { timeZone: zone, timeZoneName: 'shortOffset' }).formatToParts(new Date());
  return parts.find((p) => p.type === 'timeZoneName').value.replace('GMT', 'UTC');
}

/**
 * Readable name of a zone.
 * @param {string} zone - IANA name.
 * @returns {string} "America/New York".
 */
export const zoneName = (zone) => zone.replace(/_/g, ' ');

let index = null;

/**
 * Every zone with the text it is found by, built once (it takes one formatter per zone).
 * @returns {{zone: string, offset: string, text: string}[]} Index.
 */
function zoneIndex() {
  index ??= [...new Set(['UTC', ...Intl.supportedValuesOf('timeZone')])].map((zone) => {
    const offset = zoneOffset(zone);
    return { zone, offset, text: plain(`${zone} ${ALIASES[zone] || ''} ${offset}`) };
  });
  return index;
}

/**
 * Searches the zones. Every word must be found; an offset must match exactly ("utc+1" is not "utc+10").
 * @param {string} query - What the person typed; empty lists the first zones.
 * @returns {{zone: string, offset: string}[]} Matching zones.
 */
export function searchZones(query) {
  const words = plain(query).replace(/\b(?:utc|gmt)\s*([+-])\s*0?(\d)/g, 'utc$1$2').split(/\s+/).filter(Boolean);
  const matches = ({ text, offset }) => words.every((w) => (/^utc[+-]\d/.test(w) ? offset.toLowerCase() === w : text.includes(w)));
  return zoneIndex().filter(matches).slice(0, MAX_RESULTS).map(({ zone, offset }) => ({ zone, offset }));
}
