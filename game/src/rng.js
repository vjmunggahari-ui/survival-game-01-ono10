var LT = window.LT || (window.LT = {});

LT.mulberry32 = function (seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

LT.range = function (rng, min, max) {
  return min + rng() * (max - min);
};

LT.int = function (rng, min, max) {
  return Math.floor(LT.range(rng, min, max + 1));
};

LT.pick = function (rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
};

LT.chance = function (rng, p) {
  return rng() < p;
};

LT.clamp = function (v, min, max) {
  return v < min ? min : v > max ? max : v;
};

LT.lerp = function (a, b, t) {
  return a + (b - a) * t;
};

LT.dist2 = function (ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
};

LT.angleTo = function (ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
};
