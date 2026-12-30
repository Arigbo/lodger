/**
 * Universities students can pick without anything in the database. Lodger
 * starts near UNILAG and UNIPORT, so those come first; the rest cover the
 * largest Nigerian universities. `name` is what gets saved (and matched
 * against listings' `location.school`), `short` and `city` help search.
 */
export type University = { name: string; short: string; city: string; state: string };

export const NIGERIAN_UNIVERSITIES: University[] = [
  { name: 'University of Lagos', short: 'UNILAG', city: 'Akoka, Lagos', state: 'Lagos' },
  { name: 'University of Port Harcourt', short: 'UNIPORT', city: 'Choba, Port Harcourt', state: 'Rivers' },
  { name: 'Lagos State University', short: 'LASU', city: 'Ojo, Lagos', state: 'Lagos' },
  { name: 'Yaba College of Technology', short: 'YABATECH', city: 'Yaba, Lagos', state: 'Lagos' },
  { name: 'Rivers State University', short: 'RSU', city: 'Port Harcourt', state: 'Rivers' },
  { name: 'Ignatius Ajuru University of Education', short: 'IAUE', city: 'Port Harcourt', state: 'Rivers' },
  { name: 'Pan-Atlantic University', short: 'PAU', city: 'Lekki, Lagos', state: 'Lagos' },
  { name: 'University of Ibadan', short: 'UI', city: 'Ibadan', state: 'Oyo' },
  { name: 'Obafemi Awolowo University', short: 'OAU', city: 'Ile-Ife', state: 'Osun' },
  { name: 'University of Nigeria, Nsukka', short: 'UNN', city: 'Nsukka', state: 'Enugu' },
  { name: 'Ahmadu Bello University', short: 'ABU', city: 'Zaria', state: 'Kaduna' },
  { name: 'University of Benin', short: 'UNIBEN', city: 'Benin City', state: 'Edo' },
  { name: 'University of Ilorin', short: 'UNILORIN', city: 'Ilorin', state: 'Kwara' },
  { name: 'University of Abuja', short: 'UNIABUJA', city: 'Abuja', state: 'FCT' },
  { name: 'Nnamdi Azikiwe University', short: 'UNIZIK', city: 'Awka', state: 'Anambra' },
  { name: 'University of Calabar', short: 'UNICAL', city: 'Calabar', state: 'Cross River' },
  { name: 'University of Uyo', short: 'UNIUYO', city: 'Uyo', state: 'Akwa Ibom' },
  { name: 'University of Jos', short: 'UNIJOS', city: 'Jos', state: 'Plateau' },
  { name: 'Bayero University Kano', short: 'BUK', city: 'Kano', state: 'Kano' },
  { name: 'Federal University of Technology, Akure', short: 'FUTA', city: 'Akure', state: 'Ondo' },
  { name: 'Federal University of Technology, Owerri', short: 'FUTO', city: 'Owerri', state: 'Imo' },
  { name: 'Federal University of Technology, Minna', short: 'FUTMINNA', city: 'Minna', state: 'Niger' },
  { name: 'Covenant University', short: 'CU', city: 'Ota', state: 'Ogun' },
  { name: 'Babcock University', short: 'BU', city: 'Ilishan-Remo', state: 'Ogun' },
  { name: 'Federal University of Agriculture, Abeokuta', short: 'FUNAAB', city: 'Abeokuta', state: 'Ogun' },
  { name: 'Olabisi Onabanjo University', short: 'OOU', city: 'Ago-Iwoye', state: 'Ogun' },
  { name: 'Ladoke Akintola University of Technology', short: 'LAUTECH', city: 'Ogbomoso', state: 'Oyo' },
  { name: 'Delta State University', short: 'DELSU', city: 'Abraka', state: 'Delta' },
  { name: 'Federal University of Petroleum Resources', short: 'FUPRE', city: 'Effurun', state: 'Delta' },
  { name: 'Niger Delta University', short: 'NDU', city: 'Amassoma', state: 'Bayelsa' },
  { name: 'Imo State University', short: 'IMSU', city: 'Owerri', state: 'Imo' },
  { name: 'Abia State University', short: 'ABSU', city: 'Uturu', state: 'Abia' },
  { name: 'Michael Okpara University of Agriculture', short: 'MOUAU', city: 'Umudike', state: 'Abia' },
  { name: 'Enugu State University of Science and Technology', short: 'ESUT', city: 'Enugu', state: 'Enugu' },
  { name: 'Ekiti State University', short: 'EKSU', city: 'Ado-Ekiti', state: 'Ekiti' },
  { name: 'Usmanu Danfodiyo University', short: 'UDUS', city: 'Sokoto', state: 'Sokoto' },
  { name: 'University of Maiduguri', short: 'UNIMAID', city: 'Maiduguri', state: 'Borno' },
  { name: 'Nile University of Nigeria', short: 'NUN', city: 'Abuja', state: 'FCT' },
  { name: 'Baze University', short: 'BAZE', city: 'Abuja', state: 'FCT' },
  { name: 'Afe Babalola University', short: 'ABUAD', city: 'Ado-Ekiti', state: 'Ekiti' },
];

/** Lower-case, accent- and punctuation-free text for matching. */
const normalise = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Whether a school matches what the student typed, in any case and any part
 * of the name, its abbreviation or its city: "lagos", "unilag", "akoka" and
 * "port harcourt" all find what you'd expect.
 */
export function schoolMatches(school: Pick<University, 'name'> & Partial<University>, search: string): boolean {
  const q = normalise(search);
  if (!q) return true;
  const haystack = normalise([school.name, school.short, school.city, school.state].filter(Boolean).join(' '));
  return q.split(' ').every((word) => haystack.includes(word));
}
