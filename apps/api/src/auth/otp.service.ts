import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { randomInt } from 'crypto';

@Injectable()
export class OtpService {
  generateCode(): string {
    return String(randomInt(100_000, 1_000_000)); // 6 digits, leading zero impossible (range starts at 100000)
  }

  hashCode(code: string): Promise<string> {
    return bcrypt.hash(code, 10);
  }

  verifyCode(code: string, hash: string): Promise<boolean> {
    return bcrypt.compare(code, hash);
  }
}
