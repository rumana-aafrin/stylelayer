/**
 * Colour-vision-deficiency compensation ("daltonisation") filters.
 *
 * Simulation matrices: Machado, Oliveira & Fernandes (2009), severity 1.0.
 * Correction: shift the information lost under simulation into channels the
 * viewer can distinguish: C = I + E·(I − S). This is a well-known approximation,
 * not a medical device; results vary by person and display.
 */
import type { CvdType } from "../types";

type M3 = [[number, number, number], [number, number, number], [number, number, number]];

const SIMULATION: Record<CvdType, M3> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

const ERROR_SHIFT: Record<CvdType, M3> = {
  protanopia: [[0, 0, 0], [0.7, 1, 0], [0.7, 0, 1]],
  deuteranopia: [[1, 0.7, 0], [0, 0, 0], [0, 0.7, 1]],
  tritanopia: [[1, 0, 0.7], [0, 1, 0.7], [0, 0, 0]],
};

const I: M3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

function mul(a: M3, b: M3): M3 {
  return a.map((row) => [0, 1, 2].map((j) => row[0] * b[0][j]! + row[1] * b[1][j]! + row[2] * b[2][j]!)) as M3;
}
const sub = (a: M3, b: M3): M3 => a.map((r, i) => r.map((v, j) => v - b[i]![j]!)) as M3;
const add = (a: M3, b: M3): M3 => a.map((r, i) => r.map((v, j) => v + b[i]![j]!)) as M3;

export function correctionMatrix(type: CvdType): M3 {
  return add(I, mul(ERROR_SHIFT[type], sub(I, SIMULATION[type])));
}

/** 20 values for an SVG feColorMatrix (4×5, alpha row unchanged). */
export function feColorMatrixValues(type: CvdType): string {
  const m = correctionMatrix(type);
  const rows = m.map((r) => [...r.map((v) => +v.toFixed(4)), 0, 0]);
  rows.push([0, 0, 0, 1, 0]);
  return rows.flat().join(" ");
}

export const cvdFilterId = (type: CvdType) => `sl-cvd-${type}`;
