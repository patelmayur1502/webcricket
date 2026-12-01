import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Stadium } from './stadium.js';
import { CharactersManager } from './characters.js';
import { PhysicsEngine, BOWLER_TYPES, DIFFICULTY_SETTINGS } from './physics.js';
import { ShotSystem } from './shots.js';
import { ControlsManager } from './controls.js';
import { WebcamTracker } from './webcam.js';
import { WagonWheel } from './wagonwheel.js';
import { CameraDirector } from './camera.js';
import { MatchEngine } from './match.js';
import { sound } from './audio.js';
import { loadPrefs, savePrefs } from './save.js';

class CricketGame {
  constructor() {
    this.container = document.getElementById('canvas-container');
    this.prefs = loadPrefs();
    this.currentBowlerIndex = this.prefs.bowlerIndex;
    this.isBallInPlay = false;
    this.pendingWagonIndex = -1;

    this.timeScale = 1.0;
    this._hitStopId = 0;
    this._hitStopTimer = null;
    this._bannerHideTimer = null;
    this._lastFocusedBeforeModal = null;

    this.initThree();
    this.initModules();
    this.initUI();
    this.applySavedPrefs();
    this.updateStanceUI();
    this.startLoop();
  }

  initThree() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0a1424, 0.005);

    this.camera = new THREE.PerspectiveCamera(
      52,
      window.innerWidth / window.innerHeight,
      0.1,
      500
    );

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.container.appendChild(this.renderer.domElement);

    // Procedural studio IBL for crisp helmet grill, chrome sockets, and metallic bat skins
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(room, 0.04).texture;
    this.scene.environmentIntensity = 0.45;
    room.dispose();
    pmrem.dispose();

    // Context loss / restore resilience
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      if (this.cameraDirector) {
        this.cameraDirector.handleResize(w, h);
      } else {
        this.camera.updateProjectionMatrix();
      }
      this.renderer.setSize(w, h);
    });

    this.timer = new THREE.Timer();
    this.timer.connect(document);

    Object.assign(window, {
      renderer: this.renderer,
      scene: this.scene,
      camera: this.camera,
      game: this
    });
  }

  initModules() {
    this.stadium = new Stadium(this.scene);
    this.characters = new CharactersManager(this.scene);
    this.physics = new PhysicsEngine(this.scene, this.stadium, this.characters);
    this.shots = new ShotSystem(this.physics, this.characters);
    this.cameraDirector = new CameraDirector(this.camera, this.renderer.domElement);
    this.cameraDirector.handleResize(window.innerWidth, window.innerHeight);

    // Wagon wheel
    const wagonCanvas = document.getElementById('wagon-canvas');
    this.wagonWheel = new WagonWheel(wagonCanvas);

    // Match Engine
    this.match = new MatchEngine({
      mode: this.prefs.mode,
      onScoreUpdate: (state) => this.updateScoreUI(state),
      onMatchEnd: (summary) => this.showMatchEndModal(summary)
    });

    // Batting Controls (Immediate Swipe, Keyboard & Footwork Movement)
    this.controls = new ControlsManager(
      this.container,
      (shotType, speed, aimVec) => {
        this.handleShotAttempt(shotType, speed, aimVec);
      },
      (direction) => {
        this.characters.moveBatsman(direction);
        this.updateStanceUI();
      },
      {
        onBowlNext: () => this.deliverNextBall(),
        onEscape: () => this.closeAllModals()
      }
    );

    // Webcam Motion Tracking
    const video = document.getElementById('webcam-video');
    const canvas = document.getElementById('webcam-canvas');
    this.webcam = new WebcamTracker(video, canvas, (swingData) => {
      const bar = document.getElementById('pip-motion-bar');
      if (bar) {
        bar.style.width = `${Math.min(100, swingData.energy * 3)}%`;
        setTimeout(() => { bar.style.width = '0%'; }, 200);
      }
      this.handleShotAttempt('auto', swingData.speed, swingData.aimVector);
    });
  }

  openModal(modal) {
    if (!modal) return;
    this._lastFocusedBeforeModal = document.activeElement;
    modal.classList.add('active');
    const focusTarget = modal.querySelector('button, select, input');
    if (focusTarget) focusTarget.focus();
  }

  closeModal(modal) {
    if (!modal) return;
    modal.classList.remove('active');
    if (this._lastFocusedBeforeModal && typeof this._lastFocusedBeforeModal.focus === 'function') {
      this._lastFocusedBeforeModal.focus();
      this._lastFocusedBeforeModal = null;
    }
  }

  closeAllModals() {
    document.querySelectorAll('.modal-overlay.active').forEach((m) => m.classList.remove('active'));
    if (this._lastFocusedBeforeModal && typeof this._lastFocusedBeforeModal.focus === 'function') {
      this._lastFocusedBeforeModal.focus();
      this._lastFocusedBeforeModal = null;
    }
  }

  triggerHitStop(durationSec = 0.045, slowScale = 0.08) {
    if (this.prefs.reduceMotion) return;
    const myId = ++this._hitStopId;
    this.timeScale = slowScale;
    if (this._hitStopTimer) clearTimeout(this._hitStopTimer);
    this._hitStopTimer = setTimeout(() => {
      if (myId === this._hitStopId) {
        this.timeScale = 1.0;
      }
    }, Math.round(durationSec * 1000));
  }

  initUI() {
    const switchMode = (mode) => {
      sound.playUIClick();
      document.querySelectorAll('.mode-btn, .mobile-mode-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.mode === mode);
      });
      this.match.reset(mode);
      this.syncBowlerUI();
      this.wagonWheel.reset();
      this.updateRadarCard(null);
      savePrefs({ mode });
    };

    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchMode(btn.dataset.mode));
    });
    document.querySelectorAll('.mobile-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        switchMode(btn.dataset.mode);
        const mobileMenuModal = document.getElementById('mobile-menu-modal');
        if (mobileMenuModal) this.closeModal(mobileMenuModal);
      });
    });

    // Difficulty Mode Buttons & Timing Meter Sync
    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.playUIClick();
        const diff = btn.dataset.diff;
        this.setDifficultyUI(diff);
        savePrefs({ difficulty: diff });
      });
    });

    // Next Ball Button
    const nextBtn = document.getElementById('next-ball-btn');
    nextBtn.addEventListener('click', () => this.deliverNextBall());

    // Camera Toggle Button
    const camBtn = document.getElementById('cam-toggle-btn');
    const camModes = ['BATSMAN_POV', 'STUMPS_CAM', 'BROADCAST_TV', 'CHASE_CAM'];
    camBtn.addEventListener('click', () => {
      sound.playUIClick();
      const idx = camModes.indexOf(this.cameraDirector.mode);
      const nextMode = camModes[(idx + 1) % camModes.length];
      this.setCameraModeUI(nextMode);
      savePrefs({ cameraMode: nextMode });
    });

    // Bowler Select Button (for practice & variety)
    const bowlerBtn = document.getElementById('bowler-select-btn');
    bowlerBtn.addEventListener('click', () => {
      sound.playUIClick();
      this.currentBowlerIndex = (this.currentBowlerIndex + 1) % BOWLER_TYPES.length;
      this.syncBowlerUI();
      savePrefs({ bowlerIndex: this.currentBowlerIndex });
    });

    // Quick Shot Buttons
    document.querySelectorAll('.shot-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const shot = btn.dataset.shot;
        this.handleShotAttempt(shot, shot === 'defend' ? 0.5 : 1.0);
      });
    });

    // Modals (backdrop click & close buttons)
    document.querySelectorAll('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay && overlay.id !== 'result-modal') {
          this.closeModal(overlay);
        }
      });
    });

    const wagonModal = document.getElementById('wagon-modal');
    document.getElementById('wagon-btn').addEventListener('click', () => {
      sound.playUIClick();
      this.wagonWheel.render();
      this.openModal(wagonModal);
    });

    const customModal = document.getElementById('custom-modal');
    document.getElementById('custom-btn').addEventListener('click', () => {
      sound.playUIClick();
      this.openModal(customModal);
    });

    document.querySelectorAll('.close-modal-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.playUIClick();
        const modal = document.getElementById(btn.dataset.close);
        this.closeModal(modal);
      });
    });

    // Bat Skin selection
    document.querySelectorAll('.skin-btn[data-skin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.playUIClick();
        const skin = btn.dataset.skin;
        document.querySelectorAll('.skin-btn[data-skin]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.characters.setBatSkin(skin);
        savePrefs({ batSkin: skin });
      });
    });

    // Player profile dropdown
    const profileSelect = document.getElementById('player-profile-select');
    profileSelect.addEventListener('change', (e) => {
      const name = e.target.value;
      this.match.batsman.name = name;
      document.getElementById('batsman-name').textContent = `${name}*`;
      savePrefs({ batsmanName: name });
    });

    // Stance Righty / Lefty (properly mirrors baseBatsmanX & orientation)
    const rightyBtn = document.getElementById('righty-btn');
    const leftyBtn = document.getElementById('lefty-btn');
    rightyBtn.addEventListener('click', () => {
      sound.playUIClick();
      rightyBtn.classList.add('active');
      leftyBtn.classList.remove('active');
      this.characters.setHandedness('right');
      savePrefs({ handedness: 'right' });
    });
    leftyBtn.addEventListener('click', () => {
      sound.playUIClick();
      leftyBtn.classList.add('active');
      rightyBtn.classList.remove('active');
      this.characters.setHandedness('left');
      savePrefs({ handedness: 'left' });
    });

    // Volume slider & Reduce Shake accessibility toggle
    const volSlider = document.getElementById('volume-slider');
    if (volSlider) {
      volSlider.addEventListener('input', (e) => {
        const vol = Number(e.target.value) / 100;
        sound.setVolume(vol);
        savePrefs({ volume: vol });
      });
    }

    const reduceBtn = document.getElementById('reduce-motion-btn');
    if (reduceBtn) {
      reduceBtn.addEventListener('click', () => {
        sound.playUIClick();
        const nextReduce = !this.prefs.reduceMotion;
        this.prefs.reduceMotion = nextReduce;
        this.cameraDirector.setReduceMotion(nextReduce);
        reduceBtn.textContent = nextReduce ? 'Reduce Shake: ON' : 'Reduce Shake: OFF';
        reduceBtn.classList.toggle('active', nextReduce);
        reduceBtn.setAttribute('aria-pressed', String(nextReduce));
        savePrefs({ reduceMotion: nextReduce });
      });
    }

    // Webcam Toggle
    const webcamBtn = document.getElementById('webcam-btn');
    const webcamPip = document.getElementById('webcam-pip');
    let webcamActive = false;
    webcamBtn.addEventListener('click', async () => {
      sound.ensureContext();
      if (!webcamActive) {
        const ok = await this.webcam.start();
        if (ok) {
          webcamActive = true;
          webcamPip.style.display = 'flex';
          webcamBtn.classList.add('active-glow');
        } else {
          alert('Could not access camera. You can still play with Touch/Swipe and Keyboard!');
        }
      } else {
        this.webcam.stop();
        webcamActive = false;
        webcamPip.style.display = 'none';
        webcamBtn.classList.remove('active-glow');
      }
    });

    // Audio Mute Toggle
    const audioBtn = document.getElementById('audio-btn');
    const toggleAudio = () => {
      sound.ensureContext();
      this.prefs.muted = !this.prefs.muted;
      sound.setMuted(this.prefs.muted);
      this.syncAudioUI();
      savePrefs({ muted: this.prefs.muted });
    };
    audioBtn.addEventListener('click', toggleAudio);

    // Mobile Menu Modal & Item Bindings
    const mobileMenuModal = document.getElementById('mobile-menu-modal');
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    if (mobileMenuBtn && mobileMenuModal) {
      mobileMenuBtn.addEventListener('click', () => {
        sound.playUIClick();
        this.openModal(mobileMenuModal);
      });
    }

    const mobBowlerBtn = document.getElementById('mobile-bowler-btn');
    if (mobBowlerBtn) {
      mobBowlerBtn.addEventListener('click', () => {
        bowlerBtn.click();
      });
    }

    const mobWagonBtn = document.getElementById('mobile-wagon-btn');
    if (mobWagonBtn) {
      mobWagonBtn.addEventListener('click', () => {
        this.closeModal(mobileMenuModal);
        document.getElementById('wagon-btn').click();
      });
    }

    const mobCustomBtn = document.getElementById('mobile-custom-btn');
    if (mobCustomBtn) {
      mobCustomBtn.addEventListener('click', () => {
        this.closeModal(mobileMenuModal);
        document.getElementById('custom-btn').click();
      });
    }

    const mobCamBtn = document.getElementById('mobile-cam-btn');
    if (mobCamBtn) {
      mobCamBtn.addEventListener('click', () => {
        camBtn.click();
      });
    }

    const mobWebcamBtn = document.getElementById('mobile-webcam-btn');
    if (mobWebcamBtn) {
      mobWebcamBtn.addEventListener('click', () => {
        this.closeModal(mobileMenuModal);
        webcamBtn.click();
      });
    }

    const mobAudioBtn = document.getElementById('mobile-audio-btn');
    if (mobAudioBtn) {
      mobAudioBtn.addEventListener('click', toggleAudio);
    }

    // FULLSCREEN + LANDSCAPE ORIENTATION LOCK (YouTube Style)
    const toggleFullscreenLandscape = async () => {
      sound.ensureContext();
      const isFs = !!(
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement
      );

      if (!isFs) {
        try {
          const el = document.documentElement;
          if (el.requestFullscreen) await el.requestFullscreen();
          else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
          else if (el.mozRequestFullScreen) await el.mozRequestFullScreen();
          else if (el.msRequestFullscreen) await el.msRequestFullscreen();
        } catch (err) {
          console.warn('Fullscreen request failed:', err);
        }

        if (screen.orientation && screen.orientation.lock) {
          try {
            await screen.orientation.lock('landscape');
          } catch (err) {
            console.warn('Orientation lock failed:', err);
          }
        }
      } else {
        try {
          if (document.exitFullscreen) await document.exitFullscreen();
          else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
          else if (document.mozCancelFullScreen) await document.mozCancelFullScreen();
          else if (document.msExitFullscreen) await document.msExitFullscreen();
        } catch (err) {
          console.warn('Exit fullscreen failed:', err);
        }

        if (screen.orientation && screen.orientation.unlock) {
          try {
            screen.orientation.unlock();
          } catch (err) {
            console.warn('Orientation unlock failed:', err);
          }
        }
      }
    };

    const fsBtn = document.getElementById('fullscreen-btn');
    if (fsBtn) {
      fsBtn.addEventListener('click', toggleFullscreenLandscape);
    }

    const mobFsBtn = document.getElementById('mobile-fullscreen-btn');
    if (mobFsBtn) {
      mobFsBtn.addEventListener('click', () => {
        this.closeModal(mobileMenuModal);
        toggleFullscreenLandscape();
      });
    }

    const syncFullscreenUI = () => {
      const isFs = !!(
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement
      );
      const fsIcon = document.getElementById('fullscreen-icon');
      const fsLabel = document.getElementById('fullscreen-label');
      const mobFsSub = document.getElementById('mobile-fullscreen-sub');

      if (fsBtn) {
        fsBtn.classList.toggle('active-glow', isFs);
        if (fsIcon) fsIcon.textContent = isFs ? '🗗' : '⛶';
        if (fsLabel) fsLabel.textContent = isFs ? 'EXIT' : 'FULLSCREEN';
        if (mobFsSub) mobFsSub.textContent = isFs ? 'Exit Fullscreen' : 'Rotate to Landscape';
      }
    };

    document.addEventListener('fullscreenchange', syncFullscreenUI);
    document.addEventListener('webkitfullscreenchange', syncFullscreenUI);
    document.addEventListener('mozfullscreenchange', syncFullscreenUI);
    document.addEventListener('MSFullscreenChange', syncFullscreenUI);

    // Dismiss swipe hint on first interaction
    const swipeHint = document.getElementById('swipe-hint-pill');
    const dismissSwipeHint = () => {
      if (swipeHint) {
        swipeHint.style.opacity = '0';
        setTimeout(() => { if (swipeHint) swipeHint.style.display = 'none'; }, 400);
      }
      window.removeEventListener('pointerdown', dismissSwipeHint);
    };
    window.addEventListener('pointerdown', dismissSwipeHint, { once: true });

    // Play again button
    document.getElementById('play-again-btn').addEventListener('click', () => {
      sound.playUIClick();
      this.closeModal(document.getElementById('result-modal'));
      this.match.reset(this.match.mode);
      this.syncBowlerUI();
      this.wagonWheel.reset();
      this.stadium.resetStumps();
      this.characters.resetBatsmanPosition();
      this.characters.resetFielders();
      this.updateStanceUI();
    });

    // High-Visibility Batsman Left / Right Movement Buttons
    const guardLeft = document.getElementById('guard-left-btn');
    const guardRight = document.getElementById('guard-right-btn');
    if (guardLeft) {
      guardLeft.addEventListener('click', (e) => {
        e.stopPropagation();
        this.characters.moveBatsman('left');
        this.updateStanceUI();
        sound.playHit ? sound.playHit('defend') : sound.playBatHit('defend', 0.45);
      });
    }
    if (guardRight) {
      guardRight.addEventListener('click', (e) => {
        e.stopPropagation();
        this.characters.moveBatsman('right');
        this.updateStanceUI();
        sound.playHit ? sound.playHit('defend') : sound.playBatHit('defend', 0.45);
      });
    }
  }

  applySavedPrefs() {
    const p = this.prefs;

    document.querySelectorAll('.mode-btn, .mobile-mode-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === p.mode);
    });
    this.setDifficultyUI(p.difficulty);
    this.syncBowlerUI();
    this.setCameraModeUI(p.cameraMode);

    this.match.batsman.name = p.batsmanName;
    document.getElementById('batsman-name').textContent = `${p.batsmanName}*`;
    const profileSelect = document.getElementById('player-profile-select');
    if (profileSelect) profileSelect.value = p.batsmanName;

    document.querySelectorAll('.skin-btn[data-skin]').forEach((b) => {
      b.classList.toggle('active', b.dataset.skin === p.batSkin);
    });
    this.characters.setBatSkin(p.batSkin);

    const rightyBtn = document.getElementById('righty-btn');
    const leftyBtn = document.getElementById('lefty-btn');
    if (p.handedness === 'left') {
      leftyBtn.classList.add('active');
      rightyBtn.classList.remove('active');
    } else {
      rightyBtn.classList.add('active');
      leftyBtn.classList.remove('active');
    }
    this.characters.setHandedness(p.handedness);

    sound.setVolume(p.volume);
    sound.setMuted(p.muted);
    this.syncAudioUI();

    const volSlider = document.getElementById('volume-slider');
    if (volSlider) volSlider.value = String(Math.round(p.volume * 100));

    this.cameraDirector.setReduceMotion(p.reduceMotion);
    const reduceBtn = document.getElementById('reduce-motion-btn');
    if (reduceBtn) {
      reduceBtn.textContent = p.reduceMotion ? 'Reduce Shake: ON' : 'Reduce Shake: OFF';
      reduceBtn.classList.toggle('active', p.reduceMotion);
      reduceBtn.setAttribute('aria-pressed', String(p.reduceMotion));
    }
  }

  setDifficultyUI(diff) {
    document.querySelectorAll('.diff-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.diff === diff);
    });
    this.physics.setDifficulty(diff);
    this.updateTimingMeterUI(diff);
  }

  setCameraModeUI(mode) {
    this.cameraDirector.setMode(mode);
    const camLabel = document.getElementById('cam-label');
    const labels = {
      BATSMAN_POV: 'POV',
      STUMPS_CAM: 'STUMPS',
      BROADCAST_TV: 'TV',
      CHASE_CAM: 'CHASE'
    };
    if (camLabel) camLabel.textContent = labels[mode] || 'POV';
    const sub = document.getElementById('mobile-cam-sub');
    if (sub) sub.textContent = mode.replace('_', ' ');
  }

  syncBowlerUI() {
    const b = BOWLER_TYPES[this.currentBowlerIndex] || BOWLER_TYPES[0];
    const bowlerLabel = document.getElementById('bowler-select-label');
    if (bowlerLabel) bowlerLabel.textContent = b.name;
    document.getElementById('bowler-name').textContent = b.name;
    document.getElementById('bowler-type').textContent = b.type;
    this.match.bowler.name = b.name;
    this.match.bowler.type = b.type;
    const sub = document.getElementById('mobile-bowler-sub');
    if (sub) sub.textContent = `${b.name} (${b.type})`;
  }

  syncAudioUI() {
    const muted = this.prefs.muted;
    const audioIcon = document.getElementById('audio-icon');
    if (audioIcon) audioIcon.textContent = muted ? '🔇' : '🔊';
    const mobAudioIcon = document.getElementById('mobile-audio-icon');
    const mobAudioSub = document.getElementById('mobile-audio-sub');
    if (mobAudioIcon) mobAudioIcon.textContent = muted ? '🔇' : '🔊';
    if (mobAudioSub) mobAudioSub.textContent = muted ? 'Muted' : 'Sound On';
  }

  updateStanceUI() {
    const offset = this.characters ? this.characters.batsmanOffset : 0;
    const pillOff = document.getElementById('stance-pill-off');
    const pillMid = document.getElementById('stance-pill-mid');
    const pillLeg = document.getElementById('stance-pill-leg');

    if (!pillOff || !pillMid || !pillLeg) return;

    pillOff.classList.remove('active');
    pillMid.classList.remove('active');
    pillLeg.classList.remove('active');

    if (offset <= -0.06) {
      pillOff.classList.add('active');
    } else if (offset >= 0.06) {
      pillLeg.classList.add('active');
    } else {
      pillMid.classList.add('active');
    }
  }

  updateTimingMeterUI(diffId) {
    const diff = DIFFICULTY_SETTINGS[diffId] || DIFFICULTY_SETTINGS.easy;
    const perfectZone = document.getElementById('meter-zone-perfect');
    const centerLabel = document.getElementById('meter-center-label');
    const needle = document.getElementById('meter-needle');

    if (perfectZone) {
      perfectZone.style.width = `${diff.perfectMeterPercent}%`;
    }

    if (centerLabel) {
      if (diffId === 'easy') {
        centerLabel.textContent = `PERFECT ZONE: ${diff.perfectMeterPercent}% (EASY - HIT SIXES EASILY!)`;
        centerLabel.style.color = 'var(--lime)';
      } else if (diffId === 'medium') {
        centerLabel.textContent = `PERFECT ZONE: ${diff.perfectMeterPercent}% (MEDIUM - BALANCED)`;
        centerLabel.style.color = 'var(--gold)';
      } else if (diffId === 'hard') {
        centerLabel.textContent = `PERFECT ZONE: ${diff.perfectMeterPercent}% (HARD - TIGHT TIMING)`;
        centerLabel.style.color = '#f97316';
      } else if (diffId === 'expert') {
        centerLabel.textContent = `PERFECT ZONE: ${diff.perfectMeterPercent}% (EXPERT - TOO PERFECT FOR SIX!)`;
        centerLabel.style.color = 'var(--red)';
      }
    }

    if (needle) {
      needle.style.left = '50%';
    }
  }

  deliverNextBall() {
    if (this.isBallInPlay) return;
    sound.ensureContext();

    this.isBallInPlay = true;
    this.pendingWagonIndex = -1;
    this.shots.resetForDelivery();
    this.stadium.resetStumps();
    this.characters.resetFielders();
    this.cameraDirector.stopTrackingBall();

    const telemBanner = document.getElementById('telemetry-banner');
    if (telemBanner) {
      telemBanner.classList.remove('visible', 'wicket', 'miss', 'boundary');
    }

    const nextBtn = document.getElementById('next-ball-btn');
    if (nextBtn) {
      nextBtn.style.opacity = '0.4';
      nextBtn.disabled = true;
    }

    const guardBar = document.getElementById('guard-adjust-bar');
    if (guardBar) guardBar.classList.remove('dimmed');

    const bowler = BOWLER_TYPES[this.currentBowlerIndex];
    const delivery = this.physics.createDelivery(bowler);

    this.updateRadarCard(delivery);

    this.characters.startBowlerRunup(
      (releaseWorldPos) => {
        this.physics.bowl(delivery, releaseWorldPos);
        if (guardBar) guardBar.classList.add('dimmed');
      },
      bowler,
      this.physics.difficulty.id
    );
  }

  _updateNeedle(meterHitPercent, isPerfect) {
    const needle = document.getElementById('meter-needle');
    if (needle && typeof meterHitPercent === 'number') {
      const needlePercent = Math.max(5, Math.min(95, 50 + (meterHitPercent / 2)));
      needle.style.left = `${needlePercent}%`;
      needle.style.boxShadow = isPerfect
        ? '0 0 16px #c4ff36, 0 0 24px #fff'
        : '0 0 10px #f87171';
    }
  }

  handleShotAttempt(shotType, speed, aimVector) {
    if (!this.isBallInPlay) return;

    const result = this.shots.executeShot(shotType, speed, aimVector);
    if (!result) return;

    if (result.hit) {
      this.cameraDirector.trackBall(this.physics.ball.group, this.physics.ball.vel);
      this.showTelemetryBanner(result);
      this._updateNeedle(result.meterHitPercent, result.timing === 'perfect');

      // Initial hit punch trauma
      this.cameraDirector.addTrauma(result.timing === 'perfect' ? 0.35 : 0.16);

      this.pendingWagonIndex = this.wagonWheel.addShot({
        runs: 0,
        projectedDistance: result.projectedDistance,
        angleDeg: result.angleDeg
      });
    } else if (result.reason === 'miss_early' || result.reason === 'miss_late' || result.reason === 'left_ball') {
      this._updateNeedle(result.meterHitPercent, false);
      this.showOutcomeBanner(
        result.shotName || 'SWING & MISS',
        result.feedback,
        result.reason === 'left_ball' ? 'good' : 'miss',
        'miss'
      );
    }
  }

  updateRadarCard(delivery) {
    const radarSpeed = document.getElementById('radar-speed-num');
    const radarDetails = document.getElementById('radar-details-text');
    if (!delivery) {
      radarSpeed.innerHTML = `--.- <span>KM/H</span>`;
      radarDetails.textContent = `READY FOR DELIVERY`;
      return;
    }

    radarSpeed.innerHTML = `${delivery.speedKmh} <span>KM/H</span>`;
    radarDetails.textContent = `${delivery.lengthType.toUpperCase()} · ${delivery.bowler.type}`;
  }

  showOutcomeBanner(headline, tagText, tagClass = 'perfect', bannerVariant = 'boundary') {
    const banner = document.getElementById('telemetry-banner');
    const nameEl = document.getElementById('telem-shot-name');
    const tagEl = document.getElementById('telem-timing-tag');
    const powerEl = document.getElementById('telem-power-tag');
    const speedEl = document.getElementById('telem-speed');
    const distEl = document.getElementById('telem-dist');

    if (!banner) return;
    if (this._bannerHideTimer) clearTimeout(this._bannerHideTimer);

    nameEl.textContent = headline;
    tagEl.textContent = tagText;
    tagEl.className = `telemetry-tag ${tagClass}`;
    if (powerEl) powerEl.style.display = 'none';
    if (speedEl?.parentElement) speedEl.parentElement.style.display = 'none';
    if (distEl?.parentElement) distEl.parentElement.style.display = 'none';

    banner.classList.remove('wicket', 'miss', 'boundary');
    banner.classList.add('visible', bannerVariant);

    this._bannerHideTimer = setTimeout(() => {
      banner.classList.remove('visible');
    }, 2400);
  }

  showTelemetryBanner(result) {
    const banner = document.getElementById('telemetry-banner');
    const nameEl = document.getElementById('telem-shot-name');
    const tagEl = document.getElementById('telem-timing-tag');
    const powerEl = document.getElementById('telem-power-tag');
    const speedEl = document.getElementById('telem-speed');
    const distEl = document.getElementById('telem-dist');

    if (!banner) return;
    if (this._bannerHideTimer) clearTimeout(this._bannerHideTimer);

    nameEl.textContent = result.shotLabel;
    tagEl.textContent = result.timingLabel;
    tagEl.className = `telemetry-tag ${result.timing}`;
    if (powerEl) {
      powerEl.style.display = '';
      powerEl.textContent = `⚡ ${result.powerPercent || 90}% POWER`;
    }
    if (speedEl?.parentElement) speedEl.parentElement.style.display = '';
    if (distEl?.parentElement) distEl.parentElement.style.display = '';
    speedEl.textContent = `${result.exitSpeedKmh} km/h`;
    distEl.textContent = `${result.projectedDistance}m`;

    banner.classList.remove('wicket', 'miss', 'boundary');
    banner.classList.add('visible');

    this._bannerHideTimer = setTimeout(() => {
      banner.classList.remove('visible');
    }, 2800);
  }

  updateScoreUI(state) {
    document.getElementById('score-display').innerHTML = `${state.teamScore}/${state.wickets} <span>(${state.overs})</span>`;

    if (state.mode === 'super_over' || state.mode === 't20_chase') {
      document.getElementById('match-equation').textContent = `Target: ${state.target} | Need ${state.runsNeeded} off ${state.ballsLeft} balls (RRR: ${state.requiredRunRate})`;
    } else {
      document.getElementById('match-equation').textContent = `Practice Mode | Endless Training`;
    }

    document.getElementById('batsman-runs').textContent = state.batsman.runs;
    document.getElementById('batsman-balls').textContent = state.batsman.balls;
    document.getElementById('batsman-4s').textContent = state.batsman.fours;
    document.getElementById('batsman-6s').textContent = state.batsman.sixes;
    document.getElementById('batsman-sr').textContent = state.batsman.strikeRate;

    document.getElementById('bowler-overs').textContent = state.overs;
    document.getElementById('bowler-runs').textContent = state.bowler.runsConceded;
    document.getElementById('bowler-wickets').textContent = state.bowler.wickets;

    const timeline = document.getElementById('over-timeline');
    timeline.innerHTML = '';
    const last6 = state.ballHistory.slice(-6);
    while (last6.length < 6) last6.push('');

    last6.forEach((b) => {
      const bubble = document.createElement('div');
      bubble.className = 'ball-bubble';
      bubble.textContent = b;
      if (b === '4') bubble.classList.add('four');
      else if (b === '6') bubble.classList.add('six');
      else if (b === 'W') bubble.classList.add('wicket');
      timeline.appendChild(bubble);
    });
  }

  showMatchEndModal(summary) {
    const modal = document.getElementById('result-modal');
    const title = document.getElementById('result-title');
    const sub = document.getElementById('result-subtitle');
    const stat = document.getElementById('result-batter-stat');
    const sr = document.getElementById('result-sr-stat');

    if (summary.isWon) {
      title.textContent = 'VICTORY!';
      title.style.color = 'var(--lime)';
      sub.textContent = `Chased down ${summary.target} with ${summary.maxBalls - summary.balls} balls to spare!`;
      sound.playCrowdRoar('six');
    } else {
      title.textContent = 'DEFEATED';
      title.style.color = 'var(--red)';
      sub.textContent = `Fell short by ${summary.target - summary.score} runs.`;
    }

    stat.textContent = `${summary.batsman.name} - ${summary.batsman.runs} (${summary.batsman.balls}b, ${summary.batsman.fours}x4, ${summary.batsman.sixes}x6)`;
    sr.textContent = `Strike Rate: ${summary.batsman.balls > 0 ? ((summary.batsman.runs / summary.batsman.balls) * 100).toFixed(1) : '0.0'}`;

    this.openModal(modal);
  }

  onBallPhysicsEvent(e) {
    if (e.type === 'wicket_bowled') {
      this.cameraDirector.addTrauma(0.95);
      this.triggerHitStop(0.06, 0.08);
      this.showOutcomeBanner('CLEAN BOWLED!', `${e.speed} KM/H TIMBER!`, 'late', 'wicket');
      this.wagonWheel.addShot({ runs: 0, isWicket: true, projectedDistance: 6, angleDeg: 180 });
      this.match.recordBall({ isWicket: true, runs: 0 });
      this.finishBallDelivery();
    } else if (e.type === 'wicket_caught') {
      this.cameraDirector.addTrauma(0.75);
      this.triggerHitStop(0.05, 0.1);
      if (this.pendingWagonIndex >= 0) {
        this.wagonWheel.updateShot(this.pendingWagonIndex, { runs: 0, isWicket: true, projectedDistance: e.distance });
      }
      this.showOutcomeBanner(`CAUGHT BY ${e.fielder.toUpperCase()}!`, 'OUT IN THE DEEP', 'late', 'wicket');
      this.match.recordBall({ isWicket: true, runs: 0 });
      this.finishBallDelivery();
    } else if (e.type === 'boundary') {
      if (e.isSix) {
        this.cameraDirector.addTrauma(0.8);
        this.triggerHitStop(0.045, 0.12);
        this.showOutcomeBanner(`MAXIMUM SIX! (${e.distance}m)`, 'INTO THE STANDS!', 'perfect', 'boundary');
      } else {
        this.cameraDirector.addTrauma(0.42);
        this.showOutcomeBanner(`CRACKING FOUR! (${e.distance}m)`, 'ONE BOUNCE & FENCE!', 'perfect', 'boundary');
      }
      if (this.pendingWagonIndex >= 0) {
        this.wagonWheel.updateShot(this.pendingWagonIndex, {
          runs: e.runs,
          isSix: e.isSix,
          projectedDistance: e.distance
        });
      }
      this.match.recordBall({ runs: e.runs, isSix: e.isSix, distance: e.distance });
      this.finishBallDelivery();
    } else if (e.type === 'fielded') {
      if (this.pendingWagonIndex >= 0) {
        this.wagonWheel.updateShot(this.pendingWagonIndex, {
          runs: e.runs,
          projectedDistance: e.distance
        });
      }
      const label = e.fielder ? `Stopped by ${e.fielder}` : `${e.runs} RUN${e.runs === 1 ? '' : 'S'}`;
      this.showOutcomeBanner(`${e.runs} RUN${e.runs === 1 ? '' : 'S'} SCORED`, label, 'good', 'boundary');
      this.match.recordBall({ runs: e.runs, distance: e.distance });
      this.finishBallDelivery();
    } else if (e.type === 'dot_ball') {
      this.showOutcomeBanner('DOT BALL', `${e.speed} KM/H · NO RUN`, 'good', 'miss');
      this.match.recordBall({ runs: 0, isDot: true });
      this.finishBallDelivery();
    } else if (e.type === 'wide') {
      this.showOutcomeBanner('WIDE BALL', '+1 EXTRA RUN', 'early', 'miss');
      this.match.recordBall({ runs: 1, isWide: true });
      this.finishBallDelivery();
    }
  }

  finishBallDelivery() {
    this.isBallInPlay = false;
    const nextBtn = document.getElementById('next-ball-btn');
    if (nextBtn) {
      nextBtn.style.opacity = '1.0';
      nextBtn.disabled = false;
    }
    const guardBar = document.getElementById('guard-adjust-bar');
    if (guardBar) {
      guardBar.classList.remove('dimmed');
    }
  }

  startLoop() {
    this.renderer.setAnimationLoop(() => {
      this.timer.update();
      const realDt = Math.min(Math.max(this.timer.getDelta(), 0), 0.1);
      const dt = realDt * this.timeScale;

      this.stadium.update(dt);
      this.characters.update(dt);
      this.physics.update(dt, (e) => this.onBallPhysicsEvent(e));
      this.cameraDirector.update(dt, realDt);

      this.renderer.render(this.scene, this.camera);
    });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new CricketGame();
});
