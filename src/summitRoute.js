// South ridge from the moraine to the high point of the imported Everest grid.
export const baseZ = -800,
  topZ = -1325;
const ease = (t) => ((t = Math.min(1, Math.max(0, t))), t * t * (3 - 2 * t));
export const lineX = (z) => 50 * ease((-z - 1090) / 235);
export const summitAltitude=z=>Math.round(5364+(8849-5364)*Math.max(0,Math.min(1,(baseZ-z)/(baseZ-topZ))));
export const onRoute = (x, z) =>
  z < baseZ + 7 && z > topZ - 6 && Math.abs(x - lineX(z)) < 4;
export function mountainAir(x, y, z) {
  const region = ease((1400 - Math.hypot(x - 50, z + 1325)) / 650);
  return region * ease((y - 55) / 565);
}
export function whiteout(seconds, high, weather) {
  const cycle = seconds % 92;
  return (
    Math.sqrt(high) *
    Math.max(
      ease((weather - 0.44) / 0.49),
      ease((cycle - 15) / 12) * ease((65 - cycle) / 21),
    ) *
    (0.87 + 0.13 * Math.sin(seconds * 1.68))
  );
}
