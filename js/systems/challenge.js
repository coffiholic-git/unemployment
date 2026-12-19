/* One classroom challenge (Parts 6 + 11): briefing -> running -> success | timeout.
   Owns the main countdown and the reward. Talks to the rest of the game through events and CSim.Score only.
   `result.adjustments` is the hook for mini-game bonuses/penalties (Phase 5) and attendance reacts to
   CHALLENGE_ENDED (Phase 6). Optional mini-games can never block this system: it only needs room entry or time-out. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});

  class ChallengeSystem {
    constructor(def) {
      this.def = def; this.countdown = new CSim.Countdown(def.timeLimit);
      this.phase = 'briefing'; this.result = null;
    }
    get running() { return this.phase === 'running'; }
    start() {
      if (this.phase !== 'briefing') return;
      this.phase = 'running'; const st = CSim.state.challenge; st.active = true; st.room = this.def.room;
      CSim.events.emit(CSim.Events.CHALLENGE_STARTED, { room: this.def.room, timeLimit: this.def.timeLimit });
    }
    update(dt) {
      if (this.phase !== 'running') return;
      this.countdown.update(dt);
      if (this.countdown.expired) this._finish(false);
    }
    /* The player stepped into a classroom. Returns true only for the assigned room while the clock is running. */
    enterRoom(roomId) {
      if (this.phase !== 'running') return false;
      CSim.events.emit(CSim.Events.ROOM_ENTERED, { roomId, target: this.def.room });
      if (roomId !== this.def.room) return false;
      this._finish(true); return true;
    }
    _finish(onTime) {
      const st = CSim.state.challenge, defs = CSim.ChallengeRegistry.list(), pos = defs.findIndex((d) => d.id === this.def.id);
      this.phase = onTime ? 'success' : 'timeout'; st.active = false;
      const result = { outcome: this.phase, room: this.def.room, onTime, reward: 0, adjustments: [], timeLeft: this.countdown.remaining };
      if (onTime) {
        result.reward = CSim.Config.classroom.baseReward;
        CSim.Score.add(result.reward, `Reached ${this.def.room} on time`);
        if (!st.completed.includes(this.def.id)) st.completed.push(this.def.id);
        if (st.index === pos) st.index = pos + 1;                  // only the current challenge moves progress forward
        result.levelComplete = st.index >= defs.length;
      } else { st.failed++; result.levelComplete = false; }
      this.result = result;
      CSim.events.emit(CSim.Events.CHALLENGE_ENDED, { room: this.def.room, onTime });
    }
  }
  CSim.ChallengeSystem = ChallengeSystem;
})(globalThis);
