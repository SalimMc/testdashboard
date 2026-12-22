/**
 * @file Deck of the extra scenes: which card comes next. Every card is shown once before any of them comes back, and two
 * that follow each other are about different things. No DOM.
 */

/** Usual scenes between two extra ones. */
const EVERY = 2;
/** Places remembered, to go back to the scenes just shown. */
const MAX_PLACES = 60;

/**
 * Scenes of a round, the extra ones between the others.
 * @param {string[]} usual - Names of the usual scenes.
 * @param {boolean} more - Whether there are extra ones.
 * @returns {string[]} Names; the extra scenes are "extra:0", "extra:1"…
 */
export function roundOf(usual, more) {
  if (!more) return usual;
  if (!usual.length) return ['extra:0'];
  return usual.flatMap((name, i) => ((i + 1) % EVERY && i < usual.length - 1 ? [name] : [name, `extra:${Math.floor(i / EVERY)}`]));
}

/**
 * Creates a deck.
 * @param {() => number} [random] - Random number from 0 to 1.
 * @returns {(place: string, kinds: Record<string, {id: string}[]>) => object | undefined} Gives the card of a place: always the same
 *   one for the same place, while it exists. The cards are given each time, since some of them arrive later.
 */
export function createDeck(random = Math.random) {
  const pickOf = (list) => list[Math.floor(random() * list.length)];
  const places = new Map();
  const seen = new Set();
  const last = new Map(); // kind -> when it was shown
  let drawn = 0;
  return (place, kinds) => {
    const all = Object.entries(kinds).flatMap(([kind, cards]) => cards.map((card) => ({ kind, key: `${kind}:${card.id}`, card })));
    const known = all.find((c) => c.key === places.get(place));
    if (known) return known.card;
    if (!all.length) return undefined;
    let left = all.filter((c) => !seen.has(c.key));
    if (!left.length) {
      seen.clear();
      left = all;
    }
    const shown = (kind) => last.get(kind) || 0;
    const kindsLeft = [...new Set(left.map((c) => c.kind))];
    const oldest = Math.min(...kindsLeft.map(shown));
    const kind = pickOf(kindsLeft.filter((k) => shown(k) === oldest));
    const next = pickOf(left.filter((c) => c.kind === kind));
    seen.add(next.key);
    last.set(kind, ++drawn);
    if (places.size >= MAX_PLACES) places.delete(places.keys().next().value);
    places.set(place, next.key);
    return next.card;
  };
}
