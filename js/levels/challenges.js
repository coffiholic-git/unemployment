/* Level 1, Stage B: classroom challenges (Part 6). Data only. Each differs in start place, destination, time limit,
   difficulty and layout (closed stairs force a detour). Optimal walking times (140 px/s) are measured by tests and must
   stay under 60% of the limit so a challenge is never impossible. Room numbers are placeholders (see campus.js).
   `closed` = portal ids that are barricaded for this challenge; `notice` is shown in the briefing. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const R = CSim.ChallengeRegistry, A = CSim.Campus;
  R.register({ id: 'c1', title: 'First Lecture', difficulty: 'Easy', room: 'D-103', timeLimit: 60,
    start: Object.assign({ area: 'quad', label: 'the main gate' }, A.area('quad').spawns.gate), closed: [],
    notice: 'Room numbers read block, floor, room: D-103 is in D Block, 1st floor, room 3.' });
  R.register({ id: 'c2', title: 'Across the Courtyard', difficulty: 'Medium', room: 'A-204', timeLimit: 50,
    start: Object.assign({ area: 'quad', label: 'the main gate' }, A.area('quad').spawns.gate), closed: [],
    notice: 'A Block is on the far side of the courtyard. Two floors up.' });
  R.register({ id: 'c3', title: 'Bridge Run', difficulty: 'Hard', room: 'A-302', timeLimit: 40,
    start: Object.assign({ area: 'B0', label: 'B Block, ground floor' }, A.area('B0').spawns.front), closed: ['A0:stairW:up', 'A0:stairE:up'],
    notice: 'The ground-floor stairs of A Block are closed. The 3rd-floor sky-bridge links B Block to A Block.' });
  R.register({ id: 'c4', title: 'Canteen Dash', difficulty: 'Hard', room: 'C-301', timeLimit: 38,
    start: Object.assign({ area: 'quad', label: 'the canteen' }, A.area('quad').spawns.canteen), closed: ['C0:stairW:up'],
    notice: 'The west stairs of C Block are closed. Find another way up.' });
})(globalThis);
