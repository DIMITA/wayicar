import { Injectable } from '@nestjs/common';
import { CloudinaryService } from '../common/cloudinary/cloudinary.service';

@Injectable()
export class VehiclePhotoUploadSignatureService {
  constructor(private readonly cloudinary: CloudinaryService) {}

  sign(userId: string, publicId: string) {
    const folder = `carpool/vehicle-photos/${userId}`;
    return this.cloudinary.signUpload({ folder, publicId });
  }
}
