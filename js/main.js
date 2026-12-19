/* Bootstrap: build the Game, register scenes, start at the main menu. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});

  CSim.boot = function (canvas) {
    const game = new CSim.Game(canvas);
    for (const [name, SceneClass] of Object.entries(CSim.scenes)) game.scenes.register(name, SceneClass);
    CSim.game = game;
    return game;
  };

  if (typeof document !== 'undefined') {
    window.addEventListener('DOMContentLoaded', () => {
      const canvas = document.getElementById('game');
      canvas.focus();
      if (document.fonts && document.fonts.load) ['700 20px Oswald', '500 20px Oswald', 'italic 800 20px Montserrat'].forEach((f) => document.fonts.load(f).catch(() => {}));   // warm the optional display fonts
      CSim.boot(canvas).start('mainMenu');
    });
  }
})(globalThis);
