const canvas = document.querySelector(".ambience canvas");
const portrait = matchMedia(document.querySelector(".ambience source").media);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function bell(x) {
  return Math.exp(-x * x);
}

function createSurface(context) {
  const phone = portrait.matches;
  const width = canvas.width = phone ? 144 : 264;
  const height = canvas.height = phone ? 272 : 166;
  const pixels = context.createImageData(width, height);
  const points = new Float32Array(width * height * 5);
  let offset = 0;
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const x = (col + .5) / width * (phone ? .64 : 1);
      const y = (row + .5) / height * (phone ? 1.61 : 1);
      points[offset++] = x;
      points[offset++] = y;
      points[offset++] = Math.hypot(x + .265, .72 * (y + .23)) - .648;
      points[offset++] = Math.atan2(.72 * (y + .23), x + .265);
      points[offset++] = phone ? 1 - .69 * Math.min(1, Math.max(0, (y - .32) / .24)) : 1;
    }
  }
  return { width, height, pixels, points };
}

function drawWave({ width, height, pixels, points }, seconds) {
  const { sin, cos } = Math;
  const t = 18.5 + seconds * 1.1;
  const drift = .39 * sin(.121 * t + .5) + .22 * sin(.183 * t - 1.3);
  const shift = .045 * cos(.167 * t) + .035 * sin(.31 * t);
  const center = .696 + .052 * sin(.089 * seconds) + .017 * sin(.151 * seconds - .7);
  const lift = .043 * sin(.108 * seconds - .34) + .015 * sin(.061 * seconds + .74);
  const tilt = .083 * sin(.072 * seconds + .36);
  const recede = .032 * cos(.124 * seconds + .13);

  const data = pixels.data;
  let p = 0;
  for (let i = 0; i < points.length; i += 5) {
    const x = points[i];
    const y = points[i + 1];
    const radius = points[i + 2];
    const angle = points[i + 3];
    const visible = points[i + 4];

    const swell = sin(3.6 * angle - .274 * t - .7 + drift);
    const eddy = cos(6.2 * angle + .197 * t + .5 + shift * 5);
    const undertow = sin(2.4 * angle + .26 * t + 1 - .55 * drift);
    const ripple = sin(9 * angle - .21 * t + 1.25 + .53 * eddy);
    const fold = cos(13 * angle + .298 * t - 2.26 + .9 * swell);
    const bend = .018 * swell + .011 * eddy + .013 * undertow + .008 * ripple + .0042 * fold;
    const d = radius - bend;
    const compression = .5 + .31 * cos(4.2 * angle - .29 * t - 2.7) + .19 * sin(7.6 * angle + .23 * t - 2);
    const slope = .011 + .042 * (1 - compression);

    const density = bell((x - .043 - .055 * sin(3 * y + .18 * t) - bend) / .315)
      * bell((y - .58 + .085 * cos(4 * x - .24 * t)) / .45);
    const core = bell((x - .09 - .04 * eddy - .012 * undertow) / .36) * bell((y - .91 - .1 * swell) / .47);
    const pocket = bell((d - .095 - .017 * eddy) / (.126 + .023 * swell)) * bell((angle - .72) / .78);
    const face = bell((d + .079) / .16) * bell((angle - .84 + .09 * swell) / .86);
    const focus = bell((angle - .67 - .16 * cos(.26 * t)) / .325);
    const glint = bell((d + .008) / slope) * focus + .48 * bell((d + .012) / (.065 + slope)) * bell((angle - .73) / .51);
    const light = visible * ((.31 + .56 * compression) * glint + .29 * face - .49 * pocket);
    const mist = visible * (.72 * density + .27 * face);
    const shade = visible * (.9 * core + .18 * density);
    const sky = bell(x / .62) * bell(y / .96);
    const shadow = 1 - visible * (1 - bell((d + .008) / .065))
      * (.24 * pocket + .1 * bell((d - .22) / .24) * bell((angle - .51) / .68));

    let red = (8 + 12 * sky + 24 * mist + 19 * shade + 49 * light) * shadow;
    let green = (27 + 22 * sky + 34 * mist + 31 * shade + 54 * light) * shadow;
    let blue = (57 + 29 * sky + 33 * mist + 53 * shade + 45 * light) * (1 - .67 * (1 - shadow));
    if (radius > .083) {
      const u = (i / 5 % width + .5) / width;
      const v = (Math.floor(i / 5 / width) + .5) / height;
      const span = 1 - bell((radius - .083) / .111);
      const level = v + .26 * (u - .5) + lift + tilt * (u - .63);
      const warmth = span * bell((u - center) / .409) * bell((level - .726) / .311);
      const haze = span * bell((radius - .291) / .41) * bell((level - .581 - recede) / .465);
      const indigo = span * bell((level - .396 + recede) / .53);
      const night = span * bell((u - 1.03) / .46) * bell((v - .16) / .63);
      const bounce = span * bell((radius - .172) / .20) * bell((angle - .61) / .82);
      red += 21 * warmth + 2 * haze + 2 * indigo + 4 * bounce - 4 * night - 1.6 * span;
      green += 7 * warmth + 5 * haze + 2 * indigo + 8 * bounce - 8 * night - 2.3 * span;
      blue += 10 * warmth + 10 * haze + 9 * indigo + 11 * bounce - 13 * night - 3.7 * span;
    }
    data[p++] = red;
    data[p++] = green;
    data[p++] = blue;
    data[p++] = 255;
  }
}

function startWave() {
  if (navigator.deviceMemory < 4 || navigator.hardwareConcurrency < 4) return;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) return;

  let surface;
  let frame;
  let elapsed = 0;
  let last;
  let sampleStart;
  let frames;
  let slowSeconds = 0;

  function animate(now) {
    frames++;
    if (now - sampleStart >= 1000) {
      slowSeconds = frames * 1000 / (now - sampleStart) < 24 ? slowSeconds + 1 : 0;
      frames = 0;
      sampleStart = now;
      if (slowSeconds >= 2) {
        canvas.hidden = true;
        return;
      }
    }
    if (last === undefined || now - last >= 1000 / 30 - 1) {
      if (last !== undefined) elapsed += Math.min(.08, (now - last) / 1000);
      last = now;
      drawWave(surface, elapsed);
      context.putImageData(surface.pixels, 0, 0);
      canvas.hidden = false;
    }
    frame = requestAnimationFrame(animate);
  }

  function reconcileMotion() {
    cancelAnimationFrame(frame);
    if (document.hidden || reducedMotion.matches || navigator.connection?.saveData || slowSeconds >= 2) {
      canvas.hidden = true;
      return;
    }
    surface = createSurface(context);
    frames = 0;
    slowSeconds = 0;
    sampleStart = performance.now();
    last = undefined;
    frame = requestAnimationFrame(animate);
  }

  portrait.addEventListener("change", reconcileMotion);
  reducedMotion.addEventListener("change", reconcileMotion);
  document.addEventListener("visibilitychange", reconcileMotion);
  navigator.connection?.addEventListener("change", reconcileMotion);
  reconcileMotion();
}

startWave();
