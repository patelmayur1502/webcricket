import * as THREE from 'three';

export class CharactersManager {
  constructor(scene) {
    this.scene = scene;
    this.batsman = null;
    this.bowler = null;
    this.keeper = null;
    this.fielders = [];
    this.batSkin = 'willow';

    this.batsmanOffset = 0; // -0.40 to +0.35 lateral shift
    this.handedness = 'right';
    this.baseBatsmanX = 0.22;
    this.targetBatsmanX = 0.22;
    this._batsmanResetDelay = 0;
    this._footworkTimer = 0;
    this._tempLookVec = new THREE.Vector3();

    this.build();
  }

  build() {
    this.createBatsman();
    this.createBowler();
    this.createWicketKeeper();
    this.createFielders();
  }

  // -------------------------------------------------------------
  // 1. HIGH-DETAIL 3D BATSMAN
  // -------------------------------------------------------------
  createBatsman() {
    const batsmanGroup = new THREE.Group();
    batsmanGroup.position.set(0.22, 0, 9.1);

    const jerseyMat = new THREE.MeshStandardMaterial({ color: 0x0a58ca, roughness: 0.6 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x223250, roughness: 0.7 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd2986f, roughness: 0.6 });
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0x0f2952, roughness: 0.3, metalness: 0.3 });
    const grillMat = new THREE.MeshStandardMaterial({ color: 0xb0b8c4, roughness: 0.2, metalness: 0.8 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });

    const root = new THREE.Group();
    batsmanGroup.add(root);

    // Pelvis
    const pelvisGeo = new THREE.BoxGeometry(0.32, 0.16, 0.22);
    const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
    pelvis.position.y = 0.95;
    root.add(pelvis);

    // Torso
    const torsoGeo = new THREE.BoxGeometry(0.38, 0.46, 0.24);
    const torso = new THREE.Mesh(torsoGeo, jerseyMat);
    torso.position.y = 1.24;
    torso.castShadow = true;
    root.add(torso);

    // Head and Helmet
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.58, 0);
    root.add(headGroup);

    const face = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), skinMat);
    headGroup.add(face);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 16, 16, 0, Math.PI * 2, 0, Math.PI * 0.75),
      helmetMat
    );
    helmet.rotation.x = -0.15;
    helmet.position.set(0, 0.02, 0);
    headGroup.add(helmet);

    const peak = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.1), helmetMat);
    peak.position.set(0, 0.03, -0.12);
    peak.rotation.x = -0.1;
    headGroup.add(peak);

    // Steel Grill
    const grillGeo = new THREE.CylinderGeometry(0.003, 0.003, 0.15, 8);
    for (let g = -0.06; g <= 0.06; g += 0.03) {
      const bar = new THREE.Mesh(grillGeo, grillMat);
      bar.position.set(g, -0.04, -0.11);
      headGroup.add(bar);
    }
    const horizBarGeo = new THREE.BoxGeometry(0.15, 0.004, 0.004);
    const hbar1 = new THREE.Mesh(horizBarGeo, grillMat);
    hbar1.position.set(0, -0.03, -0.11);
    const hbar2 = new THREE.Mesh(horizBarGeo, grillMat);
    hbar2.position.set(0, -0.07, -0.11);
    headGroup.add(hbar1);
    headGroup.add(hbar2);

    // Legs with Batting Pads
    const makeLeg = (xOff) => {
      const legGroup = new THREE.Group();
      legGroup.position.set(xOff, 0.9, 0);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.42, 12), pantsMat);
      thigh.position.y = -0.21;
      thigh.castShadow = true;
      legGroup.add(thigh);

      const lowerLeg = new THREE.Group();
      lowerLeg.position.y = -0.42;

      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.44, 12), pantsMat);
      calf.position.y = -0.22;
      lowerLeg.add(calf);

      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 0.12), padMat);
      pad.position.set(0, -0.22, -0.04);
      pad.castShadow = true;
      lowerLeg.add(pad);

      const shoe = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.08, 0.24),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
      );
      shoe.position.set(0, -0.46, -0.04);
      lowerLeg.add(shoe);

      legGroup.add(lowerLeg);
      root.add(legGroup);

      return { legGroup, lowerLeg, foot: shoe };
    };

    const leftLeg = makeLeg(-0.13);
    const rightLeg = makeLeg(0.13);

    // Arms
    const leftArmGroup = new THREE.Group();
    leftArmGroup.position.set(-0.24, 1.42, 0);
    root.add(leftArmGroup);

    const rightArmGroup = new THREE.Group();
    rightArmGroup.position.set(0.24, 1.42, 0);
    root.add(rightArmGroup);

    const makeArm = (group) => {
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.28, 10), jerseyMat);
      upper.position.y = -0.14;
      upper.castShadow = true;
      group.add(upper);

      const foreArm = new THREE.Group();
      foreArm.position.y = -0.28;

      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.26, 10), skinMat);
      fore.position.y = -0.13;
      foreArm.add(fore);

      const glove = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.12), gloveMat);
      glove.position.set(0, -0.26, 0);
      glove.castShadow = true;
      foreArm.add(glove);

      group.add(foreArm);
      return { upperGroup: group, foreArm, glove };
    };

    const leftArm = makeArm(leftArmGroup);
    const rightArm = makeArm(rightArmGroup);

    // Bat Group
    const batGroup = new THREE.Group();
    batGroup.position.set(0, -0.26, 0);
    rightArm.foreArm.add(batGroup);

    this.createBatModel(batGroup);

    this.scene.add(batsmanGroup);

    this.batsman = {
      group: batsmanGroup,
      root,
      head: headGroup,
      torso,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      batGroup,
      batMesh: this.batBladeMesh,
      animState: 'stance',
      animTime: 0,
      shotProgress: 0,
      activeShot: null,
      shotPower: 1.0
    };

    this.setBatsmanStance();
  }

  createBatModel(parentGroup) {
    const handleGeo = new THREE.CylinderGeometry(0.016, 0.017, 0.32, 16);
    const gripMat = new THREE.MeshStandardMaterial({
      color: 0x111111,
      roughness: 0.9,
      bumpScale: 0.05
    });
    const handle = new THREE.Mesh(handleGeo, gripMat);
    handle.position.y = -0.16;
    parentGroup.add(handle);

    const bladeGeo = new THREE.BoxGeometry(0.11, 0.62, 0.045);
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#edd8b4';
    ctx.fillRect(0, 0, 256, 512);

    ctx.strokeStyle = 'rgba(180, 140, 95, 0.4)';
    ctx.lineWidth = 1.5;
    for (let x = 15; x < 240; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x + (Math.random() - 0.5) * 6, 0);
      ctx.lineTo(x + (Math.random() - 0.5) * 6, 512);
      ctx.stroke();
    }

    ctx.fillStyle = '#dc2626';
    ctx.fillRect(20, 80, 216, 110);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(20, 185, 216, 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STRIKER', 128, 145);
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('PRO TITANIUM', 128, 172);

    ctx.fillStyle = 'rgba(230, 230, 230, 0.6)';
    ctx.fillRect(0, 0, 18, 512);
    ctx.fillRect(238, 0, 18, 512);

    const bladeTex = new THREE.CanvasTexture(canvas);
    bladeTex.colorSpace = THREE.SRGBColorSpace;
    this.bladeMat = new THREE.MeshStandardMaterial({
      map: bladeTex,
      roughness: 0.4,
      metalness: 0.05
    });

    const blade = new THREE.Mesh(bladeGeo, this.bladeMat);
    blade.position.set(0, -0.58, 0);
    blade.castShadow = true;
    parentGroup.add(blade);

    this.batBladeMesh = blade;
  }

  setBatSkin(skinName) {
    this.batSkin = skinName;
    if (!this.bladeMat) return;

    if (skinName === 'gold') {
      this.bladeMat.color.setHex(0xffd700);
      this.bladeMat.metalness = 0.85;
      this.bladeMat.roughness = 0.2;
    } else if (skinName === 'carbon') {
      this.bladeMat.color.setHex(0x1a1a1a);
      this.bladeMat.metalness = 0.4;
      this.bladeMat.roughness = 0.3;
    } else if (skinName === 'neon') {
      this.bladeMat.color.setHex(0xc4ff36);
      this.bladeMat.metalness = 0.1;
      this.bladeMat.roughness = 0.4;
    } else {
      this.bladeMat.color.setHex(0xffffff);
      this.bladeMat.metalness = 0.05;
      this.bladeMat.roughness = 0.4;
    }
  }

  setHandedness(handedness = 'right') {
    this.handedness = handedness === 'left' ? 'left' : 'right';
    this.baseBatsmanX = this.handedness === 'left' ? -0.22 : 0.22;
    this.targetBatsmanX = this.baseBatsmanX + this.batsmanOffset;
    if (this.batsman) {
      this.batsman.group.position.x = this.targetBatsmanX;
      this.setBatsmanStance();
    }
  }

  setBatsmanStance() {
    if (!this.batsman) return;
    const b = this.batsman;

    if (this.handedness === 'left') {
      b.group.rotation.y = Math.PI / 2;
      b.group.scale.x = -1;
      b.head.rotation.y = Math.PI / 2;
    } else {
      b.group.rotation.y = -Math.PI / 2;
      b.group.scale.x = 1;
      b.head.rotation.y = Math.PI / 2;
    }

    b.torso.position.y = 1.24;
    b.head.position.y = 1.58;
    b.torso.rotation.set(0.08, 0, 0);

    b.leftLeg.legGroup.position.set(-0.13, 0.9, 0);
    b.leftLeg.legGroup.rotation.set(-0.15, 0, 0);
    b.leftLeg.lowerLeg.rotation.set(0.25, 0, 0);

    b.rightLeg.legGroup.position.set(0.13, 0.9, 0);
    b.rightLeg.legGroup.rotation.set(-0.12, 0, 0);
    b.rightLeg.lowerLeg.rotation.set(0.22, 0, 0);

    b.leftArm.upperGroup.rotation.set(0.4, 0.2, -0.3);
    b.leftArm.foreArm.rotation.set(0.6, 0.1, 0);

    b.rightArm.upperGroup.rotation.set(0.35, -0.1, 0.2);
    b.rightArm.foreArm.rotation.set(0.55, -0.2, 0);

    b.batGroup.rotation.set(0.2, 0.1, -0.1);
  }

  // -------------------------------------------------------------
  // 2. HIGH-DETAIL 3D BOWLER
  // -------------------------------------------------------------
  createBowler() {
    const bowlerGroup = new THREE.Group();
    bowlerGroup.position.set(-0.25, 0, -16.0);

    const jerseyMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.7 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xc68642, roughness: 0.6 });

    const root = new THREE.Group();
    bowlerGroup.add(root);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.24), jerseyMat);
    torso.position.y = 1.25;
    torso.castShadow = true;
    root.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 16), skinMat);
    head.position.y = 1.62;
    root.add(head);

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 16, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
      jerseyMat
    );
    cap.position.set(0, 1.66, 0);
    root.add(cap);

    const makeBowlerLeg = (xOff) => {
      const legGroup = new THREE.Group();
      legGroup.position.set(xOff, 0.95, 0);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.44, 10), pantsMat);
      thigh.position.y = -0.22;
      legGroup.add(thigh);

      const calfGroup = new THREE.Group();
      calfGroup.position.y = -0.44;

      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.44, 10), pantsMat);
      calf.position.y = -0.22;
      calfGroup.add(calf);

      const shoe = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.08, 0.24),
        new THREE.MeshStandardMaterial({ color: 0xeeeeee })
      );
      shoe.position.set(0, -0.46, 0.04);
      calfGroup.add(shoe);

      legGroup.add(calfGroup);
      root.add(legGroup);
      return { legGroup, calfGroup };
    };

    const leftLeg = makeBowlerLeg(-0.13);
    const rightLeg = makeBowlerLeg(0.13);

    const leftArmGroup = new THREE.Group();
    leftArmGroup.position.set(-0.25, 1.45, 0);
    const leftArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.52, 10), skinMat);
    leftArmMesh.position.y = -0.26;
    leftArmGroup.add(leftArmMesh);
    root.add(leftArmGroup);

    const bowlingArmPivot = new THREE.Group();
    bowlingArmPivot.position.set(0.25, 1.45, 0);

    const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.55, 10), skinMat);
    armMesh.position.y = -0.28;
    bowlingArmPivot.add(armMesh);

    const ballGeo = new THREE.SphereGeometry(0.036, 16, 16);
    const ballMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
    const heldBall = new THREE.Mesh(ballGeo, ballMat);
    heldBall.position.set(0, -0.54, 0);
    bowlingArmPivot.add(heldBall);

    root.add(bowlingArmPivot);
    this.scene.add(bowlerGroup);

    this.bowler = {
      group: bowlerGroup,
      root,
      leftLeg,
      rightLeg,
      leftArm: leftArmGroup,
      bowlingArm: bowlingArmPivot,
      heldBall,
      state: 'idle',
      runProgress: 0,
      startZ: -18.0,
      releaseZ: -9.4
    };
  }

  // -------------------------------------------------------------
  // 3. WICKET KEEPER
  // -------------------------------------------------------------
  createWicketKeeper() {
    const keeperGroup = new THREE.Group();
    keeperGroup.position.set(0, 0, 12.4);

    const jerseyMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.7 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.5 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.22), jerseyMat);
    torso.position.y = 0.65;
    torso.rotation.x = 0.35;
    torso.castShadow = true;
    keeperGroup.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), jerseyMat);
    head.position.set(0, 0.95, -0.1);
    keeperGroup.add(head);

    const lGlove = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.14), gloveMat);
    lGlove.position.set(-0.18, 0.5, -0.32);
    keeperGroup.add(lGlove);

    const rGlove = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.14), gloveMat);
    rGlove.position.set(0.18, 0.5, -0.32);
    keeperGroup.add(rGlove);

    this.scene.add(keeperGroup);
    this.keeper = { group: keeperGroup, lGlove, rGlove };
  }

  // -------------------------------------------------------------
  // 4. FIELDERS
  // -------------------------------------------------------------
  createFielders() {
    const fieldPositions = [
      { name: 'Slip', x: 2.4, z: 12.0 },
      { name: 'Cover', x: -16.0, z: 7.0 },
      { name: 'Extra Cover', x: -24.0, z: -3.0 },
      { name: 'Mid-Off', x: -8.0, z: -14.0 },
      { name: 'Mid-On', x: 8.0, z: -14.0 },
      { name: 'Square Leg', x: 18.0, z: 8.0 },
      { name: 'Deep Mid-Wicket', x: 38.0, z: 6.0 },
      { name: 'Long-On', x: 18.0, z: -40.0 }
    ];

    const jerseyMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.7 });
    const torsoGeo = new THREE.BoxGeometry(0.36, 0.46, 0.22);
    const headGeo = new THREE.SphereGeometry(0.11, 14, 14);
    const legGeo = new THREE.CylinderGeometry(0.07, 0.06, 0.86, 8);

    fieldPositions.forEach((pos) => {
      const fielderGroup = new THREE.Group();
      fielderGroup.position.set(pos.x, 0, pos.z);

      const torso = new THREE.Mesh(torsoGeo, jerseyMat);
      torso.position.y = 1.15;
      torso.castShadow = true;
      fielderGroup.add(torso);

      const head = new THREE.Mesh(headGeo, jerseyMat);
      head.position.y = 1.48;
      fielderGroup.add(head);

      const leg = new THREE.Mesh(legGeo, pantsMat);
      leg.position.y = 0.43;
      fielderGroup.add(leg);

      fielderGroup.lookAt(0, 0, 9.1);
      this.scene.add(fielderGroup);
      this.fielders.push({
        name: pos.name,
        group: fielderGroup,
        homePos: new THREE.Vector3(pos.x, 0, pos.z)
      });
    });
  }

  // -------------------------------------------------------------
  // ANIMATION SYSTEM FOR ALL 20+ SHOTS
  // -------------------------------------------------------------
  playShot(shotType, power = 1.0) {
    if (!this.batsman) return;
    this.batsman.animState = 'executing';
    this.batsman.activeShot = shotType;
    this.batsman.shotProgress = 0;
    this.batsman.shotPower = Math.max(0.5, power);
    this._batsmanResetDelay = 0.65;
  }

  // Lateral footwork adjustment across crease (Left / Right guard shift)
  moveBatsman(direction, step = 0.08) {
    if (!this.batsman) return;
    const delta = (direction === 'left' || direction === -1) ? -step : step;
    this.batsmanOffset = Math.max(-0.40, Math.min(0.35, this.batsmanOffset + delta));
    this.targetBatsmanX = this.baseBatsmanX + this.batsmanOffset;
    this.shuffleFootwork(direction);
  }

  resetBatsmanPosition() {
    this.batsmanOffset = 0;
    this.targetBatsmanX = this.baseBatsmanX;
    if (this.batsman) {
      this.batsman.group.position.x = this.baseBatsmanX;
    }
  }

  shuffleFootwork(direction) {
    if (!this.batsman || this.batsman.animState !== 'stance') return;
    const b = this.batsman;
    const kick = (direction === 'left' || direction === -1) ? -0.06 : 0.06;
    b.leftLeg.legGroup.position.x = -0.13 + kick;
    b.rightLeg.legGroup.position.x = 0.13 + kick;
    this._footworkTimer = 0.12;
  }

  resetFielders() {
    for (let i = 0; i < this.fielders.length; i++) {
      const f = this.fielders[i];
      f.group.position.copy(f.homePos);
      f.group.lookAt(0, 0, 9.1);
    }
  }

  updateFielders(dt, ballPos, ballState, fielderSpeed = 6.2) {
    if (!ballPos || ballState !== 'hit') return;
    let closest = null;
    let minDistSq = Infinity;
    for (let i = 0; i < this.fielders.length; i++) {
      const f = this.fielders[i];
      const dx = ballPos.x - f.group.position.x;
      const dz = ballPos.z - f.group.position.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDistSq) {
        minDistSq = dSq;
        closest = f;
      }
    }
    if (closest && minDistSq > 0.25 && minDistSq < 1200) {
      const dist = Math.sqrt(minDistSq);
      const step = Math.min(dist, fielderSpeed * dt);
      closest.group.position.x += ((ballPos.x - closest.group.position.x) / dist) * step;
      closest.group.position.z += ((ballPos.z - closest.group.position.z) / dist) * step;
      closest.group.lookAt(ballPos.x, 0, ballPos.z);
    }
  }

  getBatsmanX() {
    return this.batsman ? this.batsman.group.position.x : this.baseBatsmanX;
  }

  update(dt) {
    this.updateBatsmanAnimation(dt);
    this.updateBowlerAnimation(dt);
  }

  updateBatsmanAnimation(dt) {
    if (!this.batsman) return;
    const b = this.batsman;
    b.animTime += dt;

    // Frame-rate independent exponential slide to chosen guard position
    const slideAlpha = 1 - Math.exp(-12.0 * dt);
    b.group.position.x += (this.targetBatsmanX - b.group.position.x) * slideAlpha;

    if (this._footworkTimer > 0) {
      this._footworkTimer -= dt;
      if (this._footworkTimer <= 0 && b.animState === 'stance') {
        b.leftLeg.legGroup.position.x = -0.13;
        b.rightLeg.legGroup.position.x = 0.13;
      }
    }

    if (b.animState === 'stance') {
      const tapCycle = Math.sin(b.animTime * 4.5);
      b.batGroup.rotation.x = 0.2 + (tapCycle > 0.4 ? tapCycle * 0.15 : 0);
      b.rightArm.upperGroup.rotation.x = 0.35 + (tapCycle > 0.4 ? tapCycle * 0.05 : 0);

      // Keep helmet visor & steel grill pointing down the pitch toward the bowler
      b.head.rotation.y = Math.PI / 2;
    } else if (b.animState === 'executing') {
      b.shotProgress += dt * (3.8 * (b.shotPower || 1.0));
      const p = Math.min(b.shotProgress, 1.0);
      const shot = b.activeShot || 'cover_drive';

      // 1. DRIVES (Cover Drive, Lofted Cover Drive, Inside-out, Square Drive)
      if (shot === 'cover_drive' || shot === 'square_drive') {
        b.leftLeg.legGroup.position.set(-0.25 * p, 0.9, -0.22 * p);
        b.leftLeg.lowerLeg.rotation.x = 0.4 * p;
        b.leftArm.upperGroup.rotation.set(-0.6 * p, 0.4 * p, -0.8 * p);
        b.rightArm.upperGroup.rotation.set(0.9 * p, -0.6 * p, 0.4 * p);
        b.batGroup.rotation.set(-1.1 * p, -0.8 * p, 0.5 * p);
      } else if (shot === 'lofted_cover_drive' || shot === 'inside_out_loft') {
        b.leftLeg.legGroup.position.set(-0.2 * p, 0.9, -0.25 * p);
        b.torso.rotation.x = -0.25 * p;
        b.batGroup.rotation.set(-1.6 * p, -0.9 * p, 0.6 * p);
      }
      // 2. STRAIGHT SHOTS (Straight Drive, Downtown Loft)
      else if (shot === 'straight_drive') {
        b.leftLeg.legGroup.position.set(-0.05 * p, 0.9, -0.3 * p);
        b.leftArm.upperGroup.rotation.set(-0.5 * p, 0.1 * p, -0.4 * p);
        b.rightArm.upperGroup.rotation.set(0.85 * p, 0.1 * p, 0.1 * p);
        b.batGroup.rotation.set(-1.2 * p, 0.0, 0.2 * p);
      } else if (shot === 'straight_loft' || shot === 'lofted_six') {
        b.leftLeg.legGroup.position.set(-0.1 * p, 0.9, -0.28 * p);
        b.torso.rotation.x = -0.35 * p;
        b.batGroup.rotation.set(-1.85 * p, 0.1 * p, 0.3 * p);
      }
      // 3. LEG SIDE (On Drive, Flick, Pick-up Six, Midwicket Flick)
      else if (shot === 'on_drive' || shot === 'midwicket_flick' || shot === 'flick_off_toes') {
        b.leftLeg.legGroup.position.set(0.15 * p, 0.9, -0.2 * p);
        b.torso.rotation.y = 0.5 * p;
        b.batGroup.rotation.set(-0.9 * p, 0.8 * p, -0.4 * p);
      } else if (shot === 'pickup_six') {
        b.leftLeg.legGroup.position.set(0.12 * p, 0.9, -0.22 * p);
        b.torso.rotation.y = 0.65 * p;
        b.batGroup.rotation.set(-1.75 * p, 1.1 * p, -0.5 * p);
      }
      // 4. CUTS (Square Cut, Late Cut, Slash Third Man)
      else if (shot === 'square_cut' || shot === 'late_cut') {
        b.rightLeg.legGroup.position.set(-0.16 * p, 0.9, 0.12 * p);
        b.batGroup.rotation.set(-0.3 * p, -1.25 * p, 0.85 * p);
      } else if (shot === 'slash_third_man') {
        b.rightLeg.legGroup.position.set(-0.18 * p, 0.9, 0.15 * p);
        b.batGroup.rotation.set(-1.4 * p, -1.35 * p, 0.9 * p);
      }
      // 5. PULLS & HOOKS (Pull Shot, Lofted Pull, Hook Shot)
      else if (shot === 'pull_shot' || shot === 'lofted_pull' || shot === 'hook_shot') {
        b.rightLeg.legGroup.position.set(0.2 * p, 0.9, 0.18 * p);
        b.torso.rotation.y = 0.95 * p;
        b.batGroup.rotation.set(-0.5 * p, 1.35 * p, -0.75 * p);
      }
      // 6. UPPER CUT
      else if (shot === 'upper_cut') {
        b.rightLeg.legGroup.position.set(-0.15 * p, 0.9, 0.2 * p);
        b.torso.rotation.x = -0.2 * p;
        b.batGroup.rotation.set(-1.6 * p, -1.2 * p, 1.1 * p); // High blade sliced over third man
      }
      // 7. HELICOPTER SHOT
      else if (shot === 'helicopter') {
        b.torso.rotation.y = 0.75 * p;
        b.batGroup.rotation.set(-2.2 * p, 1.45 * p, -1.2 * p);
      }
      // 8. PADDLE SCOOP / DILSCOOP
      else if (shot === 'paddle_scoop') {
        b.leftLeg.legGroup.position.set(0.0, 0.65 * (1 - p * 0.4), -0.15 * p); // Kneeling down
        b.torso.rotation.x = 0.4 * p;
        b.batGroup.rotation.set(1.1 * p, 0.0, 0.0); // Blade angled up ramp over head
      }
      // 9. REVERSE SWEEP
      else if (shot === 'reverse_sweep') {
        b.torso.rotation.y = -0.7 * p;
        b.batGroup.rotation.set(-0.8 * p, -1.4 * p, 0.9 * p);
      }
      // 10. DEFENSE & DUCK
      else if (shot === 'duck_leave') {
        b.torso.position.y = 1.24 - 0.45 * p; // Ducking body low
        b.head.position.y = 1.58 - 0.45 * p;
        b.batGroup.rotation.set(0.5 * p, -0.4 * p, 0.0);
      } else if (shot === 'defend' || shot === 'forward_defense' || shot === 'dig_out') {
        b.leftLeg.legGroup.position.set(-0.08 * p, 0.9, -0.2 * p);
        b.batGroup.rotation.set(-0.55 * p, 0.05 * p, 0.0);
      }

      if (p >= 1.0) {
        this._batsmanResetDelay -= dt;
        if (this._batsmanResetDelay <= 0) {
          this.setBatsmanStance();
          this.batsman.animState = 'stance';
        }
      }
    }
  }

  startBowlerRunup(onReleaseCallback, bowlerConfig, difficultyId) {
    if (!this.bowler) return;
    const b = this.bowler;
    b.state = 'runup';
    b.runProgress = 0;

    const isFast = (bowlerConfig && (bowlerConfig.type.includes('Fast') || bowlerConfig.type.includes('Swing')));
    const isExpert = (difficultyId === 'expert');

    // User requirement: "add some time with fast bowler to adjust position, not for expert mode"
    if (isExpert) {
      // Fast, relentless run-up in expert mode (0.95 seconds)
      b.runSpeed = isFast ? 1.05 : 1.0;
      b.startZ = -17.0;
    } else {
      // Non-expert (Easy, Medium, Hard): give ~2.5 - 2.8 seconds run-up for fast bowler so player has time to position!
      b.runSpeed = isFast ? 0.38 : 0.55;
      b.startZ = isFast ? -24.0 : -18.0;
    }

    b.group.position.z = b.startZ;
    b.heldBall.visible = true;
    this.onBallRelease = onReleaseCallback;
  }

  updateBowlerAnimation(dt) {
    if (!this.bowler || this.bowler.state === 'idle') return;
    const b = this.bowler;

    if (b.state === 'runup') {
      b.runProgress += dt * (b.runSpeed || 0.85);
      const p = Math.min(b.runProgress, 1.0);
      b.group.position.z = b.startZ + (b.releaseZ - b.startZ) * p;

      const strideFreq = (b.runSpeed && b.runSpeed < 0.5) ? 14.0 : 18.0;
      const stride = Math.sin(p * strideFreq);
      b.leftLeg.legGroup.rotation.x = stride * 0.7;
      b.rightLeg.legGroup.rotation.x = -stride * 0.7;
      b.leftArm.rotation.x = -stride * 0.8;

      if (p > 0.65) {
        const armP = (p - 0.65) / 0.35;
        b.bowlingArm.rotation.x = -Math.PI * 2 * armP;
      }

      if (p >= 0.98 && b.heldBall.visible) {
        b.heldBall.visible = false;
        b.state = 'followthrough';

        if (this.onBallRelease) {
          const releaseWorldPos = new THREE.Vector3(
            b.group.position.x + 0.25,
            2.15,
            b.group.position.z + 0.3
          );
          this.onBallRelease(releaseWorldPos);
        }
      }
    } else if (b.state === 'followthrough') {
      b.group.position.x += dt * 0.4;
      b.group.position.z += dt * 0.8;
      b.bowlingArm.rotation.x = -0.5;

      if (b.group.position.z > -7.5) {
        b.state = 'idle';
      }
    }
  }
}
