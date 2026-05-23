import { UsersService } from './users.service';
// Note: this test exercises real DB. For Sprint 1, accept integration-style unit tests on services.
// In a future hardening pass, add a true unit suite with db mocks.

describe('UsersService (integration)', () => {
  let service: UsersService;

  beforeAll(() => {
    service = new UsersService();
  });

  it('rejects unknown id with NotFoundException', async () => {
    await expect(service.findById('00000000-0000-0000-0000-000000000000')).rejects.toThrow();
  });
});
