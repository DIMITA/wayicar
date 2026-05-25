import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_cropper/image_cropper.dart';
import 'package:image_picker/image_picker.dart';
import '../../../core/cloudinary/cloudinary_uploader.dart';
import '../domain/photo_slot.dart';
import 'listing_repository.dart';

class VehiclePhotoUploader {
  final ListingRepository _listing;
  final ImagePicker _picker;
  final CloudinaryUploader _uploader;
  final ImageCropper _cropper;

  VehiclePhotoUploader({
    required ListingRepository listing,
    ImagePicker? picker,
    CloudinaryUploader? uploader,
    ImageCropper? cropper,
  })  : _listing = listing,
        _picker = picker ?? ImagePicker(),
        _uploader = uploader ?? CloudinaryUploader(),
        _cropper = cropper ?? ImageCropper();

  /// Pick → crop 1:1 → sign → upload Cloudinary. Returns secure_url, or null on cancel.
  Future<String?> captureAndUpload(PhotoSlot slot, {ImageSource source = ImageSource.camera}) async {
    final picked = await _picker.pickImage(source: source, imageQuality: 80);
    if (picked == null) return null;

    final cropped = await _cropper.cropImage(
      sourcePath: picked.path,
      aspectRatio: const CropAspectRatio(ratioX: 1, ratioY: 1),
      uiSettings: [
        AndroidUiSettings(toolbarTitle: 'Recadrer', lockAspectRatio: true),
        IOSUiSettings(title: 'Recadrer', aspectRatioLockEnabled: true),
      ],
    );
    if (cropped == null) return null;

    final publicId = 'vehicle-${slot.apiValue}-${DateTime.now().millisecondsSinceEpoch}';
    final sig = await _listing.signVehiclePhotoUpload(publicId);
    return _uploader.upload(
      filePath: cropped.path,
      cloudName: sig.cloudName,
      apiKey: sig.apiKey,
      folder: sig.folder,
      publicId: sig.publicId,
      timestamp: sig.timestamp,
      signature: sig.signature,
    );
  }
}

final vehiclePhotoUploaderProvider = Provider<VehiclePhotoUploader>(
  (ref) => VehiclePhotoUploader(listing: ref.watch(listingRepositoryProvider)),
);
