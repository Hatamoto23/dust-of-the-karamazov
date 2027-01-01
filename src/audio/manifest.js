/* Add local, licensed audio paths here. Null entries keep the game silent. */
(function () {
  "use strict";
  const music = Object.freeze({
    town_day: Object.freeze({ src: null, loop: true }),
    town_outskirts: Object.freeze({ src: null, loop: true, fallback: "town_day" }),
    tense: Object.freeze({ src: null, loop: true }),
    duel: Object.freeze({ src: null, loop: true })
  });

  // Only local audio files are supported by this field test.
  function validAudioPath(src) {
    return typeof src === "string" && /^assets\/audio\/[\w /.-]+\.(mp3|ogg|wav|m4a|aac)$/i.test(src) &&
      !src.split("/").includes("..");
  }
  window.DustAudioManifest = { music, ambient: Object.freeze({}), sfx: Object.freeze({}), validAudioPath };
})();
