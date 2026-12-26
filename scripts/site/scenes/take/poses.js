/**
 * Where our photographer stood. Each of these was worked out from the photo itself: corners, doors and windows in the picture
 * were matched to the same corners on the plan, and the camera was solved until they lined up.
 *
 * at: the camera, in feet, on the plan's own grid, with 0 the main floor. turn: which way it faces, in radians (YXZ).
 * f and cy: its lens and its middle, in pixels of the photo at 1200 wide.
 */
export const UP = 9.1; // the second floor, in feet above the first
export const PHOTOS = {
  'interior-04': { room: 'family', at: [16.930, 3.764, 1.460], turn: [2.3144, 0.0109, 0.0045], f: 573.5, cy: 370.3 },
  'detail-03': { room: 'kitchen', at: [-1.358, 4.174, 8.611], turn: [0.7557, 0.0009, -0.0084], f: 588.1, cy: 385.1 },
  'gallery-01': { room: 'kitchen', at: [-9.441, 3.602, 8.246], turn: [2.2134, -0.0142, -0.0216], f: 577.7, cy: 402.3 },
  'detail-02': { room: 'living', at: [-25.301, 4.869, 15.703], turn: [-2.3973, -0.0057, -0.0053], f: 625.0, cy: 351.9 },
  'gallery-02': { room: 'primary', at: [17.467, 13.292, 2.454], turn: [2.3129, -0.0138, -0.0025], f: 572.8, cy: 399.1 },
  'detail-04': { room: 'primary', at: [11.243, 13.291, 27.090], turn: [2.6405, -0.0000, -0.0001], f: 579.7, cy: 390.6 },
  'interior-05': { room: 'primarybath', at: [-8.704, 13.165, 0.786], turn: [-0.8631, -0.0076, 0.0140], f: 586.1, cy: 392.6 },
  'gallery-03': { room: 'back', at: [-14.579, 12.979, 10.770], turn: [0.8533, -0.0013, 0.0007], f: 569.6, cy: 389.4 },
};
/** The drone, 349 feet up. This one lands within three pixels everywhere. */
export const DRONE = { at: [125.93, 348.56, 222.34], turn: [0.6349, -0.9125, -0.0028], f: 801.4, cy: 337.1 };
