import { Test } from '@nestjs/testing';
import { OtpService } from './otp.service';

describe('OtpService', () => {
  let service: OtpService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({ providers: [OtpService] }).compile();
    service = module.get(OtpService);
  });

  it('generates a 6-digit numeric code', () => {
    const code = service.generateCode();
    expect(code).toMatch(/^\d{6}$/);
  });

  it('hashes the code with bcrypt', async () => {
    const code = '123456';
    const hash = await service.hashCode(code);
    expect(hash).not.toBe(code);
    expect(hash.length).toBeGreaterThan(20);
  });

  it('verifies a correct code against the hash', async () => {
    const hash = await service.hashCode('123456');
    expect(await service.verifyCode('123456', hash)).toBe(true);
    expect(await service.verifyCode('999999', hash)).toBe(false);
  });
});
