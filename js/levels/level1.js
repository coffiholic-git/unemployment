/* Level 1 metadata. The playable map is js/levels/level1Map.js; stage rules arrive in later phases. New levels register the same way. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  CSim.LevelRegistry.register({
    id: 1,
    name: 'Level 1: Getting In and Surviving',
    stages: [
      { id: 'A', name: 'Getting Into College', phase: 'Phases 2-3' },
      { id: 'B', name: 'Surviving College', phase: 'Phases 4-7' },
    ],
  });
})(globalThis);
