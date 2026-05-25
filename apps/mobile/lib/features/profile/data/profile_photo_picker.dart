import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_cropper/image_cropper.dart';
import 'package:image_picker/image_picker.dart';
import '../../../core/cloudinary/cloudinary_uploader.dart';
import 'users_repository.dart';

class ProfilePhotoPicker {
  final UsersRepository _users;
  final ImagePicker _picker;
  final CloudinaryUploader _uploader;
  final ImageCropper _cropper;

  ProfilePhotoPicker({
    required UsersRepository users,
    ImagePicker? picker,
    CloudinaryUploader? uploader,
    ImageCropper? cropper,
  })  : _users = users,
        _picker = picker ?? ImagePicker(),
        _uploader = uploader ?? CloudinaryUploader(),
        _cropper = cropper ?? ImageCropper();

  /// Returns the Cloudinary secure_url of the uploaded image, or null if the
  /// user cancelled the picker or the crop. Throws on upload/network errors.
  Future<String?> pickAndUpload({required ImageSource source}) async {
    final picked = await _picker.pickImage(source: source, imageQuality: 90);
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

    final publicId = 'avatar-${DateTime.now().millisecondsSinceEpoch}';
    final sig = await _users.signPhotoUpload(publicId);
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

final profilePhotoPickerProvider = Provider<ProfilePhotoPicker>(
  (ref) => ProfilePhotoPicker(users: ref.watch(usersRepositoryProvider)),
);
