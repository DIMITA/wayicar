// apps/api/src/common/cloudinary/cloudinary.service.spec.ts
import { ConfigService } from '@nestjs/config';
import { CloudinaryService } from './cloudinary.service';

describe('CloudinaryService', () => {
  let service: CloudinaryService;

  beforeEach(() => {
    const config = {
      get: (k: string) => ({
        CLOUDINARY_CLOUD_NAME: 'demo',
        CLOUDINARY_API_KEY: '123',
        CLOUDINARY_API_SECRET: 'supersecret',
      })[k],
    } as unknown as ConfigService;
    service = new CloudinaryService(config);
  });

  it('returns a signature payload with cloudName, apiKey, folder, publicId, timestamp, signature', () => {
    const out = service.signUpload({ folder: 'kyc/user-123/', publicId: 'doc-front' });
    expect(out.cloudName).toBe('demo');
    expect(out.apiKey).toBe('123');
    expect(out.folder).toBe('kyc/user-123/');
    expect(out.publicId).toBe('doc-front');
    expect(out.timestamp).toBeGreaterThan(0);
    expect(out.signature).toMatch(/^[a-f0-9]{40}$/); // sha1 hex
  });

  it('produces a different signature for different folders', () => {
    const a = service.signUpload({ folder: 'kyc/user-123/', publicId: 'doc-front' });
    const b = service.signUpload({ folder: 'kyc/user-999/', publicId: 'doc-front' });
    expect(a.signature).not.toBe(b.signature);
  });
});
