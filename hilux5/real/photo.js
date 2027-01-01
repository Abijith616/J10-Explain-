// The camera that took "Real hilux 2026.png", solved from 24 left/right point pairs, both hubs and the plate width.
// It turns photo pixels into lines in space, so outlines can be traced on the photo and land on the right spot of the truck.
import { V } from './kit.js';
export const LIFT = .055;                                                   // the body is modelled this much below its real height
const C = V(14.5297, 1.2055, -5.8441), yaw = 2.7469038, pit = -.0216433, rol = .0207208; export const F = 5073.9, W = 1114, H = 682, PP = [557.005, 341.004];
const d = V(Math.cos(pit) * Math.cos(yaw), Math.sin(pit), Math.cos(pit) * Math.sin(yaw)), r0 = d.clone().cross(V(0, 1, 0)).normalize(), u0 = r0.clone().cross(d), R = r0.clone().multiplyScalar(Math.cos(rol)).addScaledVector(u0, Math.sin(rol)), U = u0.clone().multiplyScalar(Math.cos(rol)).addScaledVector(r0, -Math.sin(rol));
export const cam = { C, d, U };
// model point (right half, z >= 0) -> pixel of its twin on the near side
export const photo = p => { const v = V(p.x, p.y + LIFT, -p.z).sub(C), w = v.dot(d); return [PP[0] + F * v.dot(R) / w, PP[1] - F * v.dot(U) / w]; };
const ray = ([x, y]) => d.clone().addScaledVector(R, (x - PP[0]) / F).addScaledVector(U, -(y - PP[1]) / F);
export const onPlane = (px, a, b, c) => { const m = p => V(p.x, p.y + LIFT, -p.z), A = m(a), n = m(b).sub(A).cross(m(c).sub(A)), v = ray(px), q = C.clone().addScaledVector(v, A.clone().sub(C).dot(n) / v.dot(n)); return V(q.x, q.y - LIFT, -q.z); };
// crops used while tracing: [pixel in the enlarged crop] -> photo pixel
export const f1 = (x, y) => [x / 4, 190 + y / 4], f2 = (x, y) => [300 + x / 4, 190 + y / 4];
