const maxProfilePhotoBytes = 5 * 1024 * 1024;

const _mediaTypes = {
  'jpg': 'image/jpeg',
  'jpeg': 'image/jpeg',
  'png': 'image/png',
  'webp': 'image/webp',
};

String? photoMediaType(String fileName) => _mediaTypes[_extension(fileName)];

/// Mirrors the server limits of POST /me/photo. Null when the file is accepted.
String? validateProfilePhoto({required String fileName, required int sizeInBytes}) {
  if (photoMediaType(fileName) == null) {
    return 'Format non pris en charge. Utilisez une photo JPEG, PNG ou WebP.';
  }
  if (sizeInBytes > maxProfilePhotoBytes) {
    return 'Cette photo dépasse 5 Mo. Choisissez une image plus légère.';
  }
  return null;
}

String _extension(String fileName) {
  final dot = fileName.lastIndexOf('.');
  return dot < 0 ? '' : fileName.substring(dot + 1).toLowerCase();
}
