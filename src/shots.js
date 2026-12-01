import * as THREE from 'three';
import { sound } from './audio.js';

// Comprehensive 20+ Shot Definitions
export const SHOT_DEFINITIONS = {
  // 1. YORKER SPECIALS
  helicopter: {
    id: 'helicopter',
    name: 'Helicopter Shot',
    label: 'MSD Signature Helicopter Six',
    length: 'yorker',
    dir: 'leg',
    dirAngle: 38,
    minElevation: 32,
    maxElevation: 46,
    powerMultiplier: 1.55,
    loftBonus: 1.2
  },
  flick_off_toes: {
    id: 'flick_off_toes',
    name: 'Flick Off Toes',
    label: 'Wristy Whip Off The Toes',
    length: 'yorker',
    dir: 'leg',
    dirAngle: 62,
    minElevation: 10,
    maxElevation: 22,
    powerMultiplier: 1.22
  },
  yorker_squeeze: {
    id: 'yorker_squeeze',
    name: 'Yorker Squeeze',
    label: 'Late Squeeze Past Point / Gully',
    length: 'yorker',
    dir: 'off',
    dirAngle: -78,
    minElevation: 5,
    maxElevation: 14,
    powerMultiplier: 1.15
  },
  dig_out: {
    id: 'dig_out',
    name: 'Dig-Out Push',
    label: 'Jam-Down Dig-Out Past Bowler',
    length: 'yorker',
    dir: 'straight',
    dirAngle: 0,
    minElevation: 3,
    maxElevation: 8,
    powerMultiplier: 0.85
  },
  paddle_scoop: {
    id: 'paddle_scoop',
    name: 'Paddle Scoop',
    label: 'Dilscoop / Ramp Scoop Over Keeper',
    length: 'yorker',
    dir: 'behind',
    dirAngle: 165,
    minElevation: 38,
    maxElevation: 54,
    powerMultiplier: 1.48,
    loftBonus: 1.3
  },

  // 2. FULL PITCH SHOTS
  cover_drive: {
    id: 'cover_drive',
    name: 'Cover Drive',
    label: 'Textbook Grounded Cover Drive',
    length: 'full',
    dir: 'off',
    dirAngle: -48,
    minElevation: 4,
    maxElevation: 14,
    powerMultiplier: 1.28
  },
  lofted_cover_drive: {
    id: 'lofted_cover_drive',
    name: 'Lofted Cover Drive',
    label: 'Glorious Lofted Drive Over Covers',
    length: 'full',
    dir: 'off',
    dirAngle: -45,
    minElevation: 26,
    maxElevation: 38,
    powerMultiplier: 1.45,
    loftBonus: 1.25
  },
  inside_out_loft: {
    id: 'inside_out_loft',
    name: 'Inside-Out Loft',
    label: 'Inside-Out Maximum Over Extra Cover',
    length: 'full',
    dir: 'off',
    dirAngle: -34,
    minElevation: 30,
    maxElevation: 42,
    powerMultiplier: 1.48
  },
  straight_drive: {
    id: 'straight_drive',
    name: 'Straight Drive',
    label: 'Masterful Straight Drive Past Mid-Off',
    length: 'full',
    dir: 'straight',
    dirAngle: 0,
    minElevation: 4,
    maxElevation: 12,
    powerMultiplier: 1.32
  },
  straight_loft: {
    id: 'straight_loft',
    name: 'Downtown Loft',
    label: 'Towering Six Down The Ground',
    length: 'full',
    dir: 'straight',
    dirAngle: 5,
    minElevation: 34,
    maxElevation: 46,
    powerMultiplier: 1.52,
    loftBonus: 1.25
  },
  on_drive: {
    id: 'on_drive',
    name: 'On Drive',
    label: 'Silky On-Drive Past Mid-On',
    length: 'full',
    dir: 'leg',
    dirAngle: 28,
    minElevation: 5,
    maxElevation: 15,
    powerMultiplier: 1.25
  },
  pickup_six: {
    id: 'pickup_six',
    name: 'Pick-Up Six',
    label: 'Effortless Pick-Up Flick Over Midwicket',
    length: 'full',
    dir: 'leg',
    dirAngle: 56,
    minElevation: 32,
    maxElevation: 44,
    powerMultiplier: 1.5,
    loftBonus: 1.2
  },
  reverse_sweep: {
    id: 'reverse_sweep',
    name: 'Reverse Sweep',
    label: 'Audacious Reverse Sweep Past Point',
    length: 'full',
    dir: 'behind',
    dirAngle: -125,
    minElevation: 12,
    maxElevation: 26,
    powerMultiplier: 1.3
  },

  // 3. GOOD LENGTH SHOTS
  square_drive: {
    id: 'square_drive',
    name: 'Square Drive',
    label: 'Crisp Square Drive Piercing Point',
    length: 'good',
    dir: 'off',
    dirAngle: -68,
    minElevation: 5,
    maxElevation: 15,
    powerMultiplier: 1.2
  },
  backfoot_punch: {
    id: 'backfoot_punch',
    name: 'Backfoot Punch',
    label: 'High-Elbow Backfoot Punch Through Covers',
    length: 'good',
    dir: 'off',
    dirAngle: -42,
    minElevation: 6,
    maxElevation: 16,
    powerMultiplier: 1.25
  },
  forward_defense: {
    id: 'forward_defense',
    name: 'Forward Defense',
    label: 'Solid Forward Defense Right In Middle',
    length: 'good',
    dir: 'straight',
    dirAngle: -5,
    minElevation: 2,
    maxElevation: 5,
    powerMultiplier: 0.15
  },
  midwicket_flick: {
    id: 'midwicket_flick',
    name: 'Mid-Wicket Flick',
    label: 'Wrist Roll Into The Mid-Wicket Pocket',
    length: 'good',
    dir: 'leg',
    dirAngle: 48,
    minElevation: 6,
    maxElevation: 18,
    powerMultiplier: 1.22
  },
  leg_glance: {
    id: 'leg_glance',
    name: 'Leg Glance',
    label: 'Delicate Leg Glance Down To Fine Leg',
    length: 'good',
    dir: 'behind',
    dirAngle: 135,
    minElevation: 4,
    maxElevation: 12,
    powerMultiplier: 1.15
  },

  // 4. SHORT PITCH SHOTS
  square_cut: {
    id: 'square_cut',
    name: 'Square Cut',
    label: 'Ferocious Square Cut Slicing Deep Point',
    length: 'short',
    dir: 'off',
    dirAngle: -88,
    minElevation: 8,
    maxElevation: 22,
    powerMultiplier: 1.32
  },
  late_cut: {
    id: 'late_cut',
    name: 'Late Cut',
    label: 'Deft Late Cut Under The Gully Fielder',
    length: 'short',
    dir: 'behind',
    dirAngle: -115,
    minElevation: 4,
    maxElevation: 14,
    powerMultiplier: 1.18
  },
  slash_third_man: {
    id: 'slash_third_man',
    name: 'Slash Over Point',
    label: 'Aerial Slash Flown Over Backward Point',
    length: 'short',
    dir: 'behind',
    dirAngle: -130,
    minElevation: 24,
    maxElevation: 36,
    powerMultiplier: 1.38
  },
  pull_shot: {
    id: 'pull_shot',
    name: 'Pull Shot',
    label: 'Mighty Front-Foot Pull Into The Ropes',
    length: 'short',
    dir: 'leg',
    dirAngle: 78,
    minElevation: 14,
    maxElevation: 26,
    powerMultiplier: 1.38
  },
  lofted_pull: {
    id: 'lofted_pull',
    name: 'Flat-Batted Pull',
    label: 'Explosive Six Over Deep Square Leg',
    length: 'short',
    dir: 'leg',
    dirAngle: 72,
    minElevation: 30,
    maxElevation: 44,
    powerMultiplier: 1.54,
    loftBonus: 1.25
  },

  // 5. BOUNCER SPECIALS
  upper_cut: {
    id: 'upper_cut',
    name: 'Upper Cut',
    label: 'Sachin / Sehwag Upper Cut Over Third Man',
    length: 'bouncer',
    dir: 'behind',
    dirAngle: -135,
    minElevation: 34,
    maxElevation: 48,
    powerMultiplier: 1.48,
    loftBonus: 1.25
  },
  hook_shot: {
    id: 'hook_shot',
    name: 'Hook Shot',
    label: 'Aggressive Hook Shot Scenting The Sky',
    length: 'bouncer',
    dir: 'behind',
    dirAngle: 122,
    minElevation: 32,
    maxElevation: 46,
    powerMultiplier: 1.45,
    loftBonus: 1.2
  },
  duck_leave: {
    id: 'duck_leave',
    name: 'Duck & Weave',
    label: 'Cool Duck Under Lethal Helmet Bouncer',
    length: 'bouncer',
    dir: 'defense',
    dirAngle: 0,
    minElevation: 0,
    maxElevation: 0,
    powerMultiplier: 0.0
  },
  defend: {
    id: 'defend',
    name: 'Forward Defense',
    label: 'Solid Forward Defense',
    length: 'good',
    dir: 'defense',
    dirAngle: -5,
    minElevation: 2,
    maxElevation: 5,
    powerMultiplier: 0.15
  }
};

export class ShotSystem {
  constructor(physics, characters) {
    this.physics = physics;
    this.characters = characters;
    this.shotsHistory = [];
    this.hasSwungThisBall = false;
  }

  resetForDelivery() {
    this.hasSwungThisBall = false;
  }

  executeShot(requestedShotType, strokePower = 1.0, aimVector = null) {
    const ball = this.physics.ball;
    const delivery = this.physics.delivery;

    if (this.physics.ballState !== 'in_flight_to_bat') {
      return null;
    }

    // Ignore accidental inputs immediately on release before ball enters batsman half
    if (ball.pos.z < 1.5) {
      return null;
    }

    // One committed swing per delivery prevents key-mash / repeat double swings
    if (this.hasSwungThisBall) {
      return null;
    }
    this.hasSwungThisBall = true;

    const lengthType = delivery ? delivery.lengthType : 'good';
    const lineType = (delivery && delivery.targetX < -0.1) ? 'off' : ((delivery && delivery.targetX > 0.1) ? 'leg' : 'middle');

    let shotType = requestedShotType;
    if (!shotType || shotType === 'auto') {
      shotType = this.classifyShotFromVector(aimVector, lengthType, lineType, strokePower);
    }
    if (!shotType || !SHOT_DEFINITIONS[shotType]) {
      shotType = 'cover_drive';
    }

    const shotDef = SHOT_DEFINITIONS[shotType];
    this.characters.playShot(shotType, strokePower);

    // -----------------------------------------------------------
    // TIMING & PERFECT SHOT METER LOGIC
    // In Easy: Perfect meter has high range (75%), easy sixes!
    // In Expert: Perfect meter is needle-thin (7%). Must be TOO PERFECT for six!
    // -----------------------------------------------------------
    const idealZ = 8.95;
    const ballZ = ball.pos.z;
    const ballVz = Math.max(ball.vel.z, 15);

    const dtMs = Math.round(((ballZ - idealZ) / ballVz) * 1000);
    const zDiff = Math.abs(ballZ - idealZ);

    const diffSettings = this.physics.difficulty;
    const perfectWindowZ = diffSettings.perfectWindowZ; // Easy: 0.82m, Med: 0.38m, Hard: 0.18m, Expert: 0.075m
    const isExpert = (diffSettings.id === 'expert');
    const isEasy = (diffSettings.id === 'easy');

    // Factor batsman's lateral footwork / guard positioning (righty vs lefty stance)
    const isLefty = this.characters && this.characters.handedness === 'left';
    const batsmanX = (this.characters && this.characters.getBatsmanX)
      ? this.characters.getBatsmanX()
      : (isLefty ? -0.22 : 0.22);
    const batCenterline = isLefty ? (batsmanX + 0.22) : (batsmanX - 0.22);
    const lateralDiff = Math.abs(ball.pos.x - batCenterline);

    // If player positioned themselves well in line with delivery, sweet-spot window gets a generous bonus!
    const footworkBonus = (lateralDiff < 0.20) ? 1.25 : (lateralDiff > 0.55 ? 0.82 : 1.0);
    const effectivePerfectWindow = perfectWindowZ * footworkBonus;

    // Meter Hit Percentage (-100% to +100%)
    const meterHitPercent = Math.max(-100, Math.min(100, Math.round(((ballZ - idealZ) / 0.85) * 100)));

    let timing = 'perfect';
    let timingLabel = 'PERFECT TIMING';
    let contactType = 'sweet_spot';
    let exitSpeedMultiplier = 1.0;

    // Out of bounds miss checks
    if (ballZ < 7.3) {
      sound.playWhoosh();
      return {
        hit: false,
        reason: 'miss_early',
        shotName: shotDef.name,
        timing: 'early',
        meterHitPercent,
        feedback: `WAY TOO EARLY! (${dtMs}ms)`
      };
    } else if (ballZ > 10.4) {
      sound.playWhoosh();
      return {
        hit: false,
        reason: 'miss_late',
        shotName: shotDef.name,
        timing: 'late',
        meterHitPercent,
        feedback: `WAY TOO LATE! (+${dtMs}ms)`
      };
    }

    // Check if inside the PERFECT METER zone
    if (zDiff <= effectivePerfectWindow) {
      timing = 'perfect';
      timingLabel = `PERFECT (${dtMs > 0 ? '+' : ''}${dtMs}ms)`;
      
      // Full power boost: easy sixes on Easy, earned sixes on Expert!
      exitSpeedMultiplier = isEasy ? 1.40 : 1.32;
      contactType = 'sweet_spot';
      sound.playBatHit('perfect', 1.0);
    } else if (ballZ > idealZ) {
      // Late
      if (zDiff <= effectivePerfectWindow * 2.5) {
        timing = 'good';
        timingLabel = `GOOD (+${dtMs}ms)`;
        // In Expert, if not too perfect, cannot hit a six (caps speed below rope distance)
        exitSpeedMultiplier = isExpert ? 0.78 : (isEasy ? 1.25 : 0.95);
        contactType = 'thick_edge';
        sound.playBatHit('perfect', 0.85);
      } else {
        timing = 'late';
        timingLabel = `LATE (+${dtMs}ms)`;
        exitSpeedMultiplier = isExpert ? 0.60 : 0.70;
        contactType = (Math.random() > 0.4) ? 'edge' : 'thick_edge';
        sound.playBatHit('edge', 0.8);
      }
    } else {
      // Early
      if (zDiff <= effectivePerfectWindow * 2.5) {
        timing = 'good';
        timingLabel = `GOOD (${dtMs}ms)`;
        exitSpeedMultiplier = isExpert ? 0.78 : (isEasy ? 1.25 : 0.95);
        contactType = 'sweet_spot';
        sound.playBatHit('perfect', 0.85);
      } else {
        timing = 'early';
        timingLabel = `EARLY (${dtMs}ms)`;
        exitSpeedMultiplier = isExpert ? 0.58 : 0.66;
        contactType = (Math.random() > 0.5) ? 'leading_edge' : 'toe';
        sound.playBatHit('edge', 0.75);
      }
    }

    if (shotType === 'defend' || shotType === 'forward_defense') {
      timingLabel = `SOLID DEFENSE (${dtMs > 0 ? '+' : ''}${dtMs}ms)`;
      sound.playBatHit('defend', 0.6);
    } else if (shotType === 'duck_leave') {
      timingLabel = `CONTROLLED LEAVE`;
      return {
        hit: false,
        reason: 'left_ball',
        shotName: 'Duck & Leave',
        timing: 'good',
        meterHitPercent: 0,
        feedback: 'Well Left! Let the bouncer sail through.'
      };
    }

    // -----------------------------------------------------------
    // EXIT VELOCITY & SIX CLEARANCE
    // -----------------------------------------------------------
    const incomingSpeedKmh = delivery ? delivery.speedKmh : 138;
    const incomingSpeedMs = incomingSpeedKmh * (1000 / 3600);

    const powerScaled = Math.max(0.35, Math.min(strokePower, 1.0));
    const powerPercent = Math.round(powerScaled * 100);

    let baseExitSpeedMs = (incomingSpeedMs * 0.42 + 35 * powerScaled) * shotDef.powerMultiplier * exitSpeedMultiplier;

    if (shotType === 'defend' || shotType === 'forward_defense') {
      baseExitSpeedMs = 5.0 + Math.random() * 3.5;
    } else {
      baseExitSpeedMs = Math.max(16, Math.min(baseExitSpeedMs, 47.5));
    }

    // In Expert mode: non-perfect shots are hard-capped so they CANNOT clear the 68m boundary!
    if (isExpert && timing !== 'perfect' && baseExitSpeedMs > 34.0) {
      baseExitSpeedMs = 33.5 + Math.random() * 1.5; // Travels 50-60m max (caught or 2/4 runs)
    }

    // In Easy mode: any decent lofted stroke carries with high distance
    if (isEasy && timing === 'perfect' && (shotDef.loftBonus || powerScaled > 0.6)) {
      baseExitSpeedMs = Math.max(baseExitSpeedMs, 39.5); // Guarantees 78m - 98m six!
    }

    let angleDeg = shotDef.dirAngle;
    let elevationDeg = shotDef.minElevation + (shotDef.maxElevation - shotDef.minElevation) * Math.random();

    if (contactType === 'edge') {
      angleDeg = -88 + (Math.random() - 0.5) * 22;
      elevationDeg = 14 + Math.random() * 14;
    } else if (contactType === 'leading_edge') {
      angleDeg = -32 + (Math.random() - 0.5) * 30;
      elevationDeg = 36 + Math.random() * 18;
    }

    const angleRad = (angleDeg * Math.PI) / 180;
    const elevRad = (elevationDeg * Math.PI) / 180;

    const horizSpeed = baseExitSpeedMs * Math.cos(elevRad);
    const vx = horizSpeed * Math.sin(angleRad);
    const vy = baseExitSpeedMs * Math.sin(elevRad);
    const vz = -horizSpeed * Math.cos(angleRad);

    const exitVelocityVector = new THREE.Vector3(vx, vy, vz);

    const projectedDistance = Math.round((baseExitSpeedMs * baseExitSpeedMs * Math.sin(2 * elevRad)) / 9.81);
    const exitSpeedKmh = Math.round(baseExitSpeedMs * 3.6);

    const shotTelemetry = {
      hit: true,
      shotType,
      shotName: shotDef.name,
      shotLabel: shotDef.label,
      timing,
      timingLabel,
      dtMs,
      powerPercent,
      meterHitPercent,
      perfectMeterPercent: diffSettings.perfectMeterPercent,
      contactType,
      exitSpeedKmh,
      elevationDeg: Math.round(elevationDeg),
      angleDeg: Math.round(angleDeg),
      projectedDistance: Math.max(10, projectedDistance),
      wagonAngle: (angleDeg + 360) % 360,
      timestamp: Date.now()
    };

    this.physics.hitBall(exitVelocityVector, shotTelemetry);
    this.shotsHistory.push(shotTelemetry);
    return shotTelemetry;
  }

  classifyShotFromVector(vec, lengthType = 'good', lineType = 'middle', power = 1.0) {
    if (!vec) return 'straight_drive';

    const { x, y } = vec;
    const isAerial = (y < -0.4) || (power > 0.85);
    const isDefense = (y > 0.58) && (power < 0.6);

    if (isDefense) {
      if (lengthType === 'bouncer') return 'duck_leave';
      return 'forward_defense';
    }

    if (lengthType === 'bouncer') {
      if (x < -0.3) return 'upper_cut';
      if (x > 0.3) return 'hook_shot';
      if (isAerial) return 'upper_cut';
      return 'duck_leave';
    }

    if (lengthType === 'yorker') {
      if (x > 0.25) return isAerial ? 'helicopter' : 'flick_off_toes';
      if (x < -0.25) return 'yorker_squeeze';
      if (y < -0.65) return 'paddle_scoop';
      return 'dig_out';
    }

    if (lengthType === 'short') {
      if (x < -0.5) return (y < -0.2) ? 'slash_third_man' : 'square_cut';
      if (x < -0.2) return 'late_cut';
      if (x > 0.2) return isAerial ? 'lofted_pull' : 'pull_shot';
      return 'backfoot_punch';
    }

    if (lengthType === 'full') {
      if (x < -0.6) return 'reverse_sweep';
      if (x < -0.3) return isAerial ? 'lofted_cover_drive' : 'cover_drive';
      if (x < -0.1) return isAerial ? 'inside_out_loft' : 'cover_drive';
      if (x > 0.3) return isAerial ? 'pickup_six' : 'on_drive';
      if (isAerial) return 'straight_loft';
      return 'straight_drive';
    }

    // Good length
    if (x < -0.4) return 'square_drive';
    if (x < -0.15) return 'backfoot_punch';
    if (x > 0.45) return 'leg_glance';
    if (x > 0.15) return 'midwicket_flick';
    if (isAerial) return 'straight_loft';
    return 'straight_drive';
  }
}
