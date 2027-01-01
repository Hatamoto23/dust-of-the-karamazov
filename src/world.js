/* World coordinates are pixels. Object positions are the top-left of their art. */
(function () {
  "use strict";
  const FIELD = Object.freeze({ width: 2560, height: 1600, startX: 610, startY: 420, speed: 145 });
  const ZONES = [
    { id: "town", state: "town_day", x: 100, y: 100, width: 690, height: 540 },
    { id: "residential", state: "town_day", x: 100, y: 640, width: 690, height: 510 },
    { id: "outskirts", state: "town_outskirts" }
  ];
  // Art dimensions and local ground footprints are deliberately independent.
  const KINDS = {
    saloon: { w: 160, h: 118, foot: [8, 77, 144, 27], roof: 74 },
    sheriff: { w: 148, h: 112, foot: [8, 71, 132, 25], roof: 69 },
    store: { w: 148, h: 112, foot: [8, 71, 132, 25], roof: 69 },
    house: { w: 136, h: 104, foot: [8, 63, 120, 25], roof: 61 },
    cabin: { w: 104, h: 82, foot: [6, 48, 92, 23], roof: 46 },
    tree: { w: 48, h: 66, foot: [17, 52, 14, 11], roof: 45 },
    wagon: { w: 58, h: 36, foot: [5, 19, 48, 14] },
    barrel: { w: 17, h: 20, foot: [2, 12, 13, 7] },
    crate: { w: 24, h: 24, foot: [2, 14, 20, 9] },
    rock: { w: 32, h: 24, foot: [3, 13, 26, 10] },
    cactus: { w: 22, h: 30, foot: [7, 23, 9, 6] },
    fenceH: { w: 90, h: 12, foot: [0, 5, 90, 7] },
    fenceV: { w: 12, h: 74, foot: [3, 5, 7, 69] },
    hitch: { w: 44, h: 18, foot: [2, 11, 40, 6] },
    bench: { w: 28, h: 15, foot: [2, 9, 24, 5] },
    sign: { w: 20, h: 23, foot: [8, 17, 5, 5] },
    trough: { w: 34, h: 19, foot: [2, 10, 30, 8] },
    woodpile: { w: 32, h: 20, foot: [2, 12, 28, 7] },
    hay: { w: 26, h: 20, foot: [2, 12, 22, 7] },
    garden: { w: 70, h: 38, ground: true }
  };
  const OBJECTS = [
    ["saloon", 285, 155], ["sheriff", 500, 177], ["store", 650, 252],
    ["house", 120, 300], ["house", 135, 515], ["cabin", 325, 670],
    ["house", 540, 675], ["cabin", 120, 845], ["house", 350, 930], ["cabin", 600, 980],
    ["hitch", 290, 309], ["barrel", 448, 285], ["bench", 470, 302],
    ["hitch", 505, 299], ["sign", 645, 354], ["crate", 770, 350], ["barrel", 785, 350],
    ["bench", 260, 468], ["sign", 200, 470], ["trough", 320, 570],
    ["garden", 230, 755], ["garden", 555, 825], ["woodpile", 220, 824],
    ["trough", 460, 840], ["fenceH", 125, 805], ["fenceV", 125, 805],
    ["fenceH", 350, 870], ["fenceV", 440, 870], ["woodpile", 675, 1050],
    ["tree", 90, 650], ["tree", 260, 900], ["tree", 740, 690],
    ["tree", 1060, 220], ["tree", 1280, 330], ["tree", 1430, 480],
    ["tree", 1570, 1080], ["tree", 2070, 620], ["tree", 2200, 1030],
    ["tree", 2350, 390], ["tree", 2100, 1280], ["tree", 460, 1240],
    ["wagon", 1110, 555], ["hay", 1170, 560], ["crate", 1195, 560],
    ["wagon", 1510, 1040], ["crate", 1490, 1060], ["fenceH", 1010, 700],
    ["fenceV", 1010, 706], ["fenceH", 1370, 1140], ["sign", 1650, 830],
    ["hay", 2140, 910], ["wagon", 2280, 950], ["crate", 2310, 970],
    ["rock", 870, 750], ["rock", 920, 790], ["rock", 1320, 900],
    ["rock", 1450, 1200], ["rock", 2090, 300], ["rock", 2390, 1160],
    ["cactus", 840, 220], ["cactus", 990, 260], ["cactus", 1120, 380],
    ["cactus", 1240, 650], ["cactus", 1330, 410], ["cactus", 1410, 560],
    ["cactus", 1540, 640], ["cactus", 1620, 730], ["cactus", 1480, 980],
    ["cactus", 1150, 1150], ["cactus", 950, 1270], ["cactus", 720, 1250],
    ["cactus", 2070, 490], ["cactus", 2220, 570], ["cactus", 2400, 710],
    ["cactus", 2150, 1160], ["cactus", 2300, 1320], ["cactus", 2490, 1080]
  ];
  const CIVILIANS = [
    { name: "Saloon keeper", palette: 0, speed: 24, wait: [2200, 4600], stops: [[350, 335], [450, 340], [490, 365]], line: "The piano has been quiet since the last rain." },
    { name: "Deputy’s clerk", palette: 1, speed: 26, wait: [3000, 5200], stops: [[535, 330], [615, 345], [625, 390]], line: "The sheriff keeps the town records by hand." },
    { name: "Storekeeper", palette: 2, speed: 22, wait: [2800, 5000], stops: [[690, 395], [750, 410], [780, 430]], line: "The supply wagon is due before sundown." },
    { name: "Town neighbor", palette: 3, speed: 28, wait: [2600, 4400], stops: [[315, 585], [395, 610], [470, 590]], line: "There’s a little shade by the porch." },
    { name: "Gardener", palette: 2, speed: 23, wait: [3100, 5700], stops: [[270, 855], [315, 865], [410, 910]], line: "The beans need water more than sunshine." },
    { name: "Resident", palette: 0, speed: 25, wait: [2400, 4800], stops: [[580, 840], [670, 880], [700, 945]], line: "We listen for the wagon wheels in the evening." }
  ];
  const ROADS = [
    { width: 92, points: [[0, 480], [250, 460], [460, 450], [650, 460], [900, 450], [1150, 510], [1450, 710], [1700, 912], [2050, 912], [2560, 850]] },
    { width: 42, points: [[220, 470], [240, 650], [300, 830], [500, 900], [710, 950]] },
    { width: 40, points: [[380, 450], [380, 320]] },
    { width: 36, points: [[590, 450], [590, 325]] }
  ];
  function riverCenter(y) { return 1830 + Math.round(54 * Math.sin(y / 155) + 25 * Math.sin(y / 74)); }
  function build() {
    const objects = OBJECTS.map(([kind, x, y]) => {
      const spec = KINDS[kind], f = spec.foot;
      return { kind, x, y, spec, foot: f ? { x: x + f[0], y: y + f[1], width: f[2], height: f[3] } : null };
    });
    const water = [], banks = [];
    for (let y = 0; y < FIELD.height; y += 32) {
      const center = riverCenter(y + 16);
      banks.push({ x: center - 100, y, width: 200, height: 32 });
      if (y < 864 || y >= 960) water.push({ x: center - 76, y, width: 152, height: 32 });
    }
    const crossing = banks.filter((r) => r.y >= 864 && r.y < 960);
    const left = Math.min(...crossing.map((r) => r.x)) - 24;
    const right = Math.max(...crossing.map((r) => r.x + r.width)) + 24;
    const bridge = { x: left, y: 864, width: right - left, height: 96 };
    const rails = [
      { x: left, y: 864, width: right - left, height: 5 },
      { x: left, y: 955, width: right - left, height: 5 }
    ];
    const occluders = objects.filter((o) => o.foot).map((o) => o.foot).concat(rails);
    return { objects, water, banks, bridge, rails, occluders, solids: occluders.concat(water) };
  }
  window.DustWorld = { FIELD, ZONES, KINDS, CIVILIANS, ROADS, riverCenter, build };
})();
