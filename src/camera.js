import * as THREE from 'three';

export class CameraDirector {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;

    this.mode = 'BATSMAN_POV'; // 'BATSMAN_POV', 'STUMPS_CAM', 'BROADCAST_TV', 'CHASE_CAM', 'SIDE_ON'
    
    this.currentPos = new THREE.Vector3(0.42, 2.90, 15.6);
    this.currentTarget = new THREE.Vector3(-0.04, 0.62, 3.2);
    this.targetPos = new THREE.Vector3(0.42, 2.90, 15.6);
    this.targetLook = new THREE.Vector3(-0.04, 0.62, 3.2);

    this.targetBall = null;
    this.isTrackingBall = false;

    this.applyPreset('BATSMAN_POV');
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

  trackBall(ballGroup) {
    this.targetBall = ballGroup;
    this.isTrackingBall = true;
  }

  stopTrackingBall() {
    this.isTrackingBall = false;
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

  update(dt) {
    const lerpSpeed = 4.5 * dt;

    if (this.isTrackingBall && this.targetBall) {
      const ballPos = this.targetBall.position;

      if (this.mode === 'CHASE_CAM') {
        const chasePos = new THREE.Vector3(
          ballPos.x * 0.7,
          Math.max(2.5, ballPos.y + 2.0),
          ballPos.z + 5.5
        );
        this.targetPos.lerp(chasePos, lerpSpeed * 1.5);
        this.targetLook.lerp(ballPos, lerpSpeed * 2.0);
      } else {
        this.targetLook.lerp(ballPos, lerpSpeed * 1.8);
      }
    }

    this.currentPos.lerp(this.targetPos, lerpSpeed);
    this.currentTarget.lerp(this.targetLook, lerpSpeed);

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);
  }
}
