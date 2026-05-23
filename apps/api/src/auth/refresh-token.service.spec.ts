import { RefreshTokenService } from './refresh-token.service';

describe('RefreshTokenService', () => {
  let service: RefreshTokenService;

  beforeEach(() => {
    service = new RefreshTokenService();
  });

  it('generates a random URL-safe token of at least 32 chars', () => {
    const token = service.generate();
    expect(token).toMatch(/^[A-Za-z0-9_-]{32,}$/);
  });

  it('produces deterministic SHA256 hash', () => {
    const token = 'abc123';
    const hash1 = service.hash(token);
    const hash2 = service.hash(token);
    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(64);
  });

  it('different tokens produce different hashes', () => {
    expect(service.hash('a')).not.toBe(service.hash('b'));
  });
});
