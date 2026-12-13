// Profile photo face check. Runs only in the member's browser; no face data is stored or sent anywhere.
// Uses @vladmandic/face-api's tiny face detector, with the model served from /models on our own site.

type FaceApi = typeof import("@vladmandic/face-api");

let api: Promise<FaceApi> | undefined;

/** Loads the detector once (about 1.5 MB). Call early so it's ready when the photo is taken. */
export function loadFaceCheck(): Promise<FaceApi> {
  api ??= import("@vladmandic/face-api").then(async (faceapi) => {
    await faceapi.nets.tinyFaceDetector.loadFromUri("/models");
    return faceapi;
  });
  api.catch(() => { api = undefined; }); // allow a retry after a network error
  return api;
}

export type FaceCheckResult =
  | { ok: true }
  | { ok: false; message: string };

/** Passes only when the photo shows exactly one clear face that fills a good part of the picture. */
export async function checkFace(img: HTMLImageElement | HTMLCanvasElement): Promise<FaceCheckResult> {
  const faceapi = await loadFaceCheck();
  const width = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
  const height = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
  const faces = await faceapi.detectAllFaces(img, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.5 }));

  if (faces.length === 0) return { ok: false, message: "We couldn't find a face. Face the camera in good light and try again." };
  if (faces.length > 1) return { ok: false, message: "We found more than one face. Your profile photo has to be just you." };
  const face = faces[0]!;
  const size = Math.max(face.box.width / width, face.box.height / height);
  if (size < 0.15) return { ok: false, message: "Your face is too small in the photo. Move closer to the camera." };
  if (face.score < 0.6) return { ok: false, message: "Your face isn't clear enough. Try brighter light and hold still." };
  return { ok: true };
}

/** Light check for the main profile picture: at least one face somewhere in the photo (group shots are fine). */
export async function hasAnyFace(img: HTMLImageElement | HTMLCanvasElement): Promise<boolean> {
  const faceapi = await loadFaceCheck();
  const faces = await faceapi.detectAllFaces(img, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.5 }));
  return faces.length > 0;
}
