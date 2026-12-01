import * as THREE from 'three';

export class CameraDirector {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;

    this.mode = 'BATSMAN_POV'; // 'BATSMAN_POV', 'STUMPS_CAM', 'BROADCAST_TV', 'CHASE_CAM'

    this.currentPos = new THREE.Vector3(0.42, 2.90, 15.6);
    this.currentTarget = new THREE.Vector3(-0.04, 0.62, 3.2);
    this.targetPos = new THREE.Vector3(0.42, 2.90, 15.6);
    this.targetLook = new THREE.Vector3(-0.04, 0.62, 3.2);

    this.targetBall = null;
    this.ballVelocityRef = null;
    this.isTrackingBall = false;

    // Trauma-based camera shake (game-feel skill: summed sines + real-time decay)
    this.trauma = 0;
    this.shakeDecay = 2.1;
    this.shakeStrength = 1.0; // 0 when Reduce Motion is enabled
    this._shakePhase = 0;

    // Pre-allocated scratch vectors (zero per-frame GC allocations)
    this._chasePos = new THREE.Vector3();
    this._chaseDir = new THREE.Vector3();
    this._shakeOffset = new THREE.Vector3();

    this.applyPreset('BATSMAN_POV');
  }

  setReduceMotion(reduce) {
    this.shakeStrength = reduce ? 0.0 : 1.0;
    if (reduce) this.trauma = 0;
  }

  addTrauma(amount) {
    if (this.shakeStrength <= 0) return;
    this.trauma = Math.min(1.0, Math.max(0.0, this.trauma + amount));
  }

  getDeviceProfile(width = window.innerWidth, height = window.innerHeight) {
    const aspect = width / height;
    if (aspect < 1.0) {
      return { type: 'portrait', width, height, aspect };
    } else if (height < 520) {
      return { type: 'landscape_mobile', width, height, aspect };
    } else {
      return { type: 'desktop', width, height, aspect };
    }
  }

  getPresetConfig(mode, profile = this.getDeviceProfile()) {
    const { type, aspect } = profile;

    if (mode === 'BATSMAN_POV') {
      if (type === 'portrait') {
        const dynFov = Math.max(62, Math.min(74, Math.round(48 / Math.max(0.45, aspect) * 0.72)));
        return {
          pos: new THREE.Vector3(0.32, 3.35, 16.5),
          lookAt: new THREE.Vector3(-0.04, 0.62, 3.2),
          fov: dynFov
        };
      } else if (type === 'landscape_mobile') {
        return {
          pos: new THREE.Vector3(0.42, 2.50, 15.0),
          lookAt: new THREE.Vector3(-0.04, 0.58, 3.2),
          fov: 44
        };
      } else {
        return {
          pos: new THREE.Vector3(0.42, 2.90, 15.6),
          lookAt: new THREE.Vector3(-0.04, 0.62, 3.2),
          fov: 48
        };
      }
    }

    if (mode === 'STUMPS_CAM') {
      if (type === 'portrait') {
        return {
          pos: new THREE.Vector3(0.0, 2.7, 16.2),
          lookAt: new THREE.Vector3(0.0, 0.72, 3.0),
          fov: 62
        };
      } else if (type === 'landscape_mobile') {
        return {
          pos: new THREE.Vector3(0.0, 2.1, 14.8),
          lookAt: new THREE.Vector3(0.0, 0.68, 3.0),
          fov: 45
        };
      } else {
        return {
          pos: new THREE.Vector3(0.0, 2.35, 15.2),
          lookAt: new THREE.Vector3(0.0, 0.72, 3.0),
          fov: 48
        };
      }
    }

    if (mode === 'BROADCAST_TV') {
      if (type === 'portrait') {
        return {
          pos: new THREE.Vector3(0.0, 11.5, 27.0),
          lookAt: new THREE.Vector3(0.0, 0.7, 2.0),
          fov: 54
        };
      } else if (type === 'landscape_mobile') {
        return {
          pos: new THREE.Vector3(0.0, 8.2, 23.5),
          lookAt: new THREE.Vector3(0.0, 0.6, 2.0),
          fov: 36
        };
      } else {
        return {
          pos: new THREE.Vector3(0.0, 9.8, 25.5),
          lookAt: new THREE.Vector3(0.0, 0.7, 2.0),
          fov: 38
        };
      }
    }

    if (mode === 'CHASE_CAM') {
      if (type === 'portrait') {
        return {
          pos: new THREE.Vector3(0.0, 4.2, 17.8),
          lookAt: new THREE.Vector3(0.0, 0.8, 3.0),
          fov: 64
        };
      } else if (type === 'landscape_mobile') {
        return {
          pos: new THREE.Vector3(0.0, 3.1, 16.0),
          lookAt: new THREE.Vector3(0.0, 0.75, 3.0),
          fov: 46
        };
      } else {
        return {
          pos: new THREE.Vector3(0.0, 3.6, 16.8),
          lookAt: new THREE.Vector3(0.0, 0.8, 3.0),
          fov: 50
        };
      }
    }

    if (mode === 'SIDE_ON') {
      if (type === 'portrait') {
        return {
          pos: new THREE.Vector3(15.0, 3.6, 9.1),
          lookAt: new THREE.Vector3(0.0, 1.0, 9.1),
          fov: 54
        };
      } else if (type === 'landscape_mobile') {
        return {
          pos: new THREE.Vector3(13.0, 2.7, 9.1),
          lookAt: new THREE.Vector3(0.0, 0.9, 9.1),
          fov: 42
        };
      } else {
        return {
          pos: new THREE.Vector3(14.0, 3.2, 9.1),
          lookAt: new THREE.Vector3(0.0, 1.2, 9.1),
          fov: 45
        };
      }
    }

    return {
      pos: new THREE.Vector3(0.42, 2.90, 15.6),
      lookAt: new THREE.Vector3(-0.04, 0.62, 3.2),
      fov: 48
    };
  }

  handleResize(width = window.innerWidth, height = window.innerHeight) {
    const profile = this.getDeviceProfile(width, height);
    const cfg = this.getPresetConfig(this.mode, profile);
    this.camera.fov = cfg.fov;
    this.camera.updateProjectionMatrix();

    if (!this.isTrackingBall) {
      this.targetPos.copy(cfg.pos);
      this.targetLook.copy(cfg.lookAt);
    }
  }

  setMode(mode) {
    this.mode = mode;
    this.isTrackingBall = false;
    const cfg = this.getPresetConfig(mode);
    this.targetPos.copy(cfg.pos);
    this.targetLook.copy(cfg.lookAt);
    this.camera.fov = cfg.fov;
    this.camera.updateProjectionMatrix();
  }

  trackBall(ballGroup, ballVelocityRef = null) {
    this.targetBall = ballGroup;
    this.ballVelocityRef = ballVelocityRef;
    this.isTrackingBall = true;
  }

  stopTrackingBall() {
    this.isTrackingBall = false;
    this.ballVelocityRef = null;
    this.setMode(this.mode);
  }

  applyPreset(name) {
    this.mode = name;
    this.isTrackingBall = false;
    const cfg = this.getPresetConfig(name);
    this.camera.position.copy(cfg.pos);
    this.camera.lookAt(cfg.lookAt);
    this.currentPos.copy(cfg.pos);
    this.currentTarget.copy(cfg.lookAt);
    this.targetPos.copy(cfg.pos);
    this.targetLook.copy(cfg.lookAt);
    this.camera.fov = cfg.fov;
    this.camera.updateProjectionMatrix();
  }

  update(dt, realDt = dt) {
    // Frame-rate independent exponential smoothing: 1 - exp(-rate * dt)
    const followAlpha = 1 - Math.exp(-5.0 * dt);
    const lookAlpha = 1 - Math.exp(-8.5 * dt);

    if (this.isTrackingBall && this.targetBall) {
      const ballPos = this.targetBall.position;

      if (this.mode === 'CHASE_CAM') {
        if (this.ballVelocityRef && this.ballVelocityRef.lengthSq() > 1.0) {
          this._chaseDir.set(this.ballVelocityRef.x, 0, this.ballVelocityRef.z).normalize();
        } else {
          this._chaseDir.set(0, 0, -1);
        }
        this._chasePos.set(
          ballPos.x - this._chaseDir.x * 6.0,
          Math.max(2.4, ballPos.y + 2.2),
          ballPos.z - this._chaseDir.z * 6.0
        );
        this.targetPos.lerp(this._chasePos, 1 - Math.exp(-6.5 * dt));
        this.targetLook.lerp(ballPos, lookAlpha);
      } else {
        this.targetLook.lerp(ballPos, lookAlpha);
      }
    }

    this.currentPos.lerp(this.targetPos, followAlpha);
    this.currentTarget.lerp(this.targetLook, followAlpha);

    // Trauma shake applied AFTER smooth follow using real time so it decays cleanly during hit-stop
    if (this.trauma > 0 && this.shakeStrength > 0) {
      this.trauma = Math.max(0, this.trauma - this.shakeDecay * realDt);
      const shake = this.trauma * this.trauma * this.shakeStrength;
      this._shakePhase += realDt * 42.0;
      this._shakeOffset.set(
        0.22 * shake * Math.sin(this._shakePhase * 1.7),
        0.16 * shake * Math.sin(this._shakePhase * 2.3),
        0.08 * shake * Math.sin(this._shakePhase * 1.1)
      );
      this.camera.position.copy(this.currentPos).add(this._shakeOffset);
    } else {
      this.camera.position.copy(this.currentPos);
    }

    this.camera.lookAt(this.currentTarget);
  }
}
