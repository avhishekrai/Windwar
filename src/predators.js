// Joint origins match the shared quadruped rig. The jaw pivots independently.
export function predator(bear, oval, stick, profile, joint) {
  const coat = bear ? 0x69452e : 0x887e71,
    dark = bear ? 0x40291e : 0x454342,
    bib = bear ? 0xac8059 : 0xe4dac3,
    black = 0x181516;
  const n = bear ? 0.32 : 0.39,
    upper = bear ? 0.44 : 0.52,
    lower = bear ? 0.29 : 0.34;
  profile(
    bear
      ? [
          [-0.81, 0.03, 0, 0],
          [-0.72, 0.025, 0.298, 0.268],
          [-0.48, 0, 0.418, 0.376],
          [-0.16, -0.022, 0.433, 0.39],
          [0.14, -0.014, 0.457, 0.397],
          [0.39, 0.06, 0.502, 0.383],
          [0.6, 0.046, 0.413, 0.306],
          [0.74, 0, 0, 0],
        ]
      : [
          [-0.73, 0.04, 0, 0],
          [-0.6, 0.04, 0.219, 0.182],
          [-0.4, 0.038, 0.252, 0.221],
          [-0.15, 0.05, 0.217, 0.163],
          [0.12, -0.012, 0.298, 0.214],
          [0.38, 0, 0.325, 0.22],
          [0.6, 0.046, 0.217, 0.172],
          [0.68, 0.04, 0, 0],
        ],
    coat,
    !bear,
  );
  if (bear) oval(0.33, 0.328, 0, 0.335, 0.248, 0.312, coat, 0.18);
  else oval(-0.054, 0.196, 0, 0.613, 0.104, 0.159, dark, -0.022);
  const body = joint();
  profile(
    [
      [-0.14, 0.01, 0, 0],
      [0, 0, bear ? 0.39 : 0.273, bear ? 0.33 : 0.237],
      [n * 0.56, 0, bear ? 0.342 : 0.251, bear ? 0.286 : 0.205],
      [n, 0.023, bear ? 0.234 : 0.169, bear ? 0.227 : 0.151],
      [n + 0.106, 0.03, 0, 0],
    ],
    coat,
    !bear,
  );
  if (!bear) {
    oval(0.152, -0.156, 0, 0.281, 0.111, 0.171, bib, 0.19);
    for (const s of [-1, 1])
      for (let i = 0; i < 7; i++)
        stick(
          [0.27, 0.125 - i * 0.037, s * 0.135],
          [0.014, 0.195 - i * 0.063, s * 0.222],
          0.068,
          0.005,
          i < 4 ? dark : bib,
        );
  }
  const neck = joint();
  const w = bear ? 0.231 : 0.158;
  oval(
    0.085,
    0.052,
    0,
    bear ? 0.262 : 0.209,
    bear ? 0.223 : 0.172,
    w,
    coat,
    -0.08,
  );
  oval(0.234, 0.011, 0, 0.149, 0.112, w * 0.79, bear ? bib : coat, -0.16);
  stick([0.19, 0.014, 0], [0.442, -0.039, 0], w * 0.68, w * 0.414, bib);
  oval(0.447, -0.032, 0, 0.056, 0.057, w * 0.458, black, -0.22);
  for (const s of [-1, 1]) {
    if (bear) {
      oval(-0.051, 0.224, s * 0.174, 0.079, 0.103, 0.082, dark);
      oval(0.004, 0.237, s * 0.177, 0.035, 0.061, 0.053, 0x31201a);
    } else {
      stick(
        [0.016, 0.142, s * 0.096],
        [-0.044, 0.37, s * 0.148],
        0.089,
        0.008,
        dark,
      );
      stick(
        [0.065, 0.173, s * 0.103],
        [-0.02, 0.334, s * 0.143],
        0.054,
        0.003,
        0xbd907d,
      );
      oval(0.129, 0.009, s * 0.104, 0.136, 0.07, 0.058, bib, -0.28);
    }
    const side = s * w * 0.794;
    oval(0.202, 0.092, side, 0.061, 0.029, 0.025, dark, 0.22);
    oval(0.222, 0.069, side, 0.028, 0.021, 0.023, black);
    oval(
      0.234,
      0.07,
      side + s * 0.016,
      0.015,
      0.014,
      0.008,
      bear ? 0x754a28 : 0xe0a541,
    );
    oval(0.241, 0.07, side + s * 0.02, 0.009, 0.012, 0.006, black);
    oval(0.244, 0.079, side + s * 0.024, 0.004, 0.004, 0.004, 0xffffff);
    stick(
      [0.394, -0.078, s * w * 0.318],
      [0.407, -0.147, s * w * 0.298],
      0.014,
      0.002,
      0xffecd1,
    );
  }
  oval(0.293, -0.083, 0, 0.151, 0.027, w * 0.434, 0x29171a, -0.04);
  const head = joint();
  oval(0.025, -0.003, 0, 0.064, 0.058, w * 0.53, coat);
  oval(0.146, -0.019, 0, 0.172, 0.044, w * 0.48, bib, -0.045);
  oval(0.143, 0.012, 0, 0.15, 0.026, w * 0.428, 0x683838);
  const jaw = joint();
  if (bear) oval(-0.119, -0.037, 0, 0.116, 0.089, 0.086, dark);
  else {
    oval(-0.26, -0.088, 0, 0.369, 0.105, 0.103, coat, 0.354);
    oval(-0.562, -0.21, 0, 0.224, 0.079, 0.083, dark, 0.487);
  }
  const tail = joint(),
    legs = [];
  for (const back of [false, true]) {
    const hock = back ? -0.124 : 0.019,
      r = bear ? 0.145 : 0.088;
    oval(
      back ? 0.052 : 0,
      -0.112,
      0,
      bear ? 0.202 : back ? 0.169 : 0.116,
      bear ? 0.327 : 0.279,
      r * 1.22,
      coat,
      back ? 0.29 : -0.19,
    );
    stick([back ? 0.107 : 0, -0.192, 0], [hock, -upper, 0], r, r * 0.66, coat);
    oval(hock, -upper, 0, r * 0.74, r * 0.76, r * 0.73, coat);
    const thigh = joint();
    stick(
      [0, 0, 0],
      [0.029, -lower + 0.058, 0],
      r * 0.66,
      r * 0.524,
      bear ? dark : bib,
    );
    oval(
      0.065,
      -lower + 0.058,
      0,
      r * 1.09,
      0.068,
      r * 0.849,
      bear ? dark : bib,
    );
    for (let i = -1.5; i <= 1.5; i++) {
      oval(
        0.094 + r * 0.55,
        -lower + 0.043,
        i * r * 0.397,
        r * 0.49,
        0.042,
        r * 0.26,
        bear ? dark : coat,
      );
      if (bear)
        stick(
          [0.209, -lower + 0.064, i * r * 0.397],
          [0.28, -lower + 0.007, i * r * 0.397],
          0.016,
          0.002,
          0xbda887,
        );
    }
    legs.push({ thigh, foot: joint(), hock });
  }
  return {
    body,
    head,
    neck,
    tail,
    jaw,
    legs,
    n,
    upper,
    lower,
    height: upper + lower - 0.015,
    width: bear ? 0.382 : 0.22,
    stance: bear ? 0.224 : 0.14,
  };
}
