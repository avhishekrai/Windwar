import * as T from "three";
const V = T.Vector3,
  Q = T.Quaternion;
const ease = T.MathUtils.smoothstep;
export const equipSeconds = 0.84,
  gripAt = 0.36,
  startNock = 0.79;

// spine_05 has local X along the spine, Y toward the pack, Z toward the quiver.
export function bowSling(hero, leather, brass) {
  const socket = new T.Group();
  socket.name = "Bow sling";
  hero.boneByName.spine_05.add(socket);
  // Fitted to the supplied character: low-centred grip, close to the coat.
  socket.position.set(-0.16, 0.22, -0.09);
  const up = new V(0.88, -0.03, -0.47).normalize();
  const across = up
    .clone()
    .cross(new V(0.47, 0, 0.88))
    .normalize();
  socket.quaternion.setFromRotationMatrix(
    new T.Matrix4().makeBasis(across, up, across.clone().cross(up)),
  );
  // A short low-profile leather mount rests against the coat, not empty space.
  const backing = new T.Mesh(new T.BoxGeometry(0.018, 0.36, 0.067), leather);
  backing.position.set(0.042, -0.025, 0);
  socket.add(backing);
  // Two open leather catches with brass studs, leaving room to take the grip.
  for (const y of [-0.178, 0.122]) {
    const strap = new T.Mesh(new T.BoxGeometry(0.122, 0.043, 0.051), leather);
    strap.position.set(0.043, y, -0.017);
    socket.add(strap);
    const loop = new T.Mesh(
      new T.TorusGeometry(0.033, 0.009, 8, 20, 4.3),
      leather,
    );
    loop.rotation.set(Math.PI / 2, 0, 0.98);
    loop.position.set(0, y, 0);
    socket.add(loop);
    const stud = new T.Mesh(new T.SphereGeometry(0.009, 10, 6), brass);
    stud.position.set(-0.013, y, 0.024);
    socket.add(stud);
  }
  return socket;
}

// Keep the bow fixed in its catches until the glove closes. Lift the grip out,
// sweep it wide of the elbow, and turn the bow upright as it comes forward.
export function slingPath(socket, shoulder, t, grip, aimQ) {
  const home = socket.getWorldQuaternion(new Q());
  const start = socket.localToWorld(new V(0, -0.066, 0));
  const spine = socket.parent.getWorldQuaternion(new Q());
  const outward = new V(0, 0, -1).applyQuaternion(spine);
  const back = new V(0, 1, 0).applyQuaternion(spine);
  const up = new V(1, 0, 0).applyQuaternion(spine);
  const free = ease(t, gripAt, 0.69),
    raise = ease(t, 0.59, 1);
  const arc = shoulder
    .clone()
    .addScaledVector(outward, 0.409)
    .addScaledVector(up, -0.164)
    .addScaledVector(back, -0.052);
  const pivot = new Q().setFromRotationMatrix(
    new T.Matrix4().makeBasis(up.clone().cross(outward), up, outward),
  );
  const rotation = home.slerp(pivot, free).slerp(aimQ, ease(t, 0.55, 0.985));
  const hand = start.lerp(arc, free).lerp(grip, raise);
  hand.addScaledVector(up, 0.078 * Math.sin(Math.PI * free));
  const pole = outward
    .clone()
    .addScaledVector(up, -0.84)
    .addScaledVector(back, 0.32);
  return { hand, rotation, pole, raise };
}
