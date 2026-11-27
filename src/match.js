// Match Simulation & Game Mode Manager

export class MatchEngine {
  constructor(options = {}) {
    this.mode = options.mode || 'super_over'; // 'super_over', 't20_chase', 'net_practice'
    this.onScoreUpdate = options.onScoreUpdate;
    this.onMatchEnd = options.onMatchEnd;

    this.batsman = {
      name: 'Virat C.',
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      dismissed: false
    };

    this.bowler = {
      name: 'Jasprit B.',
      type: 'Express Fast',
      overs: 0,
      ballsInOver: 0,
      runsConceded: 0,
      wickets: 0
    };

    this.teamScore = 0;
    this.wickets = 0;
    this.ballsTotal = 0;
    this.target = 19;
    this.maxOvers = 1.0;
    this.maxWickets = 2;
    this.ballHistory = [];

    this.reset(this.mode);
  }

  reset(mode = 'super_over') {
    this.mode = mode;
    this.teamScore = 0;
    this.wickets = 0;
    this.ballsTotal = 0;
    this.ballHistory = [];

    this.batsman = {
      name: this.batsman.name || 'Virat C.',
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      dismissed: false
    };

    if (mode === 'super_over') {
      this.maxOvers = 1.0;
      this.target = 19;
      this.maxWickets = 2;
    } else if (mode === 't20_chase') {
      this.maxOvers = 3.0; // 3 overs chase
      this.target = 46;
      this.maxWickets = 4;
    } else if (mode === 'net_practice') {
      this.maxOvers = 999.0;
      this.target = 9999;
      this.maxWickets = 99;
    }

    this.bowler = {
      name: 'Jasprit B.',
      type: 'Express Fast',
      overs: 0,
      ballsInOver: 0,
      runsConceded: 0,
      wickets: 0
    };

    if (this.onScoreUpdate) this.onScoreUpdate(this.getState());
  }

  recordBall(result) {
    // result: { runs: number, isWicket: boolean, isWide: boolean, isSix: boolean, distance: number }
    if (result.isWide) {
      this.teamScore += 1;
      this.bowler.runsConceded += 1;
      this.ballHistory.push('Wd');
    } else {
      this.ballsTotal++;
      this.batsman.balls++;
      this.bowler.ballsInOver++;

      if (this.bowler.ballsInOver >= 6) {
        this.bowler.overs++;
        this.bowler.ballsInOver = 0;
      }

      if (result.isWicket) {
        this.wickets++;
        this.bowler.wickets++;
        this.batsman.dismissed = true;
        this.ballHistory.push('W');
      } else {
        const runs = result.runs || 0;
        this.teamScore += runs;
        this.batsman.runs += runs;
        this.bowler.runsConceded += runs;

        if (runs === 4) {
          this.batsman.fours++;
          this.ballHistory.push('4');
        } else if (runs === 6) {
          this.batsman.sixes++;
          this.ballHistory.push('6');
        } else if (runs === 0) {
          this.ballHistory.push('•');
        } else {
          this.ballHistory.push(String(runs));
        }
      }
    }

    const state = this.getState();
    if (this.onScoreUpdate) this.onScoreUpdate(state);

    // Check Match Completion
    if (this.mode !== 'net_practice') {
      const maxBalls = Math.round(this.maxOvers * 6);
      const isWon = this.teamScore >= this.target;
      const isLost = (this.wickets >= this.maxWickets) || (this.ballsTotal >= maxBalls && this.teamScore < this.target);

      if (isWon || isLost) {
        if (this.onMatchEnd) {
          this.onMatchEnd({
            isWon,
            isLost,
            score: this.teamScore,
            target: this.target,
            wickets: this.wickets,
            balls: this.ballsTotal,
            maxBalls,
            batsman: this.batsman,
            bowler: this.bowler,
            ballHistory: this.ballHistory
          });
        }
      }
    }

    return state;
  }

  getState() {
    const maxBalls = Math.round(this.maxOvers * 6);
    const ballsLeft = Math.max(0, maxBalls - this.ballsTotal);
    const runsNeeded = Math.max(0, this.target - this.teamScore);
    const completedOvers = Math.floor(this.ballsTotal / 6);
    const ballsInOver = this.ballsTotal % 6;
    const oversString = `${completedOvers}.${ballsInOver}`;

    // Run Rates
    const currentRunRate = this.ballsTotal > 0 ? (this.teamScore / (this.ballsTotal / 6)).toFixed(2) : '0.00';
    const requiredRunRate = ballsLeft > 0 ? (runsNeeded / (ballsLeft / 6)).toFixed(2) : '0.00';
    const batsmanSR = this.batsman.balls > 0 ? ((this.batsman.runs / this.batsman.balls) * 100).toFixed(1) : '0.0';

    return {
      mode: this.mode,
      teamScore: this.teamScore,
      wickets: this.wickets,
      maxWickets: this.maxWickets,
      overs: oversString,
      ballsTotal: this.ballsTotal,
      maxBalls,
      ballsLeft,
      target: this.target,
      runsNeeded,
      currentRunRate,
      requiredRunRate,
      batsman: {
        ...this.batsman,
        strikeRate: batsmanSR
      },
      bowler: {
        ...this.bowler
      },
      ballHistory: [...this.ballHistory]
    };
  }
}
