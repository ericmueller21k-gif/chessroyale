export interface At { x: number; y: number }
export interface Fx { ctx: CanvasRenderingContext2D; sq: number; ms: number; side: 0 | 1; seed: number; up: 1 | -1 }
export interface Look {
  touch?: { ms: number; draw(fx: Fx, from: At, to: readonly At[]): void };
  shot?(fx: Fx, at: At): void;
  field?: { under?: boolean; draw(fx: Fx, at: At, half: { w: number; h: number }, left: number): void };
  wall?(fx: Fx, at: At, width: number, life: number): void;
  end?: { ms: number; draw(fx: Fx, at: At, why: "hit" | "used" | "time" | "broken"): void };
}
