/* Level 1 campus map (top-down, y grows southwards). World = 1600 x 1300 px.
   Layout is modelled on the reference photos: arch gate with sliding gate leaves and cream compound walls,
   a white-edged road with black/white kerbs, basketball court on the east side of the road just inside the gate,
   yellow bus, orange/cream academic blocks, palms, a courtyard in front of the main block, aircraft display.
   ASSUMPTIONS (to be confirmed by the team, see PROJECT_STATUS.md): exact positions, the guard-desk side,
   and the two secret entry gaps are placeholders; the real campus has no known "sneak-in" spots yet.

   Data only - no logic. Renderer: js/ui/mapRenderer.js, collision: js/systems/collision.js.
   Tags: hide:true marks cover objects used by the stealth system in Phase 2. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});

  const solids = [];   // things the player cannot walk through
  const ground = [];   // flat painted areas (road, lawn patches, courts, plaza)
  const trees = [];    // trunk = small solid, canopy drawn above the player
  const zones = [];    // named rectangles used for HUD location + events

  const S = (kind, x, y, w, h, extra) => solids.push(Object.assign({ kind, x, y, w, h }, extra));
  const G = (kind, x, y, w, h) => ground.push({ kind, x, y, w, h });
  const Z = (id, name, x, y, w, h, tag) => zones.push({ id, name, x, y, w, h, tag: tag || 'area' });
  const T = (x, y, type) => {
    trees.push({ x, y, type: type || 'tree', r: type === 'palm' ? 52 : 44 });
    S('trunk', x - 7, y - 7, 14, 14);
  };

  const W = 1600, H = 1300;
  const GATE = { x: 720, w: 160 };          // opening in the south wall; the road runs through it
  const WALL_Y = 1150, WALL_T = 20;

  /* ---------- ground ---------- */
  G('street', 0, 1170, W, 130);                                  // public road outside the college
  G('road', GATE.x, 470, GATE.w, WALL_Y + WALL_T - 470);         // main campus road (through the gate)
  G('plaza', 600, 296, 400, 180);                                // courtyard paving
  G('courtFloor', 930, 800, 360, 260);                           // basketball court
  G('clay', 1100, 560, 300, 180);                                // tennis (clay) court
  G('lawnPatch', 20, 1000, 640, 130);                            // lawn strip south of Block A
  G('lane', 150, 1080, 50, 90);                                  // west secret lane (dirt)
  G('lane', 1420, 1090, 60, 80);                                 // east secret lane (dirt)

  /* ---------- boundary walls (cream compound wall) ---------- */
  S('wall', 0, 0, W, 20);                                        // north
  S('wall', 0, 0, 20, WALL_Y + WALL_T);                          // west
  S('wall', W - 20, 0, 20, WALL_Y + WALL_T);                     // east
  // south wall with: west gap (150-200), main gate (720-880), east gap (1420-1480)
  S('wall', 0, WALL_Y, 150, WALL_T);
  S('wall', 200, WALL_Y, GATE.x - 200, WALL_T);
  S('wall', GATE.x + GATE.w, WALL_Y, 1420 - (GATE.x + GATE.w), WALL_T);
  S('wall', 1480, WALL_Y, W - 1480, WALL_T);

  /* ---------- main gate ---------- */
  S('pillar', 706, 1136, 14, 44);                                // gate pillars
  S('pillar', 880, 1136, 14, 44);
  S('gateLeaf', 640, 1132, 66, 18);                              // sliding leaves, parked open against the wall
  S('gateLeaf', 894, 1132, 66, 18);
  S('desk', 910, 1090, 56, 38);                                  // guard desk with umbrella (guard stands here, Phase 2)
  S('planter', 664, 1096, 26, 26, { hide: true });

  /* ---------- west secret lane (placeholder route, bushes hide the opening) ---------- */
  S('hedge', 100, 1080, 50, 68, { hide: true });
  S('hedge', 200, 1080, 60, 68, { hide: true });

  /* ---------- east secret lane (placeholder route behind the bike stand) ---------- */
  S('hedge', 1360, 1090, 60, 58, { hide: true });
  S('hedge', 1480, 1090, 80, 58, { hide: true });
  S('bikeShed', 1480, 900, 80, 60, { hide: true });

  /* ---------- parked bus (yellow, like the one in the gate photo) ---------- */
  S('bus', 724, 740, 64, 140, { hide: true });

  /* ---------- basketball court (fenced, entrance on the road side) ---------- */
  S('fence', 920, 790, 382, 6);                                  // north
  S('fence', 920, 1060, 382, 6);                                 // south
  S('fence', 1296, 790, 6, 276);                                 // east
  S('fence', 920, 790, 6, 40);                                   // west, upper part
  S('fence', 920, 890, 6, 176);                                  // west, lower part (gap y 830-890 = entrance)
  S('hoop', 940, 930, 12, 60);
  S('hoop', 1268, 930, 12, 60);

  /* ---------- Block A (academic, orange/cream) ---------- */
  S('building', 180, 700, 460, 290, { label: 'ACADEMIC BLOCK A', door: 'east' });
  S('planter', 664, 780, 26, 26, { hide: true });
  S('planter', 664, 910, 26, 26, { hide: true });
  S('hedge', 300, 1030, 90, 26, { hide: true });
  S('hedge', 470, 1040, 90, 26, { hide: true });

  /* ---------- Block B (hostel) ---------- */
  S('building', 120, 250, 440, 290, { label: 'HOSTEL BLOCK' });

  /* ---------- Main block with atrium entrance (recess x 760-840 stays walkable) ---------- */
  S('building', 560, 50, 200, 240, { label: 'MAIN BLOCK' });
  S('building', 840, 50, 200, 240, { label: '' });
  S('building', 760, 50, 80, 190, { label: '' });
  S('planter', 680, 300, 26, 26, { hide: true });
  S('planter', 894, 300, 26, 26, { hide: true });

  /* ---------- Block C ---------- */
  S('building', 1130, 110, 370, 290, { label: 'BLOCK C' });

  /* ---------- aircraft display (seen in the photos) ---------- */
  S('plane', 1000, 482, 90, 36);

  /* ---------- extra cover on the lawns beside the road (hiding spots) ---------- */
  S('hedge', 610, 560, 80, 26, { hide: true });
  S('hedge', 910, 560, 80, 26, { hide: true });

  /* ---------- trees / palms (trunk solid, canopy overhead) ---------- */
  [[150, 1040, 'palm'], [560, 1075, 'palm'], [70, 800, 'tree'], [80, 560, 'tree'], [60, 330, 'tree'],
   [260, 600, 'tree'], [420, 625, 'tree'], [520, 640, 'tree'], [700, 640, 'palm'],
   [640, 340, 'palm'], [960, 340, 'palm'], [620, 440, 'palm'], [980, 440, 'palm'],
   [1080, 640, 'tree'], [1200, 500, 'tree'], [1450, 500, 'palm'], [1510, 690, 'tree'], [1420, 800, 'palm'],
   [1520, 1020, 'palm'], [1350, 1000, 'tree'], [930, 520, 'tree'], [930, 640, 'tree'], [450, 160, 'tree'], [1560, 300, 'tree']
  ].forEach(([x, y, t]) => T(x, y, t));

  /* ---------- zones (first match wins, so specific ones come first) ---------- */
  Z('safeZone', 'Main Courtyard (Safe Zone)', 690, 296, 220, 124, 'safe');   // Phase 2: entry counts when reached
  Z('mainBlockEntrance', 'Main Block Entrance', 760, 240, 80, 56);
  Z('blockADoor', 'Block A Entrance', 640, 820, 80, 70);
  Z('aircraft', 'Aircraft Display', 960, 450, 160, 100);
  Z('westLane', 'West Service Lane', 150, 1080, 50, 70, 'route');
  Z('eastLane', 'East Service Lane', 1420, 1090, 60, 60, 'route');
  Z('gate', 'Main Gate', 700, 1090, 200, 80, 'gate');
  Z('basketball', 'Basketball Court', 920, 790, 382, 276);
  Z('tennis', 'Tennis Court', 1100, 560, 300, 180);
  Z('blockA', 'Academic Block A', 180, 700, 460, 290);
  Z('hostel', 'Hostel Block', 120, 250, 440, 290);
  Z('blockC', 'Block C', 1130, 110, 370, 290);
  Z('mainBlock', 'Main Block', 560, 50, 480, 240);
  Z('road', 'Main Road', 720, 470, 160, 680);
  Z('courtyard', 'Main Courtyard', 600, 296, 400, 180);
  Z('street', 'Public Road (outside)', 0, 1170, W, 130, 'outside');

  CSim.Maps = CSim.Maps || {};
  CSim.Maps.level1 = {
    id: 'level1',
    width: W, height: H,
    bounds: { x: 0, y: 0, w: W, h: H },
    spawn: { x: 800, y: 1250 },                 // outside the gate, on the public road
    gate: { x: GATE.x, w: GATE.w, y: WALL_Y },
    solids, ground, trees, zones,
    // Security guard: starts at the gate and patrols gate -> up the road -> back -> out to the street (angles in radians, 0 = east, PI/2 = south)
    guard: {
      start: { x: 840, y: 1090 }, facing: Math.PI / 2,
      patrol: [
        { x: 840, y: 1090, wait: 2.2, look: Math.PI / 2 },
        { x: 800, y: 1030, wait: 0.2 },
        { x: 835, y: 830, wait: 1.5, look: -Math.PI / 2 },
        { x: 835, y: 640, wait: 2.0, look: -Math.PI / 2 },
        { x: 835, y: 830, wait: 0.2 },
        { x: 700, y: 1050, wait: 1.8, look: Math.PI / 2 },
        { x: 770, y: 1100, wait: 0.2 },
        { x: 790, y: 1215, wait: 1.6, look: Math.PI },
        { x: 690, y: 1215, wait: 1.6, look: Math.PI },
        { x: 790, y: 1215, wait: 1.6, look: 0 },
        { x: 900, y: 1215, wait: 1.6, look: 0 },
        { x: 770, y: 1100, wait: 0.2 },
      ],
    },
  };
})(globalThis);
