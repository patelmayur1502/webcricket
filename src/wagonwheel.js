// Interactive 360° Cricket Wagon Wheel Visualizer
// Renders the batsman's shot distribution and scoring zones across the ground.

export class WagonWheel {
  constructor(canvasElement) {
    this.canvas = canvasElement;
    this.ctx = this.canvas.getContext('2d');
    this.shots = [];
  }

  addShot(shot) {
    this.shots.push(shot);
    this.render();
    return this.shots.length - 1;
  }

  updateShot(index, updates) {
    if (index >= 0 && index < this.shots.length) {
      Object.assign(this.shots[index], updates);
      this.render();
    }
  }

  reset() {
    this.shots = [];
    this.render();
  }

  render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const groundR = Math.min(w, h) * 0.44;

    ctx.clearRect(0, 0, w, h);

    // 1. Draw Field Background
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, groundR, 0, Math.PI * 2);
    ctx.fillStyle = '#143118';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#38a169';
    ctx.stroke();

    // Concentric distance rings (20m, 40m, 60m, boundary 70m)
    [0.3, 0.6, 0.88, 1.0].forEach((ratio) => {
      ctx.beginPath();
      ctx.arc(cx, cy, groundR * ratio, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    });

    // Pitch strip in center
    ctx.fillStyle = '#c7ab78';
    ctx.fillRect(cx - 5, cy - 22, 10, 44);

    // 2. Draw Ground Field Sectors & Labels
    const sectors = [
      { name: 'COVER', angle: -50 },
      { name: 'POINT', angle: -90 },
      { name: 'THIRD MAN', angle: -140 },
      { name: 'FINE LEG', angle: 140 },
      { name: 'SQUARE LEG', angle: 90 },
      { name: 'MID-WICKET', angle: 50 },
      { name: 'LONG-ON', angle: 15 },
      { name: 'LONG-OFF', angle: -15 }
    ];

    ctx.font = '9px sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.textAlign = 'center';

    sectors.forEach((sec) => {
      const rad = (sec.angle - 90) * (Math.PI / 180);
      const lx = cx + Math.cos(rad) * (groundR * 0.82);
      const ly = cy + Math.sin(rad) * (groundR * 0.82);
      ctx.fillText(sec.name, lx, ly);
    });

    // 3. Draw All Shot Lines
    this.shots.forEach((shot) => {
      // shot.wagonAngle: 0 straight down pitch (-Z), -50 cover, +50 midwicket
      // Canvas coordinate: up is -Y
      const rad = (shot.angleDeg - 90) * (Math.PI / 180);
      const distRatio = Math.min(1.05, (shot.projectedDistance || 50) / 70);
      const endX = cx + Math.cos(rad) * (groundR * distRatio);
      const endY = cy + Math.sin(rad) * (groundR * distRatio);

      ctx.beginPath();
      ctx.moveTo(cx, cy + 15); // Batter crease position
      ctx.lineTo(endX, endY);

      let col = '#facc15'; // 1-3 runs
      let lineWidth = 2;

      if (shot.runs === 6 || shot.isSix) {
        col = '#c4ff36'; // Bright neon lime for 6
        lineWidth = 3.5;
      } else if (shot.runs === 4) {
        col = '#00e5ff'; // Cyan for 4
        lineWidth = 2.5;
      } else if (shot.isWicket) {
        col = '#ef4444'; // Red
      } else if (shot.runs === 0) {
        col = 'rgba(255, 255, 255, 0.4)';
      }

      ctx.strokeStyle = col;
      ctx.lineWidth = lineWidth;
      ctx.stroke();

      // Terminal dot
      ctx.beginPath();
      ctx.arc(endX, endY, (shot.runs === 6) ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
    });

    ctx.restore();
  }
}
