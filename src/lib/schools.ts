/** Lower case, no punctuation, no trailing " state": "Lagos State" → "lagos". */
function stateKey(state: string | null | undefined): string {
  const key = (state ?? '')
    .toLowerCase()
    .replace(/[^a-z ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/ state$/, '');
  // The sign-up list says "Abuja Federal Capital Territory"; universities say "FCT".
  if (key === 'fct' || key.includes('federal capital territory') || key === 'abuja') return 'fct';
  return key;
}

export function sameState(a: string | null | undefined, b: string | null | undefined): boolean {
  const ka = stateKey(a);
  return ka !== '' && ka === stateKey(b);
}

/**
 * Schools in the chosen state first, the rest after, each group in its
 * original order. Nothing is hidden: some students study in another state
 * from the one they live in.
 */
export function schoolsInStateFirst<T extends { state?: string | null }>(schools: T[], state: string | null | undefined): T[] {
  if (!stateKey(state)) return schools;
  const inState = schools.filter((s) => sameState(s.state, state));
  const others = schools.filter((s) => !sameState(s.state, state));
  return [...inState, ...others];
}
