import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { NotificationsGateway } from './notifications.gateway';

describe('NotificationsGateway', () => {
  let gw: NotificationsGateway;
  let jwt: JwtService;
  beforeEach(async () => {
    const mod = await Test.createTestingModule({
      providers: [
        NotificationsGateway,
        { provide: JwtService, useValue: { verify: jest.fn() } },
      ],
    }).compile();
    gw = mod.get(NotificationsGateway);
    jwt = mod.get(JwtService);
  });

  it('rejects connection without auth token', async () => {
    const socket: any = { handshake: { auth: {} }, disconnect: jest.fn(), data: {} };
    await gw.handleConnection(socket);
    expect(socket.disconnect).toHaveBeenCalled();
  });

  it('joins user room when token valid', async () => {
    (jwt.verify as jest.Mock).mockReturnValue({ sub: 'user-1' });
    const join = jest.fn();
    const socket: any = {
      handshake: { auth: { token: 't' } },
      join, disconnect: jest.fn(), data: {},
    };
    await gw.handleConnection(socket);
    expect(join).toHaveBeenCalledWith('user:user-1');
    expect(socket.data.userId).toBe('user-1');
  });

  it('emitToUser writes to user room', () => {
    const server: any = { to: jest.fn().mockReturnThis(), emit: jest.fn() };
    (gw as any).server = server;
    gw.emitToUser('user-1', 'vehicle.statusChanged', { foo: 1 });
    expect(server.to).toHaveBeenCalledWith('user:user-1');
    expect(server.emit).toHaveBeenCalledWith('vehicle.statusChanged', { foo: 1 });
  });
});
