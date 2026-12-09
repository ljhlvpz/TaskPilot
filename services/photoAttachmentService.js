
import { DeviceEventEmitter } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";

const MAX_IMAGE_SIZE = 200 * 1024;
const MAX_DIMENSION = 800;

let pickerActive = false;

// =============================================
// VALIDATE PHOTO ATTACHMENT
// =============================================

export function isValidPhotoAttachment(photo) {
  return (
    typeof photo === "string" &&
    photo.startsWith("data:image/jpeg;base64,") &&
    photo.length > 23 &&
    photo.length <= MAX_IMAGE_SIZE
  );
}

// =============================================
// COMPRESS PHOTO
// =============================================

export async function compressPhotoAttachment(image) {
  if (
    !image?.uri ||
    !image.width ||
    !image.height
  ) {
    throw new Error(
      "Unable to read the selected photo."
    );
  }

  // Progressively reduce quality and dimensions
  // until the photo fits our storage limit.

  const attempts = [
    { dimension: MAX_DIMENSION, quality: 0.75 },
    { dimension: 800, quality: 0.55 },
    { dimension: 640, quality: 0.55 },
    { dimension: 480, quality: 0.45 },
    { dimension: 320, quality: 0.35 },
  ];

  for (const attempt of attempts) {
    const longestSide = Math.max(
      image.width,
      image.height
    );

    const actions = [];

    // Preserve the original aspect ratio.
    // Do not enlarge smaller photos.

    if (longestSide > attempt.dimension) {
      actions.push({
        resize:
          image.width >= image.height
            ? { width: attempt.dimension }
            : { height: attempt.dimension },
      });
    }

    const compressed =
      await ImageManipulator.manipulateAsync(
        image.uri,
        actions,
        {
          compress: attempt.quality,
          format:
            ImageManipulator.SaveFormat.JPEG,
          base64: true,
        }
      );

    if (!compressed.base64) {
      continue;
    }

    const photo =
      `data:image/jpeg;base64,${compressed.base64}`;

    if (isValidPhotoAttachment(photo)) {
      return photo;
    }
  }

  throw new Error(
    "The photo is too large. Please try another photo."
  );
}

// =============================================
// CAMERA AND GALLERY PICKER
// =============================================

export async function pickPhotoAttachment(
  source = "gallery"
) {
  if (
    source !== "camera" &&
    source !== "gallery"
  ) {
    throw new Error("Invalid photo source.");
  }

  if (pickerActive) {
    return null;
  }

  pickerActive = true;

  let result;

  // Reuse TaskPilot's existing PIN lock
  // protection for native image picker screens.

  DeviceEventEmitter.emit(
    "taskpilot-image-picker-transition",
    "begin"
  );

  try {
    if (source === "camera") {
      const permission =
        await ImagePicker.requestCameraPermissionsAsync();

      if (!permission.granted) {
        throw new Error(
          "Camera permission is required to take photos. Please allow camera access in your device settings."
        );
      }

      result =
        await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          allowsEditing: false,
          quality: 1,
          base64: false,
          exif: false,
        });
    } else {
      result =
        await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsEditing: false,
          allowsMultipleSelection: false,
          quality: 1,
          base64: false,
          exif: false,
        });
    }
  } finally {
    pickerActive = false;

    DeviceEventEmitter.emit(
      "taskpilot-image-picker-transition",
      "end"
    );
  }

  // Cancelling the picker should not remove
  // an existing photo attachment.

  if (result?.canceled || !result?.assets?.length) {
    return null;
  }

  return compressPhotoAttachment(
    result.assets[0]
  );
}
