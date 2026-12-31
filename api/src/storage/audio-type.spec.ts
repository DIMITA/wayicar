import { detectAudioType } from './audio-type';

const mp4 = (...handlers: string[]) =>
  Buffer.from(
    `\0\0\0\x1cftypM4A \0\0\0\0${handlers.map((name) => `hdlr\0\0\0\0\0\0\0\0${name}`).join('')}`,
  );

describe('message vocal', () => {
  it('reconnaît un son AAC', () =>
    expect(detectAudioType(mp4('soun'))).toEqual({ mime: 'audio/mp4', extension: 'm4a' }));
  it.each([
    ['une vidéo', mp4('soun', 'vide')],
    ['un conteneur sans piste', mp4()],
    ['un autre fichier', Buffer.from('RIFFxxxxWAVEsoun')],
    ['un fichier vide', Buffer.alloc(0)],
  ])('refuse %s', (_, file) => expect(detectAudioType(file)).toBeNull());
});
