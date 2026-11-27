import * as THREE from 'three';

export class CameraDirector {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;

    this.mode = 'BATSMAN_POV'; // 'BATSMAN_POV', 'STUMPS_CAM', 'BROADCAST_TV', 'CHASE_CAM'
    
    // Preset camera positions calibrated so stumps, batsman, crease, and ball pitch are 100% clearly visible
    this.presets = {
      BATSMAN_POV: {
        pos: new THREE.Vector3(0.58, 2.58, 14.0), // Elevated over-shoulder: stumps, batsman & entire pitch 100% visible
        lookAt: new THREE.Vector3(-0.02, 0.70, 1.2),
        fov: 46
      },
      STUMPS_CAM: {
        pos: new THREE.Vector3(0.0, 2.1, 13.8), // Directly behind stumps
        lookAt: new THREE.Vector3(0.0, 0.8, 1.0),
        fov: 48
      },
      BROADCAST_TV: {
        pos: new THREE.Vector3(0.0, 9.2, 24.5), // High grandstand broadcast angle
        lookAt: new THREE.Vector3(0.0, 0.8, 1.5),
        fov: 36
      },
      SIDE_ON: {
        pos: new THREE.Vector3(14.0, 3.2, 9.1),
        lookAt: new THREE.Vector3(0.0, 1.2, 9.1),
        fov: 45
      }
    };

    this.currentPos = this.presets.BATSMAN_POV.pos.clone();
    this.currentTarget = this.presets.BATSMAN_POV.lookAt.clone();
    this.targetPos = this.presets.BATSMAN_POV.pos.clone();
    this.targetLook = this.presets.BATSMAN_POV.lookAt.clone();

    this.targetBall = null;
    this.isTrackingBall = false;

    this.applyPreset('BATSMAN_POV');
  }

  setMode(mode) {
    this.mode = mode;
    this.isTrackingBall = false;
    if (this.presets[mode]) {
      this.targetPos.copy(this.presets[mode].pos);
      this.targetLook.copy(this.presets[mode].lookAt);
      this.camera.fov = this.presets[mode].fov;
      this.camera.updateProjectionMatrix();
    }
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
    const p = this.presets[name];
    if (!p) return;
    this.camera.position.copy(p.pos);
    this.camera.lookAt(p.lookAt);
    this.currentPos.copy(p.pos);
    this.currentTarget.copy(p.lookAt);
    this.targetPos.copy(p.pos);
    this.targetLook.copy(p.lookAt);
    this.camera.fov = p.fov;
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
