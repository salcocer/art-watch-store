// The base watch photos the studio draws on (public/estudio/<material>/), and
// where the dial and hands go in each. Measured once on those photos; if a
// photo changes, measure it again. Pixels of the photo; th in radians.

export type Material = "leather" | "steel";
export const PHOTOS = ["1-banner", "detalle", "muneca", "muneca-2"] as const;
export type PhotoName = (typeof PHOTOS)[number];

type P = [number, number];
export type Measure = {
  /** Clockwise turn of 12 o'clock in the photo, in degrees. */
  roll: number;
  dial: { c: P; a: number; b: number; th: number };
  /** Scale of the hands' shadows. */
  k: number;
  hands: { hub: P; h: P; ht: P; m: P; mt: P; s: P; st: P; wh: number; wm: number; ws: number; hr: number };
};

export const MATERIALS: Record<Material, { folder: string; label: string; strap: string; photos: Record<PhotoName, Measure> }> = {
  leather: { folder: "cuero", label: "Piel marrón, caja fina", strap: "con correa de piel marrón", photos: {
    "1-banner": { roll: 2, dial: { c: [1987.3, 624.2], a: 274.9, b: 284.5, th: 0.3762 }, k: 0.3345, hands: { hub: [1987.35, 624.21], h: [1881.53, 541.79], ht: [2015.39, 646.06], m: [2175.84, 529.97], mt: [1955.56, 640.11], s: [1867.45, 814.51], st: [2014.85, 580.21], wh: 14.45, wm: 13.34, ws: 3.7633, hr: 10.45 } },
    "detalle": { roll: 6, dial: { c: [938.0, 982.5], a: 790.8, b: 801.1, th: 0.8974 }, k: 1.0525, hands: { hub: [938.0, 982.47], h: [607.86, 723.22], ht: [1025.94, 1051.54], m: [1520.62, 665.96], mt: [839.74, 1035.85], s: [606.0, 1528.47], st: [1016.0, 840.47], wh: 45.47, wm: 41.97, ws: 11.84, hr: 32.89 } },
    "muneca": { roll: 0, dial: { c: [989.7, 945.6], a: 324.5, b: 316.4, th: 1.7252 }, k: 0.3863, hands: { hub: [989.73, 945.62], h: [858.13, 855.26], ht: [1023.56, 968.85], m: [1201.14, 825.06], mt: [954.07, 965.95], s: [870.99, 1147.55], st: [1020.06, 893.62], wh: 16.69, wm: 15.4, ws: 4.3459, hr: 12.07 } },
    "muneca-2": { roll: 90, dial: { c: [992.9, 841.8], a: 316.0, b: 296.6, th: -0.1734 }, k: 0.408, hands: { hub: [992.89, 841.78], h: [1102.5, 705.86], ht: [965.68, 875.52], m: [1147.51, 1047.08], mt: [966.81, 807.16], s: [749.35, 726.51], st: [1054.42, 863.45], wh: 17.62, wm: 16.27, ws: 4.5895, hr: 12.75 } },
  } },
  steel: { folder: "acero", label: "Acero, bisel estriado", strap: "caja y brazalete de acero", photos: {
    "1-banner": { roll: 2, dial: { c: [1816.1, 619.1], a: 251.0, b: 280.4, th: 0.2776 }, k: 0.3621, hands: { hub: [1816.07, 619.06], h: [1706.86, 531.02], ht: [1846.03, 643.21], m: [2017.87, 512.62], mt: [1782.04, 637.01], s: [1690.67, 808.26], st: [1847.97, 571.76], wh: 15.64, wm: 14.44, ws: 4.0742, hr: 11.32 } },
    "detalle": { roll: 9, dial: { c: [959.1, 946.4], a: 758.9, b: 825.8, th: 0.6173 }, k: 1.0, hands: { hub: [959.13, 946.45], h: [656.13, 641.45], ht: [1004.13, 1003.45], m: [1579.13, 657.45], mt: [885.13, 991.45], st: [1071.13, 798.45], s: [526.13, 1523.45], wh: 40.0, wm: 36.0, ws: 11.0, hr: 33.0 } },
    "muneca": { roll: 0, dial: { c: [982.9, 934.8], a: 301.3, b: 298.3, th: 1.6689 }, k: 0.3979, hands: { hub: [982.91, 934.83], h: [848.73, 832.22], ht: [1016.49, 960.51], m: [1202.19, 813.4], mt: [945.93, 955.31], s: [850.31, 1146.3], st: [1022.78, 872.43], wh: 17.19, wm: 15.86, ws: 4.4759, hr: 12.43 } },
    "muneca-2": { roll: 90, dial: { c: [980.8, 844.4], a: 264.2, b: 306.3, th: 1.5007 }, k: 0.3944, hands: { hub: [980.84, 844.39], h: [1096.56, 717.26], ht: [952.63, 875.38], m: [1132.4, 1040.38], mt: [955.2, 811.24], s: [744.55, 726.25], st: [1043.24, 877.32], wh: 17.04, wm: 15.73, ws: 4.4371, hr: 12.33 } },
  } },
};
