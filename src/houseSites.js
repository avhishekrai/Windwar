export const houseSites = [[9,-21],
    [-8, -8.25],
    [23.5, -16], // Bir: allow room for the enlarged roofs, bedrooms and millet terraces.
    [-51, -49],
    [-215, -232],
    [-223, -265],
    [-246, -232],
    [-218, -187],
    [-182, -150],
    [-72, -48],[-8,-32],[-8,-103],
  ];
export function nearHouse(x,z,pad){
  return houseSites.some(([dx,dz])=>x>=dx-6.1-pad&&x<=dx+2.35+pad&&z>=dz-4.95-pad&&z<=dz+3.56+pad);
}
