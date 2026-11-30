import * as THREE from 'three';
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

class CricketGame {
  constructor() {
    this.container = document.getElementById('canvas-container');
    this.currentBowlerIndex = 0;
    this.isBallInPlay = false;

    this.initThree();
    this.initModules();
    this.initUI();
    this.updateStanceUI();
    this.animate();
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.container.appendChild(this.renderer.domElement);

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
      mode: 'super_over',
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

    this.clock = new THREE.Clock();
  }

  initUI() {
    // Mode Buttons
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const mode = btn.dataset.mode;
        this.match.reset(mode);
        this.wagonWheel.reset();
        this.updateRadarCard(null);
      });
    });

    // Difficulty Mode Buttons & Timing Meter Sync
    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const diff = btn.dataset.diff;
        this.physics.setDifficulty(diff);
        this.updateTimingMeterUI(diff);
      });
    });

    // Initialize Timing Meter for default Easy mode
    this.updateTimingMeterUI('easy');

    // Next Ball Button
    const nextBtn = document.getElementById('next-ball-btn');
    nextBtn.addEventListener('click', () => this.deliverNextBall());

    // Camera Toggle Button
    const camBtn = document.getElementById('cam-toggle-btn');
    const camLabel = document.getElementById('cam-label');
    const camModes = ['BATSMAN_POV', 'STUMPS_CAM', 'BROADCAST_TV', 'CHASE_CAM'];
    let camIdx = 0;
    camBtn.addEventListener('click', () => {
      camIdx = (camIdx + 1) % camModes.length;
      const mode = camModes[camIdx];
      this.cameraDirector.setMode(mode);
      camLabel.textContent = (mode === 'BATSMAN_POV') ? 'POV' : (mode === 'STUMPS_CAM' ? 'STUMPS' : (mode === 'BROADCAST_TV' ? 'TV' : 'CHASE'));
    });

    // Bowler Select Button (for practice)
    const bowlerBtn = document.getElementById('bowler-select-btn');
    const bowlerLabel = document.getElementById('bowler-select-label');
    bowlerBtn.addEventListener('click', () => {
      this.currentBowlerIndex = (this.currentBowlerIndex + 1) % BOWLER_TYPES.length;
      const b = BOWLER_TYPES[this.currentBowlerIndex];
      bowlerLabel.textContent = b.name;
      document.getElementById('bowler-name').textContent = b.name;
      document.getElementById('bowler-type').textContent = b.type;
    });

    // Quick Shot Buttons
    document.querySelectorAll('.shot-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const shot = btn.dataset.shot;
        this.handleShotAttempt(shot, 1.0);
      });
    });

    // Modals
    const wagonModal = document.getElementById('wagon-modal');
    document.getElementById('wagon-btn').addEventListener('click', () => {
      this.wagonWheel.render();
      wagonModal.classList.add('active');
    });

    const customModal = document.getElementById('custom-modal');
    document.getElementById('custom-btn').addEventListener('click', () => {
      customModal.classList.add('active');
    });

    document.querySelectorAll('.close-modal-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const modalId = btn.dataset.close;
        const modal = document.getElementById(modalId);
        if (modal) modal.classList.remove('active');
      });
    });

    // Bat Skin selection
    document.querySelectorAll('.skin-btn[data-skin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.skin-btn[data-skin]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.characters.setBatSkin(btn.dataset.skin);
      });
    });

    // Player profile dropdown
    document.getElementById('player-profile-select').addEventListener('change', (e) => {
      const name = e.target.value;
      this.match.batsman.name = name;
      document.getElementById('batsman-name').textContent = `${name}*`;
    });

    // Stance Righty / Lefty
    const rightyBtn = document.getElementById('righty-btn');
    const leftyBtn = document.getElementById('lefty-btn');
    rightyBtn.addEventListener('click', () => {
      rightyBtn.classList.add('active');
      leftyBtn.classList.remove('active');
      this.characters.batsman.group.scale.x = 1;
    });
    leftyBtn.addEventListener('click', () => {
      leftyBtn.classList.add('active');
      rightyBtn.classList.remove('active');
      this.characters.batsman.group.scale.x = -1;
    });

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
    const audioIcon = document.getElementById('audio-icon');
    let muted = false;
    const toggleAudio = () => {
      sound.ensureContext();
      muted = !muted;
      sound.setMuted(muted);
      audioIcon.textContent = muted ? '🔇' : '🔊';
      const mobAudioIcon = document.getElementById('mobile-audio-icon');
      const mobAudioSub = document.getElementById('mobile-audio-sub');
      if (mobAudioIcon) mobAudioIcon.textContent = muted ? '🔇' : '🔊';
      if (mobAudioSub) mobAudioSub.textContent = muted ? 'Muted' : 'Sound On';
    };
    audioBtn.addEventListener('click', toggleAudio);

    // Mobile Menu Modal & Item Bindings
    const mobileMenuModal = document.getElementById('mobile-menu-modal');
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    if (mobileMenuBtn && mobileMenuModal) {
      mobileMenuBtn.addEventListener('click', () => {
        mobileMenuModal.classList.add('active');
      });
    }

    const mobBowlerBtn = document.getElementById('mobile-bowler-btn');
    if (mobBowlerBtn) {
      mobBowlerBtn.addEventListener('click', () => {
        bowlerBtn.click();
        const b = BOWLER_TYPES[this.currentBowlerIndex];
        const sub = document.getElementById('mobile-bowler-sub');
        if (sub) sub.textContent = `${b.name} (${b.type})`;
      });
    }

    const mobWagonBtn = document.getElementById('mobile-wagon-btn');
    if (mobWagonBtn) {
      mobWagonBtn.addEventListener('click', () => {
        if (mobileMenuModal) mobileMenuModal.classList.remove('active');
        document.getElementById('wagon-btn').click();
      });
    }

    const mobCustomBtn = document.getElementById('mobile-custom-btn');
    if (mobCustomBtn) {
      mobCustomBtn.addEventListener('click', () => {
        if (mobileMenuModal) mobileMenuModal.classList.remove('active');
        document.getElementById('custom-btn').click();
      });
    }

    const mobCamBtn = document.getElementById('mobile-cam-btn');
    if (mobCamBtn) {
      mobCamBtn.addEventListener('click', () => {
        camBtn.click();
        const sub = document.getElementById('mobile-cam-sub');
        if (sub) sub.textContent = this.cameraDirector.mode.replace('_', ' ');
      });
    }

    const mobWebcamBtn = document.getElementById('mobile-webcam-btn');
    if (mobWebcamBtn) {
      mobWebcamBtn.addEventListener('click', () => {
        if (mobileMenuModal) mobileMenuModal.classList.remove('active');
        webcamBtn.click();
      });
    }

    const mobAudioBtn = document.getElementById('mobile-audio-btn');
    if (mobAudioBtn) {
      mobAudioBtn.addEventListener('click', toggleAudio);
    }

    // -------------------------------------------------------------
    // FULLSCREEN + LANDSCAPE ORIENTATION LOCK (YouTube Style)
    // -------------------------------------------------------------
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
          if (el.requestFullscreen) {
            await el.requestFullscreen();
          } else if (el.webkitRequestFullscreen) {
            await el.webkitRequestFullscreen();
          } else if (el.mozRequestFullScreen) {
            await el.mozRequestFullScreen();
          } else if (el.msRequestFullscreen) {
            await el.msRequestFullscreen();
          }
        } catch (err) {
          console.warn('Fullscreen request failed:', err);
        }

        // Lock screen to landscape orientation (YouTube style)
        if (screen.orientation && screen.orientation.lock) {
          try {
            await screen.orientation.lock('landscape');
          } catch (err) {
            console.warn('Orientation lock failed:', err);
          }
        }
      } else {
        try {
          if (document.exitFullscreen) {
            await document.exitFullscreen();
          } else if (document.webkitExitFullscreen) {
            await document.webkitExitFullscreen();
          } else if (document.mozCancelFullScreen) {
            await document.mozCancelFullScreen();
          } else if (document.msExitFullscreen) {
            await document.msExitFullscreen();
          }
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
        if (mobileMenuModal) mobileMenuModal.classList.remove('active');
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
        if (isFs) {
          fsBtn.classList.add('active-glow');
          if (fsIcon) fsIcon.textContent = '🗗';
          if (fsLabel) fsLabel.textContent = 'EXIT';
          if (mobFsSub) mobFsSub.textContent = 'Exit Fullscreen';
        } else {
          fsBtn.classList.remove('active-glow');
          if (fsIcon) fsIcon.textContent = '⛶';
          if (fsLabel) fsLabel.textContent = 'FULLSCREEN';
          if (mobFsSub) mobFsSub.textContent = 'Rotate to Landscape';
        }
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
      document.getElementById('result-modal').classList.remove('active');
      this.match.reset(this.match.mode);
      this.wagonWheel.reset();
      this.stadium.resetStumps();
      this.characters.resetBatsmanPosition();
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
        sound.playHit('defend');
      });
    }
    if (guardRight) {
      guardRight.addEventListener('click', (e) => {
        e.stopPropagation();
        this.characters.moveBatsman('right');
        this.updateStanceUI();
        sound.playHit('defend');
      });
    }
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
      pillOff.classList.add('active'); // Off-side (Left)
    } else if (offset >= 0.06) {
      pillLeg.classList.add('active'); // Leg-side (Right)
    } else {
      pillMid.classList.add('active'); // Middle (Center)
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
    this.stadium.resetStumps();
    this.cameraDirector.stopTrackingBall();

    const telemBanner = document.getElementById('telemetry-banner');
    if (telemBanner) telemBanner.classList.remove('visible');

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

    // Run-up duration adapts by difficulty: non-expert modes give ~2.6s for fast bowlers to adjust guard!
    this.characters.startBowlerRunup(
      (releaseWorldPos) => {
        this.physics.bowl(delivery, releaseWorldPos);
        if (guardBar) guardBar.classList.add('dimmed');
      },
      bowler,
      this.physics.difficulty.id
    );
  }

  handleShotAttempt(shotType, speed, aimVector) {
    if (!this.isBallInPlay) return;

    const result = this.shots.executeShot(shotType, speed, aimVector);
    if (!result) return;

    if (result.hit) {
      this.cameraDirector.trackBall(this.physics.ball.group);
      this.showTelemetryBanner(result);

      // Animate needle on the timing meter
      const needle = document.getElementById('meter-needle');
      if (needle && typeof result.meterHitPercent === 'number') {
        // Map -100 to +100 to 0% to 100% on meter track
        const needlePercent = Math.max(5, Math.min(95, 50 + (result.meterHitPercent / 2)));
        needle.style.left = `${needlePercent}%`;
        needle.style.boxShadow = (result.timing === 'perfect')
          ? '0 0 16px #c4ff36, 0 0 24px #fff'
          : '0 0 10px #f87171';
      }

      this.wagonWheel.addShot({
        runs: 0,
        projectedDistance: result.projectedDistance,
        angleDeg: result.angleDeg
      });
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

  showTelemetryBanner(result) {
    const banner = document.getElementById('telemetry-banner');
    const nameEl = document.getElementById('telem-shot-name');
    const tagEl = document.getElementById('telem-timing-tag');
    const powerEl = document.getElementById('telem-power-tag');
    const speedEl = document.getElementById('telem-speed');
    const distEl = document.getElementById('telem-dist');

    nameEl.textContent = result.shotLabel;
    tagEl.textContent = result.timingLabel;
    tagEl.className = `telemetry-tag ${result.timing}`;
    if (powerEl) {
      powerEl.textContent = `⚡ ${result.powerPercent || 90}% POWER`;
    }
    speedEl.textContent = `${result.exitSpeedKmh} km/h`;
    distEl.textContent = `${result.projectedDistance}m`;

    banner.classList.add('visible');

    setTimeout(() => {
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

    modal.classList.add('active');
  }

  onBallPhysicsEvent(e) {
    if (e.type === 'wicket_bowled') {
      this.match.recordBall({ isWicket: true, runs: 0 });
      this.finishBallDelivery();
    } else if (e.type === 'boundary') {
      this.match.recordBall({ runs: e.runs, isSix: e.isSix, distance: e.distance });
      this.finishBallDelivery();
    } else if (e.type === 'fielded') {
      this.match.recordBall({ runs: e.runs, distance: e.distance });
      this.finishBallDelivery();
    } else if (e.type === 'dot_ball') {
      this.match.recordBall({ runs: 0, isDot: true });
      this.finishBallDelivery();
    } else if (e.type === 'wide') {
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

  animate() {
    requestAnimationFrame(() => this.animate());

    const dt = Math.min(this.clock.getDelta(), 0.05);

    this.stadium.update(dt);
    this.characters.update(dt);
    this.physics.update(dt, (e) => this.onBallPhysicsEvent(e));
    this.cameraDirector.update(dt);

    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new CricketGame();
});
