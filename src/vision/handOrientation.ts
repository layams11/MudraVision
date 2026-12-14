import type {
  PalmDirectionLabel,
  PalmOrientationEstimate,
  Point2D,
  Point3D,
} from '../types/handFeatures';
import {
  computePalmCenter,
  crossProduct,
  isValidLandmarkList,
  normalizeVector,
  subtractVectors,
} from './geometry';

/**
 * Estimates approximate palm orientation and image-space roll.
 * All geometry uses unmirrored classification coordinates so UI mirror toggles
 * do not invert handedness or palm-normal chirality.
 */
export function estimatePalmOrientation(
  analysisLandmarks: ReadonlyArray<Point3D>,
  imageLandmarks: ReadonlyArray<Point3D>,
  handedness: 'Left' | 'Right' | 'Unknown'
): PalmOrientationEstimate {
  const validAnalysis = isValidLandmarkList(analysisLandmarks, 21);
  const validImage = isValidLandmarkList(imageLandmarks, 21);

  const center3D = validImage
    ? computePalmCenter(imageLandmarks)
    : { x: 0, y: 0, z: 0 };
  const handCenterImage: Point2D = {
    x: center3D.x,
    y: center3D.y,
  };

  if (!validAnalysis || !validImage) {
    return {
      palmNormal: null,
      palmDirection: 'Uncertain',
      wristOrientationRad: null,
      handRollDeg: null,
      handCenterImage,
      isApproximate: true,
    };
  }

  const wrist = analysisLandmarks[0];
  const indexMcp = analysisLandmarks[5];
  const pinkyMcp = analysisLandmarks[17];

  const vIndex = subtractVectors(indexMcp, wrist);
  const vPinky = subtractVectors(pinkyMcp, wrist);

  // Align cross product direction with anatomical palm chirality:
  // Right hand palm facing camera: cross(vPinky, vIndex) points toward camera (-z).
  // Left hand palm facing camera: cross(vIndex, vPinky) points toward camera (-z).
  const rawNormal =
    handedness === 'Right'
      ? crossProduct(vPinky, vIndex)
      : crossProduct(vIndex, vPinky);
  const palmNormal = normalizeVector(rawNormal);

  let palmDirection: PalmDirectionLabel = 'Uncertain';
  if (palmNormal && handedness !== 'Unknown') {
    const absX = Math.abs(palmNormal.x);
    const absY = Math.abs(palmNormal.y);
    const absZ = Math.abs(palmNormal.z);

    if (absZ >= absX && absZ >= absY) {
      palmDirection = palmNormal.z < 0 ? 'Facing Camera' : 'Facing Away';
    } else if (absX >= absY) {
      palmDirection = palmNormal.x < 0 ? 'Tilted Left' : 'Tilted Right';
    } else {
      palmDirection = palmNormal.y < 0 ? 'Tilted Up' : 'Tilted Down';
    }
  } else if (palmNormal) {
    palmDirection =
      Math.abs(palmNormal.z) > 0.5
        ? palmNormal.z < 0
          ? 'Facing Camera'
          : 'Facing Away'
        : 'Uncertain';
  }

  // Image-space wrist-to-middle-MCP orientation (0 deg = upright pointing up along -Y).
  const imgWrist = imageLandmarks[0];
  const imgMiddleMcp = imageLandmarks[9];
  const dx = imgMiddleMcp.x - imgWrist.x;
  const dy = imgMiddleMcp.y - imgWrist.y;
  const mag = Math.hypot(dx, dy);

  const wristOrientationRad = mag > 1e-5 ? Math.atan2(dy, dx) : null;
  // Convert so straight up (dx = 0, dy = -1 -> atan2 = -pi/2) maps to 0 deg roll.
  const handRollDeg =
    wristOrientationRad !== null
      ? ((wristOrientationRad * 180) / Math.PI + 90 + 540) % 360 - 180
      : null;

  return {
    palmNormal,
    palmDirection,
    wristOrientationRad,
    handRollDeg,
    handCenterImage,
    isApproximate: true,
  };
}
