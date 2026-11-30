/**
 * Second-order spring-damper dynamics for organic, inertia-aware animation.
 *
 * Uses analytical/semi-implicit critically-damped spring integration so
 * transitions are smooth, velocity-continuous, and never robotic.
 */
export class SpringChannel {
  public value: number;
  public velocity = 0;
  public target: number;
  public readonly omega: number;
  public readonly damping: number;

  constructor(initial = 0, omega = 10, damping = 1.0) {
    this.value = initial;
    this.target = initial;
    this.omega = omega;
    this.damping = damping;
  }

  public setTarget(target: number): void {
    this.target = target;
  }

  public step(dt: number): number {
    // Clamp dt to avoid numerical instability when tab regains focus
    const clampedDt = Math.min(Math.max(dt, 0.0001), 0.05);
    const displacement = this.value - this.target;
    const accel = -2 * this.damping * this.omega * this.velocity - this.omega * this.omega * displacement;
    this.velocity += accel * clampedDt;
    this.value += this.velocity * clampedDt;
    return this.value;
  }

  public snap(val: number): void {
    this.value = val;
    this.target = val;
    this.velocity = 0;
  }
}

export class SpringBank<T extends string> {
  private channels = new Map<T, SpringChannel>();

  public define(key: T, initial: number, omega: number, damping = 1.0): void {
    this.channels.set(key, new SpringChannel(initial, omega, damping));
  }

  public setTarget(key: T, target: number): void {
    const ch = this.channels.get(key);
    if (ch) ch.setTarget(target);
  }

  public get(key: T): number {
    return this.channels.get(key)?.value ?? 0;
  }

  public stepAll(dt: number): void {
    for (const ch of this.channels.values()) {
      ch.step(dt);
    }
  }
}
