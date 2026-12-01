import * as THREE from 'three';

export class Stadium {
  constructor(scene) {
    this.scene = scene;
    this.stumps = {
      batter: { group: new THREE.Group(), posts: [], bails: [], isBroken: false },
      bowler: { group: new THREE.Group(), posts: [], bails: [] }
    };
    this.ledRibbonMaterials = [];
    this.floodlights = [];
    this.dustParticles = null;
    this.dustGeometry = null;

    this.build();
  }

  build() {
    this.createSkyAndAtmosphere();
    this.createOutfield();
    this.createPitch();
    this.createCreaseMarkings();
    this.createBoundaryAndInnerCircle();
    this.createZingStumps();
    this.createGrandstands();
    this.createFloodlights();
    this.createPitchParticles();
  }

  createSkyAndAtmosphere() {
    const skyGeo = new THREE.SphereGeometry(220, 32, 24);
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#060a14');
    grad.addColorStop(0.5, '#0d182b');
    grad.addColorStop(0.85, '#1b2d4b');
    grad.addColorStop(1.0, '#31223e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 256);

    const skyTex = new THREE.CanvasTexture(canvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false
    });
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(skyMesh);

    const ambient = new THREE.AmbientLight(0x405570, 0.75);
    this.scene.add(ambient);

    const hemiLight = new THREE.HemisphereLight(0x7c9bb8, 0x1f3418, 0.65);
    this.scene.add(hemiLight);
  }

  createOutfield() {
    const groundGeo = new THREE.CircleGeometry(78, 64);
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#225522';
    ctx.fillRect(0, 0, 1024, 1024);

    const center = 512;
    for (let r = 50; r < 512; r += 28) {
      ctx.beginPath();
      ctx.arc(center, center, r, 0, Math.PI * 2);
      ctx.lineWidth = 14;
      ctx.strokeStyle = (Math.floor(r / 28) % 2 === 0) ? '#286328' : '#1d491d';
      ctx.stroke();
    }

    for (let i = 0; i < 40000; i++) {
      const x = Math.random() * 1024;
      const y = Math.random() * 1024;
      const shade = Math.random() > 0.5 ? 'rgba(50, 120, 50, 0.12)' : 'rgba(20, 50, 20, 0.12)';
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, 2, 2);
    }

    const grassTex = new THREE.CanvasTexture(canvas);
    grassTex.colorSpace = THREE.SRGBColorSpace;
    grassTex.wrapS = THREE.RepeatWrapping;
    grassTex.wrapT = THREE.RepeatWrapping;

    const groundMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.85,
      metalness: 0.05
    });

    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  createPitch() {
    const pitchGeo = new THREE.PlaneGeometry(3.2, 21.0, 16, 64);
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, 1024);
    grad.addColorStop(0, '#c7ab78');
    grad.addColorStop(0.3, '#bfa26e');
    grad.addColorStop(0.5, '#c5a975');
    grad.addColorStop(0.7, '#bda06c');
    grad.addColorStop(1, '#c7ab78');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 1024);

    // Footmarks
    ctx.fillStyle = 'rgba(150, 120, 75, 0.35)';
    ctx.beginPath();
    ctx.ellipse(90, 320, 35, 70, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(165, 320, 35, 70, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(90, 704, 35, 70, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(165, 704, 35, 70, 0, 0, Math.PI * 2);
    ctx.fill();

    const pitchTex = new THREE.CanvasTexture(canvas);
    pitchTex.colorSpace = THREE.SRGBColorSpace;
    const pitchMat = new THREE.MeshStandardMaterial({
      map: pitchTex,
      roughness: 0.9,
      metalness: 0.05
    });

    const pitch = new THREE.Mesh(pitchGeo, pitchMat);
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.y = 0.005;
    pitch.receiveShadow = true;
    this.scene.add(pitch);
  }

  createCreaseMarkings() {
    const creaseMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const makeLine = (w, h, x, z) => {
      const geo = new THREE.PlaneGeometry(w, h);
      const m = new THREE.Mesh(geo, creaseMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.012, z);
      this.scene.add(m);
      return m;
    };

    const lineWidth = 0.06;
    const poppingWidth = 2.64;

    // Batter End Creases
    makeLine(poppingWidth, lineWidth, 0, 8.84); // Popping crease
    makeLine(2.0, lineWidth, 0, 10.06);        // Bowling crease (through stumps)
    makeLine(lineWidth, 1.3, -1.0, 9.45);      // Return creases
    makeLine(lineWidth, 1.3, 1.0, 9.45);

    // Bowler End Creases
    makeLine(poppingWidth, lineWidth, 0, -8.84);
    makeLine(2.0, lineWidth, 0, -10.06);
    makeLine(lineWidth, 1.3, -1.0, -9.45);
    makeLine(lineWidth, 1.3, 1.0, -9.45);
  }

  createBoundaryAndInnerCircle() {
    const ropeRadius = 68;
    const ropeGeo = new THREE.TorusGeometry(ropeRadius, 0.08, 8, 80);
    const ropeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.6
    });
    const rope = new THREE.Mesh(ropeGeo, ropeMat);
    rope.rotation.x = Math.PI / 2;
    rope.position.y = 0.08;
    this.scene.add(rope);

    const foamGeo = new THREE.BoxGeometry(0.3, 0.25, 1.2);
    const foamMat = new THREE.MeshStandardMaterial({ color: 0x0044aa, roughness: 0.4 });
    const count = 48;
    const foamInstanced = new THREE.InstancedMesh(foamGeo, foamMat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const x = Math.sin(angle) * (ropeRadius + 0.35);
      const z = Math.cos(angle) * (ropeRadius + 0.35);
      dummy.position.set(x, 0.12, z);
      dummy.rotation.set(0, angle + Math.PI / 2, 0);
      dummy.updateMatrix();
      foamInstanced.setMatrixAt(i, dummy.matrix);
    }
    foamInstanced.instanceMatrix.needsUpdate = true;
    this.scene.add(foamInstanced);

    const innerRadius = 27.4;
    const dotCount = 36;
    const dotGeo = new THREE.CircleGeometry(0.18, 12);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, opacity: 0.8, transparent: true });
    const dotsInstanced = new THREE.InstancedMesh(dotGeo, dotMat, dotCount);

    for (let i = 0; i < dotCount; i++) {
      const angle = (i / dotCount) * Math.PI * 2;
      const x = Math.sin(angle) * innerRadius;
      const z = Math.cos(angle) * innerRadius;
      dummy.position.set(x, 0.015, z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      dotsInstanced.setMatrixAt(i, dummy.matrix);
    }
    dotsInstanced.instanceMatrix.needsUpdate = true;
    this.scene.add(dotsInstanced);
  }

  // High-Visibility 3D Zing Stumps & Bails with Glowing LEDs
  createZingStumps() {
    const stumpMat = new THREE.MeshStandardMaterial({
      color: 0xfcd34d, // Bright, rich English Ash wood
      roughness: 0.28,
      metalness: 0.12
    });

    const bandMat = new THREE.MeshStandardMaterial({
      color: 0x18181b, // Dark sponsor band around stumps
      roughness: 0.4
    });

    this.zingLedMat = new THREE.MeshStandardMaterial({
      color: 0x00f5ff,
      emissive: 0x00f5ff,
      emissiveIntensity: 1.35,
      roughness: 0.15
    });

    const baseGeo = new THREE.BoxGeometry(0.36, 0.02, 0.10);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6 });
    const shadowGeo = new THREE.PlaneGeometry(0.42, 0.16);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x05101a, transparent: true, opacity: 0.55 });
    const socketGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.024, 16);
    const socketMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.2 });
    const cylGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.72, 16);
    const bandGeo = new THREE.CylinderGeometry(0.0245, 0.0245, 0.18, 16);
    const ledGeo = new THREE.BoxGeometry(0.010, 0.66, 0.009);
    const bailMat = new THREE.MeshStandardMaterial({ color: 0xfcd34d, roughness: 0.28 });
    const bailGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.115, 12);
    const bailLedGeo = new THREE.SphereGeometry(0.014, 8, 8);

    const createWicketSet = (zPos, isBatterWicket = true) => {
      const group = new THREE.Group();
      group.position.set(0, 0, zPos);

      // Pitch stump plate base marker (dark rubber base with metallic ring sockets)
      const baseMesh = new THREE.Mesh(baseGeo, baseMat);
      baseMesh.position.y = 0.01;
      baseMesh.receiveShadow = true;
      group.add(baseMesh);

      // Shadow decal on turf under stumps
      const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      shadowMesh.rotation.x = -Math.PI / 2;
      shadowMesh.position.y = 0.006;
      group.add(shadowMesh);

      const posts = [];
      const stumpOffsets = [-0.114, 0, 0.114]; // Leg, Middle, Off

      stumpOffsets.forEach((xOff) => {
        const stumpGroup = new THREE.Group();
        stumpGroup.position.set(xOff, 0, 0);

        // Chrome base socket ring
        const socketMesh = new THREE.Mesh(socketGeo, socketMat);
        socketMesh.position.y = 0.012;
        stumpGroup.add(socketMesh);

        // Substantial wooden cylinder: radius 0.024m, height 0.72m
        const postMesh = new THREE.Mesh(cylGeo, stumpMat);
        postMesh.position.y = 0.72 / 2;
        postMesh.castShadow = true;
        stumpGroup.add(postMesh);

        // Sponsor brand band in middle of stump
        const bandMesh = new THREE.Mesh(bandGeo, bandMat);
        bandMesh.position.y = 0.45;
        stumpGroup.add(bandMesh);

        // Zing LED Strip down the center: front AND back for 360° visibility
        const ledMeshFront = new THREE.Mesh(ledGeo, this.zingLedMat);
        ledMeshFront.position.set(0, 0.72 / 2, 0.020);
        stumpGroup.add(ledMeshFront);

        const ledMeshBack = new THREE.Mesh(ledGeo, this.zingLedMat);
        ledMeshBack.position.set(0, 0.72 / 2, -0.020);
        stumpGroup.add(ledMeshBack);

        group.add(stumpGroup);
        posts.push({
          mesh: stumpGroup,
          origPos: stumpGroup.position.clone(),
          origRot: stumpGroup.rotation.clone(),
          velocity: new THREE.Vector3(),
          rotVelocity: new THREE.Vector3()
        });
      });

      // Bails on top
      const bails = [];
      const bailOffsets = [-0.057, 0.057];

      bailOffsets.forEach((xOff) => {
        const bailGroup = new THREE.Group();
        bailGroup.position.set(xOff, 0.73, 0);

        const bailMesh = new THREE.Mesh(bailGeo, bailMat);
        bailMesh.rotation.z = Math.PI / 2;
        bailMesh.castShadow = true;
        bailGroup.add(bailMesh);

        const bailLed = new THREE.Mesh(bailLedGeo, this.zingLedMat);
        bailLed.position.set(0, 0, 0);
        bailGroup.add(bailLed);

        group.add(bailGroup);
        bails.push({
          mesh: bailGroup,
          origPos: bailGroup.position.clone(),
          origRot: bailGroup.rotation.clone(),
          velocity: new THREE.Vector3(),
          rotVelocity: new THREE.Vector3()
        });
      });

      this.scene.add(group);
      return { group, posts, bails, isBroken: false };
    };

    this.stumps.batter = createWicketSet(10.06, true);
    this.stumps.bowler = createWicketSet(-10.06, false);
  }

  triggerWicketExplosion(ballVel) {
    if (this.stumps.batter.isBroken) return;
    this.stumps.batter.isBroken = true;

    // Flash Zing LED bright red
    this.zingLedMat.emissive.setHex(0xff1100);
    this.zingLedMat.emissiveIntensity = 3.5;

    const baseImpulse = ballVel ? ballVel.clone().multiplyScalar(0.2) : new THREE.Vector3(0, 3, 4);

    this.stumps.batter.bails.forEach((bail) => {
      bail.velocity.set(
        (Math.random() - 0.5) * 4 + baseImpulse.x,
        4.5 + Math.random() * 3.5,
        baseImpulse.z * 0.8 + (Math.random() - 0.5) * 2
      );
      bail.rotVelocity.set(
        Math.random() * 20 - 10,
        Math.random() * 20 - 10,
        Math.random() * 20 - 10
      );
    });

    this.stumps.batter.posts.forEach((post, idx) => {
      const scatterFactor = (idx === 1) ? 1.0 : 0.6;
      post.velocity.set(
        (Math.random() - 0.5) * 2 + baseImpulse.x * 0.5,
        2.5 * scatterFactor + Math.random() * 2.0,
        baseImpulse.z * 0.6 * scatterFactor
      );
      post.rotVelocity.set(
        Math.random() * 15 - 7.5,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10
      );
    });
  }

  resetStumps() {
    this.stumps.batter.isBroken = false;
    this.zingLedMat.emissive.setHex(0x00e5ff);
    this.zingLedMat.emissiveIntensity = 0.85;

    this.stumps.batter.posts.forEach((post) => {
      post.mesh.position.copy(post.origPos);
      post.mesh.rotation.copy(post.origRot);
      post.velocity.set(0, 0, 0);
      post.rotVelocity.set(0, 0, 0);
    });

    this.stumps.batter.bails.forEach((bail) => {
      bail.mesh.position.copy(bail.origPos);
      bail.mesh.rotation.copy(bail.origRot);
      bail.velocity.set(0, 0, 0);
      bail.rotVelocity.set(0, 0, 0);
    });
  }

  updateStumpPhysics(dt) {
    if (!this.stumps.batter.isBroken) return;
    const gravity = -18.0;

    this.stumps.batter.posts.forEach((post) => {
      if (post.velocity.lengthSq() > 0.001) {
        post.velocity.y += gravity * dt;
        post.mesh.position.addScaledVector(post.velocity, dt);

        post.mesh.rotation.x += post.rotVelocity.x * dt;
        post.mesh.rotation.y += post.rotVelocity.y * dt;
        post.mesh.rotation.z += post.rotVelocity.z * dt;

        if (post.mesh.position.y < 0.1) {
          post.mesh.position.y = 0.1;
          post.velocity.y *= -0.3;
          post.velocity.x *= 0.6;
          post.velocity.z *= 0.6;
          post.rotVelocity.multiplyScalar(0.7);
        }
      }
    });

    this.stumps.batter.bails.forEach((bail) => {
      if (bail.velocity.lengthSq() > 0.001) {
        bail.velocity.y += gravity * dt;
        bail.mesh.position.addScaledVector(bail.velocity, dt);

        bail.mesh.rotation.x += bail.rotVelocity.x * dt;
        bail.mesh.rotation.y += bail.rotVelocity.y * dt;
        bail.mesh.rotation.z += bail.rotVelocity.z * dt;

        if (bail.mesh.position.y < 0.03) {
          bail.mesh.position.y = 0.03;
          bail.velocity.y *= -0.35;
          bail.velocity.x *= 0.55;
          bail.velocity.z *= 0.55;
          bail.rotVelocity.multiplyScalar(0.65);
        }
      }
    });
  }

  createGrandstands() {
    const stadiumRadius = 78;
    const tier1Height = 8;
    const tier2Height = 18;
    const tierWidth = 14;

    const tier1Geo = new THREE.CylinderGeometry(
      stadiumRadius + tierWidth,
      stadiumRadius,
      tier1Height,
      48,
      1,
      true
    );
    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x3a424e,
      roughness: 0.8
    });
    const tier1 = new THREE.Mesh(tier1Geo, concreteMat);
    tier1.position.y = tier1Height / 2;
    this.scene.add(tier1);

    const tier2Geo = new THREE.CylinderGeometry(
      stadiumRadius + tierWidth * 2.2,
      stadiumRadius + tierWidth,
      tier2Height,
      48,
      1,
      true
    );
    const tier2Mat = new THREE.MeshStandardMaterial({
      color: 0x272c35,
      roughness: 0.8
    });
    const tier2 = new THREE.Mesh(tier2Geo, tier2Mat);
    tier2.position.y = tier1Height + tier2Height / 2;
    this.scene.add(tier2);

    const roofGeo = new THREE.RingGeometry(stadiumRadius + 8, stadiumRadius + tierWidth * 2.5, 48);
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x1f242b,
      side: THREE.DoubleSide,
      roughness: 0.6
    });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.rotation.x = Math.PI / 2;
    roof.position.y = tier1Height + tier2Height + 3.5;
    this.scene.add(roof);

    const crowdCount = 7500;
    const crowdGeo = new THREE.BufferGeometry();
    const crowdPos = new Float32Array(crowdCount * 3);
    const crowdCol = new Float32Array(crowdCount * 3);

    const teamColors = [
      new THREE.Color(0x0055ff),
      new THREE.Color(0xffcc00),
      new THREE.Color(0xdd2222),
      new THREE.Color(0xffffff),
      new THREE.Color(0x00cc66),
      new THREE.Color(0xff6600)
    ];

    for (let i = 0; i < crowdCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const tierChoice = Math.random() > 0.4;
      let r, y;
      if (!tierChoice) {
        r = stadiumRadius + Math.random() * tierWidth;
        y = 1.0 + (r - stadiumRadius) * (tier1Height / tierWidth) + (Math.random() - 0.5) * 0.4;
      } else {
        r = stadiumRadius + tierWidth + Math.random() * (tierWidth * 1.2);
        y = tier1Height + (r - (stadiumRadius + tierWidth)) * (tier2Height / (tierWidth * 1.2)) + (Math.random() - 0.5) * 0.4;
      }

      crowdPos[i * 3] = Math.sin(angle) * r;
      crowdPos[i * 3 + 1] = y;
      crowdPos[i * 3 + 2] = Math.cos(angle) * r;

      const c = teamColors[Math.floor(Math.random() * teamColors.length)];
      crowdCol[i * 3] = c.r;
      crowdCol[i * 3 + 1] = c.g;
      crowdCol[i * 3 + 2] = c.b;
    }

    crowdGeo.setAttribute('position', new THREE.BufferAttribute(crowdPos, 3));
    crowdGeo.setAttribute('color', new THREE.BufferAttribute(crowdCol, 3));

    const crowdMat = new THREE.PointsMaterial({
      size: 0.65,
      vertexColors: true,
      sizeAttenuation: true
    });
    this.crowdPoints = new THREE.Points(crowdGeo, crowdMat);
    this.scene.add(this.crowdPoints);

    const ledRadius = stadiumRadius - 0.5;
    const ledGeo = new THREE.CylinderGeometry(ledRadius, ledRadius, 1.3, 64, 1, true);

    const ledCanvas = document.createElement('canvas');
    ledCanvas.width = 1024;
    ledCanvas.height = 128;
    const lctx = ledCanvas.getContext('2d');
    lctx.fillStyle = '#0a101d';
    lctx.fillRect(0, 0, 1024, 128);

    const brands = ['ANTIGRAVITY CRICKET', 'POWER SHOT 6', 'SPEED RADAR', 'T20 STRIKERS', 'SUPER OVER'];
    brands.forEach((brand, idx) => {
      lctx.fillStyle = idx % 2 === 0 ? '#c4ff36' : '#00e5ff';
      lctx.font = 'bold 36px sans-serif';
      lctx.fillText(brand, idx * 210 + 20, 78);
    });

    this.ledTex = new THREE.CanvasTexture(ledCanvas);
    this.ledTex.colorSpace = THREE.SRGBColorSpace;
    this.ledTex.wrapS = THREE.RepeatWrapping;
    this.ledTex.repeat.set(8, 1);

    const ledMat = new THREE.MeshBasicMaterial({
      map: this.ledTex,
      side: THREE.BackSide
    });
    const ledWall = new THREE.Mesh(ledGeo, ledMat);
    ledWall.position.y = 0.65;
    this.scene.add(ledWall);
  }

  createFloodlights() {
    const towerRadius = 88;
    const towerHeight = 38;
    const angles = [
      Math.PI * 0.25,
      Math.PI * 0.75,
      Math.PI * 1.25,
      Math.PI * 1.75
    ];

    const towerGeo = new THREE.CylinderGeometry(0.8, 1.6, towerHeight, 8);
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x4a5568, metalness: 0.8, roughness: 0.3 });

    const lampHeadGeo = new THREE.BoxGeometry(6.0, 4.0, 0.8);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffffee });

    angles.forEach((angle, idx) => {
      const x = Math.sin(angle) * towerRadius;
      const z = Math.cos(angle) * towerRadius;

      const mast = new THREE.Mesh(towerGeo, towerMat);
      mast.position.set(x, towerHeight / 2, z);
      this.scene.add(mast);

      const head = new THREE.Mesh(lampHeadGeo, lampMat);
      head.position.set(x, towerHeight, z);
      head.lookAt(0, 2, 0);
      this.scene.add(head);

      const spot = new THREE.DirectionalLight(0xfff6e5, idx === 0 ? 1.85 : 0.95);
      spot.position.set(x, towerHeight, z);
      spot.target.position.set(0, 0, 2.0);
      
      // Single primary shadow-casting directional floodlight fitted tightly to pitch + crease
      if (idx === 0) {
        spot.castShadow = true;
        spot.shadow.mapSize.set(2048, 2048);
        spot.shadow.camera.near = 40;
        spot.shadow.camera.far = 145;
        spot.shadow.camera.left = -16;
        spot.shadow.camera.right = 16;
        spot.shadow.camera.top = 18;
        spot.shadow.camera.bottom = -18;
        spot.shadow.bias = -0.0005;
        spot.shadow.normalBias = 0.02;
      }

      this.scene.add(spot);
      this.scene.add(spot.target);
      this.floodlights.push(spot);
    });
  }

  // Enhanced Pitch Dust Explosion
  createPitchParticles() {
    const count = 90;
    this.dustGeometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = 0;
      positions[i * 3 + 1] = -100;
      positions[i * 3 + 2] = 0;
    }

    this.dustGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.dustParticles = {
      points: new THREE.Points(
        this.dustGeometry,
        new THREE.PointsMaterial({
          color: 0xdfba82,
          size: 0.45,
          transparent: true,
          opacity: 0.95
        })
      ),
      velocities: [],
      active: false,
      timer: 0
    };

    for (let i = 0; i < count; i++) {
      this.dustParticles.velocities.push(new THREE.Vector3());
    }

    this.scene.add(this.dustParticles.points);
  }

  spawnPitchDust(x, z) {
    if (!this.dustParticles) return;
    const count = 90;
    const pos = this.dustGeometry.attributes.position.array;
    this.dustParticles.active = true;
    this.dustParticles.timer = 0.55;

    for (let i = 0; i < count; i++) {
      pos[i * 3] = x + (Math.random() - 0.5) * 0.2;
      pos[i * 3 + 1] = 0.05 + Math.random() * 0.15;
      pos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.2;

      const angle = Math.random() * Math.PI * 2;
      const speed = 1.0 + Math.random() * 2.0;
      this.dustParticles.velocities[i].set(
        Math.cos(angle) * speed,
        1.2 + Math.random() * 2.2,
        Math.sin(angle) * speed
      );
    }
    this.dustGeometry.attributes.position.needsUpdate = true;
  }

  update(dt) {
    if (this.ledTex) {
      this.ledTex.offset.x -= dt * 0.06;
    }

    this.updateStumpPhysics(dt);

    if (this.dustParticles && this.dustParticles.active) {
      this.dustParticles.timer -= dt;
      const pos = this.dustGeometry.attributes.position.array;
      const count = 90;
      for (let i = 0; i < count; i++) {
        const vel = this.dustParticles.velocities[i];
        vel.y -= 5.5 * dt;
        pos[i * 3] += vel.x * dt;
        pos[i * 3 + 1] += vel.y * dt;
        pos[i * 3 + 2] += vel.z * dt;
      }
      this.dustGeometry.attributes.position.needsUpdate = true;

      if (this.dustParticles.timer <= 0) {
        this.dustParticles.active = false;
        for (let i = 0; i < count; i++) {
          pos[i * 3 + 1] = -100;
        }
        this.dustGeometry.attributes.position.needsUpdate = true;
      }
    }
  }
}
