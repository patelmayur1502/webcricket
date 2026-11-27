// Webcam Motion & Swing Detection Engine
// Uses lightweight optical motion vector analysis to track the player swinging their arm or bat.

export class WebcamTracker {
  constructor(videoElement, canvasElement, onSwingDetected) {
    this.video = videoElement;
    this.canvas = canvasElement;
    this.ctx = this.canvas ? this.canvas.getContext('2d', { willReadFrequently: true }) : null;
    this.onSwingDetected = onSwingDetected;

    this.stream = null;
    this.isActive = false;
    this.isTracking = false;
    this.lastFrameData = null;
    this.width = 64;  // Fast downsampled processing grid
    this.height = 48;
    this.motionThreshold = 22.0; // Sensitivity
    this.cooldown = 0; // Cooldown between swing triggers

    this.currentMotionEnergy = 0;
    this.motionVector = { x: 0, y: 0 };
  }

  async start() {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera API not supported');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 320 },
          height: { ideal: 240 },
          facingMode: 'user'
        },
        audio: false
      });

      this.stream = stream;
      this.video.srcObject = stream;
      await this.video.play();

      this.isActive = true;
      this.isTracking = true;
      this.lastFrameData = null;
      this.loop();
      return true;
    } catch (err) {
      console.warn('Webcam initialization failed:', err);
      this.isActive = false;
      this.isTracking = false;
      return false;
    }
  }

  stop() {
    this.isTracking = false;
    this.isActive = false;
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
  }

  setSensitivity(val) {
    // val: 1 (low) to 100 (high) -> maps to threshold 40 to 12
    this.motionThreshold = 40 - (val / 100) * 28;
  }

  loop() {
    if (!this.isTracking) return;

    this.processFrame();
    requestAnimationFrame(() => this.loop());
  }

  processFrame() {
    if (!this.ctx || !this.video || this.video.readyState < 2) return;

    if (this.cooldown > 0) {
      this.cooldown--;
    }

    // Draw small downsampled video frame
    this.ctx.drawImage(this.video, 0, 0, this.width, this.height);
    const frame = this.ctx.getImageData(0, 0, this.width, this.height);
    const data = frame.data;

    if (!this.lastFrameData) {
      this.lastFrameData = new Uint8ClampedArray(data.length);
      this.lastFrameData.set(data);
      return;
    }

    // Calculate motion vector and aggregate optical delta
    let totalDelta = 0;
    let motionCenterX = 0;
    let motionCenterY = 0;
    let activePixels = 0;

    for (let i = 0; i < data.length; i += 4) {
      // Grayscale luminescence: 0.299*R + 0.587*G + 0.114*B
      const curLum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const prevLum = 0.299 * this.lastFrameData[i] + 0.587 * this.lastFrameData[i + 1] + 0.114 * this.lastFrameData[i + 2];

      const delta = Math.abs(curLum - prevLum);
      if (delta > 25) {
        totalDelta += delta;
        const pixelIdx = i / 4;
        const px = pixelIdx % this.width;
        const py = Math.floor(pixelIdx / this.width);

        motionCenterX += px;
        motionCenterY += py;
        activePixels++;
      }
    }

    // Update reference frame
    this.lastFrameData.set(data);

    // Compute average energy
    const avgEnergy = totalDelta / (this.width * this.height);
    this.currentMotionEnergy = avgEnergy;

    if (activePixels > 25) {
      const avgX = (motionCenterX / activePixels) / this.width; // 0 to 1
      const avgY = (motionCenterY / activePixels) / this.height;

      // Note: Video is mirrored for natural webcam interaction
      // User moving hand to their right moves to left in video
      const dirX = (0.5 - avgX) * 2.0; // -1 to +1
      const dirY = (avgY - 0.5) * 2.0;

      this.motionVector = { x: dirX, y: dirY };

      // Trigger swing when sudden motion burst exceeds threshold
      if (avgEnergy > this.motionThreshold && this.cooldown <= 0) {
        this.cooldown = 18; // ~0.6s cooldown between swings

        const swingSpeed = Math.min(2.0, Math.max(0.8, avgEnergy / (this.motionThreshold * 1.4)));
        if (this.onSwingDetected) {
          this.onSwingDetected({
            energy: avgEnergy,
            speed: swingSpeed,
            aimVector: { x: dirX, y: dirY }
          });
        }
      }
    }
  }
}
