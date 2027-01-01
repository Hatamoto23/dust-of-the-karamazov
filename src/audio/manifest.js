/* Local soundtrack mapping and timing. Paths are relative to index.html. */
(function () {
  "use strict";
  const music = Object.freeze({
    town_day: Object.freeze({ src: "assets/audio/music/tunetank-american-western-country-350098.mp3", loop: true }),
    residential_day: Object.freeze({ src: "assets/audio/music/monume-american-western-country-576992.mp3", loop: true, fallback: "town_day" }),
    town_outskirts: Object.freeze({ src: "assets/audio/music/monume-american-western-country-636460.mp3", loop: true, fallback: "town_day" }),
    river_crossing: Object.freeze({ src: "assets/audio/music/positive_sound-spaghetti-western-491538.mp3", loop: true, fallback: "town_outskirts" }),
    duel: Object.freeze({ src: "assets/audio/music/tunetank-western-cowboy-duel-background-350113.mp3", loop: true })
  });
  const timing = Object.freeze({ crossfadeMs: 2000, duelInMs: 4000, duelOutMs: 3000, retargetMs: 120,
    settleMs: 350, duckMs: 400, duckGain: .55 });

  // Only local audio files are supported by this field test.
  function validAudioPath(src) {
    return typeof src === "string" && /^assets\/audio\/[\w /.-]+\.(mp3|ogg|wav|m4a|aac)$/i.test(src) &&
      !src.split("/").includes("..");
  }
  window.DustAudioManifest = { music, timing, ambient: Object.freeze({}), sfx: Object.freeze({}), validAudioPath };
})();
