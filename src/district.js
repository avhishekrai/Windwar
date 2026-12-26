export const district = { x: -24, y: 4, z: -600 };
export const oldTown = { x: -150, y: 4, z: -608 };
export function oldLot(x, z) {
  return (
    x >= oldTown.x - 84 &&
    x <= oldTown.x + 59 &&
    z >= oldTown.z - 110 &&
    z <= oldTown.z + 63
  );
}
export function cityLot(x, z) {
  return (
    oldLot(x, z) ||
    Math.max(Math.abs(x - district.x), Math.abs(z - district.z)) <= 56
  );
}
