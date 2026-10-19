import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/utils/photo_file_validator.dart';

void main() {
  test('accepts jpeg, png and webp up to 5 MB', () {
    expect(validateProfilePhoto(fileName: 'a.jpg', sizeInBytes: 1000), isNull);
    expect(validateProfilePhoto(fileName: 'a.JPEG', sizeInBytes: 1000), isNull);
    expect(validateProfilePhoto(fileName: 'a.png', sizeInBytes: 1000), isNull);
    expect(validateProfilePhoto(fileName: 'a.webp', sizeInBytes: maxProfilePhotoBytes), isNull);
  });

  test('rejects files larger than 5 MB', () {
    expect(validateProfilePhoto(fileName: 'a.jpg', sizeInBytes: maxProfilePhotoBytes + 1),
        'Cette photo dépasse 5 Mo. Choisissez une image plus légère.');
  });

  test('rejects unsupported formats', () {
    expect(validateProfilePhoto(fileName: 'a.heic', sizeInBytes: 10),
        'Format non pris en charge. Utilisez une photo JPEG, PNG ou WebP.');
  });

  test('derives the media type from the extension', () {
    expect(photoMediaType('photo.jpg'), 'image/jpeg');
    expect(photoMediaType('photo.png'), 'image/png');
    expect(photoMediaType('photo.webp'), 'image/webp');
  });
}
