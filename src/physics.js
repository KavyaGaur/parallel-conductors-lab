// Exact CBSE Class 12 Physics model:
// Force per unit length between two long straight parallel current-carrying conductors:
//   F / l = (mu0 * I1 * I2) / (2 * pi * r)
// where mu0 = 4 * pi * 10^-7 T·m/A
//
// Coupled to a damped spring oscillator so the aluminium foil strips flex smoothly
// when energized and spring back with realistic underdamped oscillation on release.

export const MU_0 = 4 * Math.PI * 1e-7; // T·m/A
export const STRIP_LENGTH_M = 0.40;     // 40 cm vertical exposed foil strip

export const PHYSICS_LIMITS = {
  minCurrent: 1.0,   // A
  maxCurrent: 12.0,  // A
  minSeparation: 0.015, // 1.5 cm
  maxSeparation: 0.100, // 10.0 cm
};

/**
 * Exact force per unit length in N/m.
 */
export function computeForcePerLength(i1, i2, rMeters) {
  const safeR = Math.max(rMeters, 0.004);
  return (MU_0 * i1 * i2) / (2 * Math.PI * safeR);
}

/**
 * Exact magnetic field B (Tesla) produced by current I at distance r (meters).
 */
export function computeMagneticField(current, rMeters) {
  const safeR = Math.max(rMeters, 0.004);
  return (MU_0 * current) / (2 * Math.PI * safeR);
}

/**
 * Maps physical F/l (N/m) into a visually legible midpoint bow amplitude (meters)
 * for the loose thin aluminium foil strips, clamped so attracting strips kiss
 * realistically without clipping violently through each other.
 */
export function forceToTargetDeflection(forcePerLengthNPerM, mode, separationM) {
  // Reference scale: at I1=I2=10A, r=0.03m => F/l = 6.67e-4 N/m = 0.667 mN/m.
  // A loose 40 cm foil strip visibly bows several millimeters to ~1.4 cm.
  const gain = 26.0; // m per (N/m)
  const raw = forcePerLengthNPerM * gain;
  if (mode === "parallel") {
    // Attract inward: cap just shy of half the separation minus foil thickness
    const maxInward = Math.max(0.002, separationM * 0.45);
    return Math.min(raw, maxInward);
  }
  // Repel outward: soft saturation so large currents don't fly off the frame
  const maxOutward = 0.038;
  return -maxOutward * Math.tanh(raw / maxOutward);
}

export class FoilPhysicsState {
  constructor() {
    this.i1 = 6.0;           // A
    this.i2 = 6.0;           // A
    this.separation = 0.045; // m (4.5 cm)
    this.mode = "parallel";  // "parallel" | "antiparallel"
    this.energized = false;  // momentary switch closed?
    this.showVectors = true;

    // Live damped spring state (positive = inward attraction, negative = outward repulsion)
    this.deflection = 0;     // meters at midpoint
    this.velocity = 0;       // m/s
    this.lastDeflectionSign = 0;

    // Computed outputs
    this.forcePerLength = computeForcePerLength(this.i1, this.i2, this.separation);
    this.totalForce = this.forcePerLength * STRIP_LENGTH_M;
    this.bFieldAtOther1 = computeMagneticField(this.i1, this.separation);
    this.bFieldAtOther2 = computeMagneticField(this.i2, this.separation);

    // Subtle air-current shimmer phase when energized or just released
    this.flutterPhase = 0;
  }

  getTargetDeflection() {
    this.forcePerLength = computeForcePerLength(this.i1, this.i2, this.separation);
    this.totalForce = this.forcePerLength * STRIP_LENGTH_M;
    this.bFieldAtOther1 = computeMagneticField(this.i1, this.separation);
    this.bFieldAtOther2 = computeMagneticField(this.i2, this.separation);

    if (!this.energized) return 0;
    return forceToTargetDeflection(this.forcePerLength, this.mode, this.separation);
  }

  /**
   * Fixed-timestep spring-damper update.
   * Returns { crinkleIntensity } so the audio layer can trigger subtle foil crinkle.
   */
  step(dt) {
    const clampedDt = Math.min(dt, 0.05);
    const target = this.getTargetDeflection();

    // Slightly underdamped thin foil response (~2.6 Hz natural freq)
    const stiffness = this.energized ? 155 : 195;
    const damping = this.energized ? 9.5 : 8.2;

    const prevVel = this.velocity;
    const accel = stiffness * (target - this.deflection) - damping * this.velocity;
    this.velocity += accel * clampedDt;
    this.deflection += this.velocity * clampedDt;

    // Soft clamp so attracting strips never pass through each other
    const maxInward = Math.max(0.002, this.separation * 0.455);
    if (this.deflection > maxInward) {
      this.deflection = maxInward;
      if (this.velocity > 0) this.velocity *= -0.22;
    }

    // Advance subtle micro-flutter phase
    this.flutterPhase += clampedDt * (this.energized ? 14.0 : 3.2);

    const deltaVel = Math.abs(this.velocity - prevVel);
    return {
      target,
      deflection: this.deflection,
      speed: Math.abs(this.velocity),
      crinkleImpulse: deltaVel,
    };
  }
}
