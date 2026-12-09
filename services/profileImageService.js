import { DeviceEventEmitter } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";

const MAX_IMAGE_SIZE = 100 * 1024;

export const pickProfileImage = async () => {
  let result;

  DeviceEventEmitter.emit(
    "taskpilot-image-picker-transition",
    "begin"
  );

  try {
    result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
    });
  } finally {
    DeviceEventEmitter.emit(
      "taskpilot-image-picker-transition",
      "end"
    );
  }

  if (result.canceled) {
    return null;
  }

  const image = result.assets[0];

  if (!image?.uri || !image.width || !image.height) {
    throw new Error("Unable to read selected image.");
  }

  // Preserve the user's manually cropped image.
  const compressedImage =
    await ImageManipulator.manipulateAsync(
      image.uri,
      [
        {
          resize: {
            width: 256,
          },
        },
      ],
      {
        compress: 0.6,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: true,
      }
    );

  if (!compressedImage.base64) {
    throw new Error("Unable to process image.");
  }

  const photo =
    `data:image/jpeg;base64,${compressedImage.base64}`;

  if (photo.length > MAX_IMAGE_SIZE) {
    throw new Error(
      "The image is too large. Please select another picture."
    );
  }

  return photo;
};