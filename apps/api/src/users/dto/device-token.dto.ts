import { IsEnum, IsString, Length } from 'class-validator';
export class DeviceTokenDto {
  @IsString() @Length(20, 4096) fcmToken!: string;
  @IsEnum(['android', 'ios']) platform!: 'android' | 'ios';
}
