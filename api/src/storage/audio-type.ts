export interface AudioType {
  mime: 'audio/mp4';
  extension: 'm4a';
}

const HANDLER = 'hdlr';
/** Dans `hdlr` : 4 octets de version, 4 réservés, puis le type de la piste. */
const TYPE_OFFSET = HANDLER.length + 8;

function trackTypes(buffer: Buffer): Set<string> {
  const types = new Set<string>();
  for (let at = buffer.indexOf(HANDLER); at >= 0; at = buffer.indexOf(HANDLER, at + 1)) {
    types.add(buffer.toString('latin1', at + TYPE_OFFSET, at + TYPE_OFFSET + 4));
  }
  return types;
}

/**
 * Message vocal enregistré par l'application : AAC dans un conteneur MP4, sur iOS comme sur Android.
 * Le même conteneur sert aux vidéos : seule une piste son est acceptée.
 */
export function detectAudioType(buffer: Buffer): AudioType | null {
  if (buffer.toString('latin1', 4, 8) !== 'ftyp') return null;
  const types = trackTypes(buffer);
  if (!types.has('soun') || types.has('vide')) return null;
  return { mime: 'audio/mp4', extension: 'm4a' };
}
