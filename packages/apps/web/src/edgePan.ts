export type PointerPosition = {
  x: number;
  y: number;
};

export type PanDirection = {
  x: number;
  z: number;
};

export type CameraPosition = {
  x: number;
  y: number;
  z: number;
};

const diagonalComponent = Math.SQRT1_2;
const keyboardDirections: Record<string, PanDirection> = {
  arrowdown: { x: diagonalComponent, z: diagonalComponent },
  arrowleft: { x: -diagonalComponent, z: diagonalComponent },
  arrowright: { x: diagonalComponent, z: -diagonalComponent },
  arrowup: { x: -diagonalComponent, z: -diagonalComponent },
  a: { x: -diagonalComponent, z: diagonalComponent },
  d: { x: diagonalComponent, z: -diagonalComponent },
  s: { x: diagonalComponent, z: diagonalComponent },
  w: { x: -diagonalComponent, z: -diagonalComponent },
};

export const getEdgePanDirection = (
  pointer: PointerPosition | null,
  width: number,
  height: number,
  edgeSize = 64,
): PanDirection | null => {
  if (pointer === null || width <= 0 || height <= 0 || edgeSize <= 0) {
    return null;
  }

  const margin = Math.min(edgeSize, width / 2, height / 2);
  let horizontal = 0;
  let vertical = 0;

  if (pointer.x < margin) {
    horizontal = -Math.min(1, (margin - pointer.x) / margin);
  } else if (pointer.x > width - margin) {
    horizontal = Math.min(1, (pointer.x - (width - margin)) / margin);
  }

  if (pointer.y < margin) {
    vertical = -Math.min(1, (margin - pointer.y) / margin);
  } else if (pointer.y > height - margin) {
    vertical = Math.min(1, (pointer.y - (height - margin)) / margin);
  }

  if (horizontal === 0 && vertical === 0) {
    return null;
  }

  const x = (horizontal + vertical) * diagonalComponent;
  const z = (vertical - horizontal) * diagonalComponent;
  const scale = Math.max(1, Math.hypot(x, z));

  return { x: x / scale, z: z / scale };
};

export const getKeyboardPanDirection = (key: string): PanDirection | null => {
  return keyboardDirections[key.toLowerCase()] ?? null;
};

export const panCamera = (
  position: CameraPosition,
  direction: PanDirection | null,
  delta: number,
  speed = 8,
  boundary = 22,
): void => {
  if (direction === null || delta <= 0) {
    return;
  }

  const distance = Math.min(delta, 0.05) * speed;
  position.x = Math.max(-boundary, Math.min(boundary, position.x + direction.x * distance));
  position.z = Math.max(-boundary, Math.min(boundary, position.z + direction.z * distance));
};
