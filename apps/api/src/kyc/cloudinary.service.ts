import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';

type SignParams = { folder: string; publicId: string };
type SignedPayload = {
  cloudName: string; apiKey: string; folder: string; publicId: string;
  timestamp: number; signature: string;
};

@Injectable()
export class CloudinaryService {
  constructor(private readonly config: ConfigService) {}

  signUpload({ folder, publicId }: SignParams): SignedPayload {
    const cloudName = this.config.get<string>('CLOUDINARY_CLOUD_NAME')!;
    const apiKey = this.config.get<string>('CLOUDINARY_API_KEY')!;
    const apiSecret = this.config.get<string>('CLOUDINARY_API_SECRET')!;
    const timestamp = Math.floor(Date.now() / 1000);

    // Cloudinary signed upload: sign sorted parameters (excluding api_key, file, resource_type)
    // see https://cloudinary.com/documentation/signatures
    const paramsToSign = [
      `folder=${folder}`,
      `public_id=${publicId}`,
      `timestamp=${timestamp}`,
    ].sort().join('&');

    const signature = createHash('sha1').update(paramsToSign + apiSecret).digest('hex');

    return { cloudName, apiKey, folder, publicId, timestamp, signature };
  }
}
