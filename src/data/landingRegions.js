// Region cards on the landing page. Each card is a crop of a figure image:
// cx, cy = centre of the crop (0 to 1 of the image), zoom = image width / card width.
export const LANDING_REGIONS = [
  { id: 'head-and-neck', label: 'Head & Neck', pose: 'profile', cx: 0.5, cy: 0.38, zoom: 1.15 },
  { id: 'chest-and-upper-back', label: 'Chest & Upper Back', pose: 'half', cx: 0.5, cy: 0.19, zoom: 2.5 },
  { id: 'abdomen-and-lower-back', label: 'Pelvis & Lower Back', pose: 'skeleton', cx: 0.5, cy: 0.5, zoom: 3.1 },
  { id: 'arm-and-hand', label: 'Arm & Hand', pose: 'muscle', cx: 0.21, cy: 0.36, zoom: 1.55 },
  { id: 'leg-and-foot', label: 'Leg & Foot', pose: 'muscle', cx: 0.44, cy: 0.78, zoom: 1.7 },
]