// Shares the joint order used by the terrain foot placement and impact rig.
export function woodland(rabbit, oval, stick, joint) {
  const coat = rabbit ? 0x957658 : 0x644934,
    dark = rabbit ? 0x523b2c : 0x271d19,
    bib = rabbit ? 0xf6e3ca : 0x86664a;
  const n = rabbit ? 0.19 : 0.34;
  oval(-0.14, 0.03, 0, 0.64, 0.41, 0.34, coat, 0, true);
  oval(0.31, 0.07, 0, 0.43, 0.39, 0.31, coat, 0.25, true);
  if (!rabbit) {
    oval(0.16, 0.31, 0, 0.51, 0.207, 0.25, dark, 0.13);
    for (let i = 0; i < 37; i++) {
      const x = -0.46 + i * 0.027;
      stick(
        [x, 0.34, 0],
        [
          x - 0.115,
          0.438 + 0.092 * Math.cos((x - 0.22) * 4) + 0.009 * Math.sin(i * 23),
          0,
        ],
        0.049,
        0.006,
        dark,
      );
    }
  }
  const body = joint();
  oval(0.1, 0.01, 0, 0.37, 0.29, 0.265, coat, 0, true);
  const neck = joint();
  oval(0.055, 0.012, 0, 0.318, 0.28, 0.244, coat, -0.13, true);
  if (rabbit) {
    oval(0.244, -0.063, 0, 0.19, 0.133, 0.15, bib, -0.18);
    oval(0.416, -0.04, 0, 0.036, 0.033, 0.046, 0x825451);
  } else {
    stick([0.12, 0, 0], [0.564, -0.158, 0], 0.229, 0.122, coat);
    oval(0.569, -0.151, 0, 0.063, 0.121, 0.141, 0x593c35);
  }
  for (const s of [-1, 1]) {
    oval(
      0.174,
      0.065,
      s * 0.206,
      rabbit ? 0.059 : 0.037,
      rabbit ? 0.063 : 0.032,
      0.032,
      0x130f0c,
    );
    oval(0.186, 0.083, s * 0.235, 0.01, 0.011, 0.008, 0xffedcd);
    if (rabbit) {
      oval(
        -0.099,
        0.439,
        s * 0.124,
        0.091,
        0.31,
        0.074,
        coat,
        0.24,
        false,
        s * 0.18,
      );
      oval(
        -0.044,
        0.442,
        s * 0.125,
        0.052,
        0.246,
        0.051,
        0xc5857a,
        0.24,
        false,
        s * 0.18,
      );
      for (let i = 0; i < 3; i++)
        stick(
          [0.353, -0.078, s * 0.082],
          [0.3 + i * 0.07, -0.097 + i * 0.041, s * 0.325],
          0.004,
          0.001,
          bib,
        );
    } else {
      oval(
        -0.114,
        0.228,
        s * 0.203,
        0.074,
        0.172,
        0.101,
        dark,
        0.41,
        false,
        s * 0.65,
      );
      oval(0.62, -0.145, s * 0.058, 0.012, 0.04, 0.029, 0x170f0c);
      stick(
        [0.387, -0.219, s * 0.119],
        [0.433, -0.16, s * 0.187],
        0.038,
        0.025,
        0xe6d4ac,
      );
      stick(
        [0.433, -0.16, s * 0.187],
        [0.435, -0.068, s * 0.211],
        0.025,
        0.001,
        0xffefd4,
      );
    }
  }
  const head = joint();
  if (rabbit) oval(-0.124, 0.025, 0, 0.151, 0.142, 0.139, bib);
  else {
    stick([0, 0, 0], [-0.29, -0.097, 0], 0.036, 0.019, dark);
    oval(-0.291, -0.106, 0, 0.066, 0.034, 0.041, dark, 0.5);
  }
  const tail = joint(),
    legs = [];
  for (const back of [false, true]) {
    const hock = back ? -0.09 : 0.02;
    oval(
      back ? 0.042 : 0,
      -0.164,
      0,
      back ? 0.222 : 0.131,
      0.31,
      0.138,
      coat,
      back ? 0.35 : 0,
    );
    stick([0.025, -0.17, 0], [hock, -0.41, 0], 0.107, 0.066, coat);
    const thigh = joint();
    stick([0, 0, 0], [0.022, -0.201, 0], 0.063, 0.045, rabbit ? coat : dark);
    if (rabbit)
      oval(0.105, -0.206, 0, back ? 0.203 : 0.147, 0.061, 0.072, bib, -0.05);
    else
      for (const side of [-1, 1])
        oval(0.049, -0.211, side * 0.036, 0.084, 0.059, 0.035, 0x241e19);
    legs.push({ hock, thigh, foot: joint() });
  }
  return {
    body,
    neck,
    head,
    tail,
    legs,
    n,
    upper: 0.41,
    lower: 0.256,
    height: 0.65,
    width: 0.31,
  };
}
