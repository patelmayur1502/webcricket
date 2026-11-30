// Revamped Input & Batting Controls Engine
// Immediate-response dynamic swipe with instant velocity-to-power calculation and 360° directional aiming.

export class ControlsManager {
  constructor(canvasContainer, onExecuteShot, onMoveBatsman) {
    this.container = canvasContainer;
    this.onExecuteShot = onExecuteShot;
    this.onMoveBatsman = onMoveBatsman;

    this.pointerStart = null;
    this.pointerStartTime = 0;
    this.isDragging = false;
    this.hasTriggeredInStroke = false;
    this.keys = {};

    this.trailPoints = [];
    this.trailCanvas = document.createElement('canvas');
    this.trailCanvas.className = 'swipe-trail-canvas';
    this.container.appendChild(this.trailCanvas);
    this.trailCtx = this.trailCanvas.getContext('2d');

    // Floating Power Badge
    this.powerBadge = document.createElement('div');
    this.powerBadge.className = 'swipe-power-badge';
    this.powerBadge.style.display = 'none';
    this.container.appendChild(this.powerBadge);

    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());

    this.initListeners();
    this.startTrailLoop();
  }

  resizeCanvas() {
    this.trailCanvas.width = this.container.clientWidth || window.innerWidth;
    this.trailCanvas.height = this.container.clientHeight || window.innerHeight;
  }

  initListeners() {
    // -------------------------------------------------------------
    // PREVENT BROWSER SWIPE / RUBBER-BANDING / NAVIGATION GESTURES
    // Ensures swipe events belong 100% to cricket batting!
    // -------------------------------------------------------------
    const preventBrowserGesture = (e) => {
      if (e.target.closest('button, select, input, a, .modal-content, .mobile-menu-grid, .modal, .guard-adjust-bar')) {
        return;
      }
      if (e.cancelable) {
        e.preventDefault();
      }
    };

    this.container.addEventListener('touchstart', preventBrowserGesture, { passive: false });
    this.container.addEventListener('touchmove', preventBrowserGesture, { passive: false });
    this.container.addEventListener('touchend', preventBrowserGesture, { passive: false });

    this.container.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    window.addEventListener('pointermove', (e) => this.onPointerMove(e));
    window.addEventListener('pointerup', (e) => this.onPointerUp(e));
    window.addEventListener('pointercancel', (e) => this.onPointerUp(e));

    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
  }

  onPointerDown(e) {
    // Ignore clicks on HUD buttons or modals
    if (e.target.closest('button, select, input, .modal, .hud-card, .broadcast-header, .broadcast-ticker, .guard-adjust-bar')) return;

    if (e.cancelable) {
      e.preventDefault();
    }

    this.isDragging = true;
    this.hasTriggeredInStroke = false;
    this.pointerStart = { x: e.clientX, y: e.clientY };
    this.pointerStartTime = performance.now();
    this.trailPoints = [{ x: e.clientX, y: e.clientY, time: performance.now(), speed: 0 }];
  }

  onPointerMove(e) {
    if (!this.isDragging || !this.pointerStart) return;

    if (e.cancelable) {
      e.preventDefault();
    }

    const now = performance.now();
    const dt = Math.max(8, now - this.pointerStartTime);
    const dx = e.clientX - this.pointerStart.x;
    const dy = e.clientY - this.pointerStart.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    // Instantaneous swipe velocity (px/ms)
    const velocity = dist / dt;

    this.trailPoints.push({
      x: e.clientX,
      y: e.clientY,
      time: now,
      speed: velocity
    });
    if (this.trailPoints.length > 30) this.trailPoints.shift();

    // -------------------------------------------------------------
    // IMMEDIATE SWIPE ACTIVATION
    // As soon as swipe exceeds 25px, trigger the shot at THIS EXACT MILLISECOND!
    // No more waiting for pointerup!
    // -------------------------------------------------------------
    if (!this.hasTriggeredInStroke && dist >= 26) {
      this.hasTriggeredInStroke = true;

      const normX = dx / dist; // -1 (off) to +1 (leg)
      const normY = dy / dist; // -1 (aerial/up) to +1 (ground/down)

      // Calculate stroke power (0.35 to 1.0)
      // Fast swipe (velocity >= 1.6 px/ms) gives full 95-100% power
      // Slow swipe gives controlled 45-60% placement
      const velNorm = Math.min(1.0, Math.max(0.0, (velocity - 0.25) / 1.45));
      const distBonus = Math.min(0.2, dist / 250);
      const strokePower = Math.min(1.0, Math.max(0.35, 0.4 + velNorm * 0.55 + distBonus));
      const powerPercent = Math.round(strokePower * 100);

      // Show floating power badge at tip
      this.showPowerBadge(e.clientX, e.clientY, powerPercent);

      if (this.onExecuteShot) {
        this.onExecuteShot('auto', strokePower, { x: normX, y: normY });
      }
    }
  }

  onPointerUp(e) {
    if (!this.isDragging) return;

    // If swipe was so fast it didn't trigger in move (e.g. flick on trackpad)
    if (!this.hasTriggeredInStroke && this.pointerStart) {
      const dt = Math.max(16, performance.now() - this.pointerStartTime);
      const dx = e.clientX - this.pointerStart.x;
      const dy = e.clientY - this.pointerStart.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist >= 14) {
        const normX = dx / dist;
        const normY = dy / dist;
        const velocity = dist / dt;
        const strokePower = Math.min(1.0, Math.max(0.4, (velocity / 1.5)));
        this.showPowerBadge(e.clientX, e.clientY, Math.round(strokePower * 100));

        if (this.onExecuteShot) {
          this.onExecuteShot('auto', strokePower, { x: normX, y: normY });
        }
      } else {
        // Quick tap: crisp straight drive punch
        this.showPowerBadge(e.clientX, e.clientY, 85);
        if (this.onExecuteShot) {
          this.onExecuteShot('straight_drive', 0.85, { x: 0, y: -0.6 });
        }
      }
    }

    this.isDragging = false;
    this.pointerStart = null;
  }

  showPowerBadge(x, y, powerPercent) {
    if (!this.powerBadge) return;
    this.powerBadge.textContent = `⚡ ${powerPercent}% POWER`;
    this.powerBadge.style.left = `${x}px`;
    this.powerBadge.style.top = `${y - 30}px`;
    this.powerBadge.style.display = 'block';
    this.powerBadge.style.opacity = '1';

    setTimeout(() => {
      this.powerBadge.style.opacity = '0';
      setTimeout(() => { this.powerBadge.style.display = 'none'; }, 200);
    }, 700);
  }

  onKeyDown(e) {
    this.keys[e.code] = true;

    // Batsman Left / Right Footwork Movement (A / D or Arrow Keys)
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      if (this.onMoveBatsman && !this.keys['Space']) {
        this.onMoveBatsman('left');
      }
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      if (this.onMoveBatsman && !this.keys['Space']) {
        this.onMoveBatsman('right');
      }
    }

    // Spacebar: Instant swing
    if (e.code === 'Space') {
      e.preventDefault();
      if (this.onExecuteShot) {
        let dirX = 0;
        let dirY = -0.5;

        if (this.keys['ArrowLeft'] || this.keys['KeyA']) dirX = -0.7;
        else if (this.keys['ArrowRight'] || this.keys['KeyD']) dirX = 0.7;
        
        if (this.keys['ArrowUp'] || this.keys['KeyW']) dirY = -0.9; // Loft
        else if (this.keys['ArrowDown'] || this.keys['KeyS']) dirY = 0.8; // Defense

        this.onExecuteShot('auto', 0.95, { x: dirX, y: dirY });
      }
      return;
    }

    // Number keys direct mapping
    if (e.code === 'Digit1') this.onExecuteShot('cover_drive', 1.0);
    else if (e.code === 'Digit2') this.onExecuteShot('straight_drive', 1.0);
    else if (e.code === 'Digit3') this.onExecuteShot('pull_shot', 1.0);
    else if (e.code === 'Digit4') this.onExecuteShot('square_cut', 1.0);
    else if (e.code === 'Digit5') this.onExecuteShot('helicopter', 1.0);
    else if (e.code === 'Digit6') this.onExecuteShot('lofted_cover_drive', 1.0);
    else if (e.code === 'Digit7') this.onExecuteShot('upper_cut', 1.0);
    else if (e.code === 'Digit8') this.onExecuteShot('paddle_scoop', 1.0);
    else if (e.code === 'Digit0') this.onExecuteShot('defend', 0.5);

    // Letter shortcuts
    else if (e.code === 'KeyS') this.onExecuteShot('defend', 0.5);
    else if (e.code === 'KeyU') this.onExecuteShot('upper_cut', 1.0);
    else if (e.code === 'KeyH') this.onExecuteShot('helicopter', 1.0);
    else if (e.code === 'KeyR') this.onExecuteShot('reverse_sweep', 1.0);
  }

  onKeyUp(e) {
    this.keys[e.code] = false;
  }

  startTrailLoop() {
    const renderTrail = () => {
      this.trailCtx.clearRect(0, 0, this.trailCanvas.width, this.trailCanvas.height);

      const now = performance.now();
      this.trailPoints = this.trailPoints.filter((pt) => now - pt.time < 220);

      if (this.trailPoints.length > 1) {
        this.trailCtx.beginPath();
        this.trailCtx.moveTo(this.trailPoints[0].x, this.trailPoints[0].y);

        for (let i = 1; i < this.trailPoints.length; i++) {
          const pt = this.trailPoints[i];
          this.trailCtx.lineTo(pt.x, pt.y);
        }

        const latestSpeed = this.trailPoints[this.trailPoints.length - 1].speed || 1.0;
        const isSuperFast = latestSpeed > 1.2;

        this.trailCtx.strokeStyle = isSuperFast ? '#ff0055' : '#c4ff36';
        this.trailCtx.lineWidth = isSuperFast ? 8 : 6;
        this.trailCtx.lineCap = 'round';
        this.trailCtx.lineJoin = 'round';
        this.trailCtx.shadowColor = isSuperFast ? '#ff0055' : '#c4ff36';
        this.trailCtx.shadowBlur = 14;
        this.trailCtx.stroke();
      }

      requestAnimationFrame(renderTrail);
    };

    renderTrail();
  }
}
