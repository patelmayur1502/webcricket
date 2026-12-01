import * as THREE from 'three';
import { sound } from './audio.js';

export const DIFFICULTY_SETTINGS = {
  easy: {
    id: 'easy',
    name: 'Easy',
    label: '🟢 Easy',
    speedScale: 1.0, // Consistent natural bowler speed across all modes!
    swingScale: 0.6,
    turnScale: 0.6,
    perfectWindowZ: 0.82, // Very wide sweet spot (~±70ms) - easy sixes!
    perfectMeterPercent: 75, // 75% of the meter is green
    sixEaseBonus: 1.35, // Boosted exit velocity for easy sixes
    showPitchMarker: true,
    markerDuration: 999,
    fielderSkill: 0.65
  },
  medium: {
    id: 'medium',
    name: 'Medium',
    label: '🟡 Medium',
    speedScale: 1.0,
    swingScale: 1.0,
    turnScale: 1.0,
    perfectWindowZ: 0.38, // Standard sweet spot (~±32ms)
    perfectMeterPercent: 40,
    sixEaseBonus: 1.0,
    showPitchMarker: true,
    markerDuration: 0.8,
    fielderSkill: 0.85
  },
  hard: {
    id: 'hard',
    name: 'Hard',
    label: '🟠 Hard',
    speedScale: 1.0,
    swingScale: 1.25,
    turnScale: 1.25,
    perfectWindowZ: 0.18, // Tight sweet spot (~±15ms)
    perfectMeterPercent: 20,
    sixEaseBonus: 0.95,
    showPitchMarker: false,
    fielderSkill: 1.05
  },
  expert: {
    id: 'expert',
    name: 'Expert',
    label: '🔴 Expert',
    speedScale: 1.0, // Same authentic bowler speed
    swingScale: 1.5,
    turnScale: 1.5,
    perfectWindowZ: 0.075, // Needle-thin sweet spot (~±6ms) - must be TOO PERFECT for six!
    perfectMeterPercent: 7, // Only 7% sliver is green
    sixEaseBonus: 0.78, // Non-perfect shots won't carry for six
    showPitchMarker: false,
    mysteryBalls: true,
    fielderSkill: 1.25
  }
};

export const BOWLER_TYPES = [
  {
    id: 'bumrah',
    name: 'Jasprit B.',
    type: 'Express Fast',
    speedMin: 140,
    speedMax: 152,
    swing: 0.06,
    seam: 0.08,
    turn: 0.0,
    specialty: 'Toe-Crushing Yorker & Inswinger'
  },
  {
    id: 'anderson',
    name: 'Jimmy A.',
    type: 'Swing Maestro',
    speedMin: 130,
    speedMax: 138,
    swing: 0.16,
    seam: 0.10,
    turn: 0.0,
    specialty: 'Late Banana Outswing'
  },
  {
    id: 'rashid',
    name: 'Rashid K.',
    type: 'Leg-Spin Wizard',
    speedMin: 92,
    speedMax: 104,
    swing: 0.02,
    seam: 0.05,
    turn: 0.18,
    specialty: 'Sharp Leg-Break & Googly'
  },
  {
    id: 'ashwin',
    name: 'R. Ashwin',
    type: 'Off-Spin Scientist',
    speedMin: 86,
    speedMax: 96,
    swing: 0.02,
    seam: 0.05,
    turn: -0.15,
    specialty: 'Carrom Ball & Off-Break'
  }
];

export class PhysicsEngine {
  constructor(scene, stadium, characters) {
    this.scene = scene;
    this.stadium = stadium;
    this.characters = characters;

    this.difficulty = DIFFICULTY_SETTINGS.easy;

    this.ball = null;
    this.ballTrail = null;
    this.pitchMarker = null;
    this.pitchMarkerTimer = 0;

    this.ballState = 'idle';
    this.delivery = null;

    this.hasPitched = false;
    this.pitchPoint = null;
    this.bounceCount = 0;
    this.flightTime = 0;
    this.trailCount = 0;
    this.trailHead = 0;
    this._trailBuffer = Array.from({ length: 45 }, () => new THREE.Vector3());
    this._dragVec = new THREE.Vector3();
    this._prevPos = new THREE.Vector3();
    this._stepPrevPos = new THREE.Vector3();
    this._accumulator = 0;

    this.initBall();
    this.initPitchMarker();
  }

  setDifficulty(diffId) {
    if (DIFFICULTY_SETTINGS[diffId]) {
      this.difficulty = DIFFICULTY_SETTINGS[diffId];
    }
  }

  initBall() {
    const ballGroup = new THREE.Group();
    const ballRadius = 0.038; // Slightly larger for crisp visual visibility
    const ballGeo = new THREE.SphereGeometry(ballRadius, 24, 24);

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 128);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(122, 0, 12, 128);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.0;
    for (let y = 0; y < 128; y += 6) {
      ctx.beginPath();
      ctx.moveTo(122, y);
      ctx.lineTo(134, y + 4);
      ctx.stroke();
    }

    const ballTex = new THREE.CanvasTexture(canvas);
    ballTex.colorSpace = THREE.SRGBColorSpace;
    const ballMat = new THREE.MeshStandardMaterial({
      map: ballTex,
      roughness: 0.2,
      metalness: 0.15
    });

    const ballMesh = new THREE.Mesh(ballGeo, ballMat);
    ballMesh.castShadow = true;
    ballGroup.add(ballMesh);

    ballGroup.position.set(0, -100, 0);
    this.scene.add(ballGroup);

    const maxTrail = 45;
    const trailGeo = new THREE.BufferGeometry();
    const trailPos = new Float32Array(maxTrail * 3);
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));

    const trailMat = new THREE.LineBasicMaterial({
      color: 0xc4ff36,
      linewidth: 3,
      transparent: true,
      opacity: 0.95
    });

    this.ballTrail = new THREE.Line(trailGeo, trailMat);
    this.ballTrail.frustumCulled = false;
    this.scene.add(this.ballTrail);

    this.ball = {
      group: ballGroup,
      mesh: ballMesh,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      rotAxis: new THREE.Vector3(1, 0, 0),
      rotSpeed: 0,
      radius: ballRadius
    };
  }

  // Brilliant 3D Pitch Landing Target with Concentric Glowing Rings and Holographic Beacon
  initPitchMarker() {
    const markerGroup = new THREE.Group();

    // 1. Outer target ring
    const outerGeo = new THREE.RingGeometry(0.32, 0.44, 32);
    this.markerOuterMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95
    });
    const outerMesh = new THREE.Mesh(outerGeo, this.markerOuterMat);
    outerMesh.rotation.x = -Math.PI / 2;
    markerGroup.add(outerMesh);

    // 2. Middle white target circle
    const midGeo = new THREE.RingGeometry(0.16, 0.24, 32);
    this.markerMidMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9
    });
    const midMesh = new THREE.Mesh(midGeo, this.markerMidMat);
    midMesh.rotation.x = -Math.PI / 2;
    markerGroup.add(midMesh);

    // 3. Center bullseye dot
    const innerGeo = new THREE.CircleGeometry(0.09, 24);
    this.markerInnerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 1.0
    });
    const innerMesh = new THREE.Mesh(innerGeo, this.markerInnerMat);
    innerMesh.rotation.x = -Math.PI / 2;
    markerGroup.add(innerMesh);

    // 4. Vertical holographic beacon beam (rising 1.4m from turf)
    const beamGeo = new THREE.CylinderGeometry(0.08, 0.28, 1.4, 16, 1, true);
    this.markerBeamMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.5,
      depthWrite: false
    });
    const beamMesh = new THREE.Mesh(beamGeo, this.markerBeamMat);
    beamMesh.position.y = 0.7;
    markerGroup.add(beamMesh);

    markerGroup.position.set(0, -100, 0);
    this.scene.add(markerGroup);

    this.pitchMarker = {
      group: markerGroup,
      outerMesh,
      midMesh,
      innerMesh,
      beamMesh,
      visible: false
    };
  }

  createDelivery(bowlerConfig, forcedLength = null, forcedLine = null) {
    const bowler = bowlerConfig || BOWLER_TYPES[0];
    const diff = this.difficulty;

    let rawSpeedKmh = bowler.speedMin + Math.random() * (bowler.speedMax - bowler.speedMin);

    if (diff.mysteryBalls && Math.random() < 0.22) {
      if (Math.random() < 0.5) rawSpeedKmh = bowler.speedMin - 20;
      else rawSpeedKmh = bowler.speedMax + 5;
    }

    const speedKmh = rawSpeedKmh * (diff.speedScale || 1.0);
    const speedMs = speedKmh * (1000 / 3600);

    let lengthType = forcedLength;
    if (!lengthType || lengthType === 'random') {
      const lengths = ['good', 'good', 'full', 'yorker', 'short', 'bouncer'];
      lengthType = lengths[Math.floor(Math.random() * lengths.length)];
    }

    let pitchZ = 4.5;
    if (lengthType === 'yorker') pitchZ = 8.1 + (Math.random() - 0.5) * 0.45;
    else if (lengthType === 'full') pitchZ = 6.6 + (Math.random() - 0.5) * 0.75;
    else if (lengthType === 'good') pitchZ = 4.5 + (Math.random() - 0.5) * 0.85;
    else if (lengthType === 'short') pitchZ = 1.9 + (Math.random() - 0.5) * 0.85;
    else if (lengthType === 'bouncer') pitchZ = -0.1 + (Math.random() - 0.5) * 0.75;

    let lineType = forcedLine;
    let targetX = 0;
    if (lineType === 'off') {
      targetX = -0.10 + (Math.random() - 0.5) * 0.05; // 4th-5th stump channel
    } else if (lineType === 'middle') {
      targetX = 0.00 + (Math.random() - 0.5) * 0.04; // Middle stump attack
    } else if (lineType === 'leg') {
      targetX = 0.07 + (Math.random() - 0.5) * 0.04; // Leg stump attack
    } else {
      // Natural bowling channel around the wickets (off-stump corridor to leg-stump)
      const corridorLines = [-0.11, -0.06, 0.00, 0.05, 0.08];
      targetX = corridorLines[Math.floor(Math.random() * corridorLines.length)] + (Math.random() - 0.5) * 0.03;
    }

    let swingAmount = bowler.swing * diff.swingScale * (Math.random() > 0.4 ? 1 : -1);
    let turnAmount = bowler.turn * diff.turnScale;
    let seamDeviation = (Math.random() - 0.5) * bowler.seam * diff.swingScale;

    let lengthColor = 0x00e5ff;
    if (lengthType === 'yorker') lengthColor = 0xef4444;
    else if (lengthType === 'full') lengthColor = 0x3b82f6;
    else if (lengthType === 'short') lengthColor = 0xf59e0b;
    else if (lengthType === 'bouncer') lengthColor = 0xa855f7;

    return {
      bowler,
      difficulty: diff.id,
      speedKmh: Math.round(speedKmh * 10) / 10,
      speedMs,
      lengthType,
      pitchZ,
      targetX,
      swingAmount,
      turnAmount,
      seamDeviation,
      lengthColor
    };
  }

  bowl(delivery, releasePos) {
    this.delivery = delivery;
    this.hasPitched = false;
    this.pitchPoint = null;
    this.bounceCount = 0;
    this.flightTime = 0;
    this.trailCount = 0;
    this.trailHead = 0;
    this._accumulator = 0;
    if (this.characters?.resetFielders) {
      this.characters.resetFielders();
    }
    if (this.ballTrail) {
      this.ballTrail.material.color.setHex(0xc4ff36);
    }

    const startPos = releasePos || new THREE.Vector3(0.0, 2.15, -9.2);
    this.ball.pos.copy(startPos);
    this._stepPrevPos.copy(startPos);
    this.ball.group.position.copy(startPos);

    const dx = delivery.targetX - startPos.x;
    const dz = delivery.pitchZ - startPos.z;
    const distToPitch = Math.sqrt(dx * dx + dz * dz);
    const timeToPitch = Math.max(0.15, distToPitch / delivery.speedMs);

    const gravity = -9.81;
    const vy = (0.038 - startPos.y - 0.5 * gravity * timeToPitch * timeToPitch) / timeToPitch;
    const vz = (dz / timeToPitch);

    // Compensate for pre-bounce aerodynamic swing drift so ball pitches accurately on delivery.targetX
    const swingForce = delivery.swingAmount * 1.1;
    const prePitchDisplacement = 0.5 * swingForce * timeToPitch * timeToPitch;
    const vx = (dx - prePitchDisplacement) / timeToPitch;

    this.ball.vel.set(vx, vy, vz);
    this.ball.rotAxis.set(0, 1, 0);
    this.ball.rotSpeed = 35;

    this.ballState = 'in_flight_to_bat';

    // Activate 3D glowing pitch landing marker
    if (this.difficulty.showPitchMarker && this.pitchMarker) {
      this.pitchMarker.group.position.set(delivery.targetX, 0.015, delivery.pitchZ);
      this.markerOuterMat.color.setHex(delivery.lengthColor);
      this.markerBeamMat.color.setHex(delivery.lengthColor);
      this.markerOuterMat.opacity = 0.95;
      this.markerInnerMat.opacity = 1.0;
      this.markerBeamMat.opacity = 0.55;
      this.pitchMarker.visible = true;
      this.pitchMarkerTimer = this.difficulty.markerDuration;
    } else {
      this.pitchMarker.group.position.set(0, -100, 0);
      this.pitchMarker.visible = false;
    }

    sound.playWhoosh();
  }

  hitBall(exitVelocityVector, shotInfo) {
    this.ballState = 'hit';
    this.ball.vel.copy(exitVelocityVector);
    this.hasPitched = true;
    this.bounceCount = 0;
    this.lastShotInfo = shotInfo;

    if (this.pitchMarker) {
      this.pitchMarker.group.position.set(0, -100, 0);
      this.pitchMarker.visible = false;
    }

    if (this.ballTrail) {
      this.ballTrail.material.color.setHex(0xffdd00);
    }
  }

  update(dt, onBallEvent) {
    if (this.pitchMarker && this.pitchMarker.visible) {
      this.pitchMarkerTimer -= dt;
      const pulse = 1.0 + Math.sin(this.flightTime * 14) * 0.15;
      this.pitchMarker.outerMesh.scale.set(pulse, pulse, pulse);
      this.pitchMarker.beamMesh.scale.set(pulse, 1.0, pulse);

      if (this.pitchMarkerTimer <= 0) {
        this.pitchMarker.visible = false;
        this.pitchMarker.group.position.set(0, -100, 0);
      }
    }

    if (this.ballState === 'idle' || this.ballState === 'dead') return;

    // Fixed-timestep physics sub-stepping (180 Hz) prevents tunnelling and frame-rate drift
    const FIXED_DT = 1 / 180;
    const MAX_STEPS = 12;
    this._accumulator += dt;
    let steps = 0;

    while (this._accumulator >= FIXED_DT && steps < MAX_STEPS) {
      this._stepPrevPos.copy(this.ball.pos);
      this._stepPhysics(FIXED_DT, onBallEvent);
      this._accumulator -= FIXED_DT;
      steps++;
      if (this.ballState === 'dead' || this.ballState === 'idle') {
        this._accumulator = 0;
        this._stepPrevPos.copy(this.ball.pos);
        break;
      }
    }

    // Interpolate rendered ball position between fixed physics steps (eliminates beat jitter at 60/144 Hz)
    if (this.ballState !== 'dead' && this.ballState !== 'idle') {
      const alpha = Math.max(0, Math.min(1, this._accumulator / FIXED_DT));
      this.ball.group.position.lerpVectors(this._stepPrevPos, this.ball.pos, alpha);
    }

    this.ball.mesh.rotation.x += this.ball.rotSpeed * dt;
    this.ball.mesh.rotation.y += this.ball.rotSpeed * 0.3 * dt;

    // GC-free ring buffer for ball trail
    this._trailBuffer[this.trailHead].copy(this.ball.pos);
    this.trailHead = (this.trailHead + 1) % 45;
    if (this.trailCount < 45) this.trailCount++;

    const trailPos = this.ballTrail.geometry.attributes.position.array;
    const startIdx = this.trailCount < 45 ? 0 : this.trailHead;
    for (let i = 0; i < 45; i++) {
      const slot = i < this.trailCount
        ? this._trailBuffer[(startIdx + i) % 45]
        : (this.trailCount > 0 ? this._trailBuffer[(startIdx + this.trailCount - 1) % 45] : this.ball.pos);
      trailPos[i * 3] = slot.x;
      trailPos[i * 3 + 1] = slot.y;
      trailPos[i * 3 + 2] = slot.z;
    }
    this.ballTrail.geometry.attributes.position.needsUpdate = true;
  }

  _stepPhysics(dt, onBallEvent) {
    this.flightTime += dt;
    const gravity = -9.81;

    if (this.ballState === 'in_flight_to_bat') {
      this._prevPos.copy(this.ball.pos);

      if (!this.hasPitched) {
        const swingForce = this.delivery.swingAmount * 1.1;
        this.ball.vel.x += swingForce * dt;
      }

      this.ball.vel.y += gravity * dt;
      this.ball.pos.addScaledVector(this.ball.vel, dt);
      this.ball.group.position.copy(this.ball.pos);

      // Pitch impact check
      if (this.ball.pos.y <= this.ball.radius && this.ball.pos.z < 9.0 && !this.hasPitched) {
        this.hasPitched = true;
        this.ball.pos.y = this.ball.radius;
        this.pitchPoint = this.ball.pos.clone();

        const restitution = 0.58;
        this.ball.vel.y = -this.ball.vel.y * restitution;

        this.ball.vel.x += this.delivery.turnAmount * 0.65 + this.delivery.seamDeviation * 0.4;
        this.ball.vel.z *= 0.88;

        sound.playPitchBounce(this.delivery.speedMs / 40);
        this.stadium.spawnPitchDust(this.ball.pos.x, this.ball.pos.z);

        if (onBallEvent) {
          onBallEvent({ type: 'pitched', pos: this.pitchPoint });
        }
      }

      // Swept plane check across batter stumps at z = 10.06 (zero tunnelling even at 155+ km/h)
      const STUMP_Z = 10.06;
      if (this._prevPos.z <= STUMP_Z && this.ball.pos.z >= STUMP_Z) {
        const spanZ = Math.max(0.0001, this.ball.pos.z - this._prevPos.z);
        const t = (STUMP_Z - this._prevPos.z) / spanZ;
        const crossX = this._prevPos.x + (this.ball.pos.x - this._prevPos.x) * t;
        const crossY = this._prevPos.y + (this.ball.pos.y - this._prevPos.y) * t;

        if (Math.abs(crossX) < 0.16 && crossY >= 0 && crossY <= 0.76) {
          this.ball.pos.set(crossX, crossY, STUMP_Z);
          this.ball.group.position.copy(this.ball.pos);
          this.ballState = 'dead';
          this.stadium.triggerWicketExplosion(this.ball.vel);
          sound.playStumpsShatter();
          sound.playCrowdGasp();

          if (onBallEvent) {
            onBallEvent({ type: 'wicket_bowled', speed: this.delivery.speedKmh });
          }
          return;
        }
      }

      // Passed batsman
      if (this.ball.pos.z > 11.2) {
        this.ballState = 'dead';
        sound.playCrowdGasp();

        if (onBallEvent) {
          // Off-side wide: ball passed far outside tramline (x < -0.72)
          // Leg-side wide: ball passed far behind pads down leg (x > 0.42)
          const isWide = (this.ball.pos.x < -0.72) || (this.ball.pos.x > 0.42);
          onBallEvent({
            type: isWide ? 'wide' : 'dot_ball',
            speed: this.delivery.speedKmh,
            pitchedAt: this.pitchPoint
          });
        }
        return;
      }
    } else if (this.ballState === 'hit') {
      const speed = this.ball.vel.length();
      if (speed > 0.001) {
        const drag = 0.0018 * speed * speed;
        this._dragVec.copy(this.ball.vel).divideScalar(speed).multiplyScalar(-drag * dt);
        this.ball.vel.add(this._dragVec);
      }

      this.ball.vel.y += gravity * dt;
      this.ball.pos.addScaledVector(this.ball.vel, dt);
      this.ball.group.position.copy(this.ball.pos);

      if (this.ball.pos.y <= this.ball.radius) {
        this.ball.pos.y = this.ball.radius;
        this.bounceCount++;

        if (this.ball.vel.y < -0.8) {
          this.ball.vel.y = -this.ball.vel.y * 0.45;
          sound.playPitchBounce(0.5);
        } else {
          this.ball.vel.y = 0;
        }

        this.ball.vel.x *= 0.94;
        this.ball.vel.z *= 0.94;
      }

      const fielderSkill = this.difficulty.fielderSkill || 1.0;
      if (this.characters?.updateFielders) {
        this.characters.updateFielders(dt, this.ball.pos, 'hit', 5.2 * fielderSkill);
      }

      const distFromCenter = Math.sqrt(this.ball.pos.x * this.ball.pos.x + this.ball.pos.z * this.ball.pos.z);
      const boundaryRadius = 68;

      if (distFromCenter >= boundaryRadius) {
        this.ballState = 'dead';
        const isSix = (this.bounceCount === 0);

        if (isSix) {
          sound.playCrowdRoar('six');
        } else {
          sound.playCrowdRoar('four');
        }

        if (onBallEvent) {
          onBallEvent({
            type: 'boundary',
            runs: isSix ? 6 : 4,
            distance: Math.round(distFromCenter),
            isSix
          });
        }
        return;
      }

      // Live fielder catch & ground intercept checks
      const fielders = this.characters?.fielders || [];
      const isEasy = this.difficulty.id === 'easy';
      const canCatch = this.bounceCount === 0 && !isEasy && this.lastShotInfo && this.lastShotInfo.timing !== 'perfect';

      for (let i = 0; i < fielders.length; i++) {
        const fPos = fielders[i].group.position;
        const dx = this.ball.pos.x - fPos.x;
        const dz = this.ball.pos.z - fPos.z;
        const dSq = dx * dx + dz * dz;

        // Aerial catch check inside fielder reach (height 0.2m..2.1m)
        if (canCatch && this.ball.pos.y >= 0.2 && this.ball.pos.y <= 2.1 && dSq < (1.15 * fielderSkill) ** 2) {
          this.ballState = 'dead';
          this.ball.vel.set(0, 0, 0);
          sound.playCrowdGasp();
          if (onBallEvent) {
            onBallEvent({
              type: 'wicket_caught',
              fielder: fielders[i].name,
              distance: Math.round(distFromCenter)
            });
          }
          return;
        }

        // Ground intercept check (ball stopped inside field)
        if (this.bounceCount >= 1 && speed < 12.5 * fielderSkill && this.ball.pos.y < 0.8 && dSq < (1.25 * fielderSkill) ** 2) {
          this.ballState = 'dead';
          this.ball.vel.set(0, 0, 0);
          let runs = 1;
          if (distFromCenter < 10) runs = 0;
          else if (distFromCenter > 46) runs = 3;
          else if (distFromCenter > 22) runs = 2;

          if (onBallEvent) {
            onBallEvent({
              type: 'fielded',
              runs,
              fielder: fielders[i].name,
              distance: Math.round(distFromCenter)
            });
          }
          return;
        }
      }

      if (speed < (0.45 * fielderSkill) && this.ball.pos.y <= this.ball.radius + 0.02) {
        this.ballState = 'dead';
        let runs = 1;
        if (distFromCenter < 10) runs = 0;
        else if (distFromCenter > 50) runs = 3;
        else if (distFromCenter > 24) runs = 2;

        if (onBallEvent) {
          onBallEvent({
            type: 'fielded',
            runs,
            distance: Math.round(distFromCenter)
          });
        }
        return;
      }
    }
  }
}
