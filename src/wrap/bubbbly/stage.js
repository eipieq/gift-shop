// The paper tearing and unwrapping engine from bubbbly's book gift
// (https://www.bubbbly.com/book-gift), by Ann Nguyen. Used with her permission
// (December 2026); the credit stays with the code.
//
// This is her shipped build, reformatted, with the React wrapper around it taken
// off so APOLLO can drive it directly: createStage(container, box, callbacks)
// draws a gift (paper over what's inside, optional ribbon) in WebGL2 inside
// `container`, over the place `box` takes up, and handles tearing it open.
// See stage.d.ts for what it takes and gives back.
/* eslint-disable */
// @ts-nocheck

// From her ribbon module: floats per ribbon vertex, and where the knot sits on the gift.
const r = { HE: 13, HM: [0.5, 0.45] };

let l = "\nconst vec2 RING[8] = vec2[8](\n  vec2(1.0, 0.0), vec2(0.7071, 0.7071), vec2(0.0, 1.0), vec2(-0.7071, 0.7071),\n  vec2(-1.0, 0.0), vec2(-0.7071, -0.7071), vec2(0.0, -1.0), vec2(0.7071, -0.7071)\n);\n// towards the light, on the page: it comes from the upper left\nconst vec2 TO_LIGHT = vec2(-0.62, -0.78);\nconst vec3 LIGHT = vec3(-0.44, -0.55, 0.71);\n", i = "\nfloat rag(vec2 m) {\n  float a = texture(uNoise, m * 0.75 / 256.0).r;\n  float b = texture(uNoise, m * 0.3 / 256.0 + 0.5).g;\n  return (a - 0.5) * 0.6 + (b - 0.5) * 0.5;\n}\n// Paper doesn't tear clean through: for a way back from the tear its face comes off with one\n// side and leaves the other pale and furry. This is how far back, 0 to 1 (of the 18 mask pixels\n// uTorn can tell), for the paper that stayed; the strip's face has what's left of it.\nfloat bare(vec2 m) {\n  float slow = texture(uNoise, m * 0.019 / 256.0 + 0.21).b;\n  float quick = texture(uNoise, m * 0.12 / 256.0 + 0.63).r;\n  return clamp((slow - 0.4) * 3.4, 0.0, 1.0) * (0.2 + 0.8 * quick * quick);\n}\n// the fur itself: fibres, lighter and darker\nfloat fur(vec2 m) {\n  return 0.35 + 0.65 * texture(uNoise, m * 0.6 / 256.0 + 0.7).a;\n}\n// how pale the paper is at a point whose torn-map reading is t, where it's bare for w of the way\nfloat pale(float t, float w, vec2 m) {\n  float edge = texture(uNoise, m * 0.42 / 256.0 + 0.3).g + 0.6 * texture(uNoise, m * 0.17 / 256.0 + 0.9).b - 0.8;\n  return smoothstep(0.0, 0.12, t - (1.0 - w) - edge * 0.34) * step(0.03, w);\n}\n", u = "\nuniform vec4 uView; // the middle of the gift on the canvas, and device pixels per gift width\nuniform vec2 uRes;\nuniform vec4 uPlace; // how far its middle is from where it lies (z towards the eye), and its size\nuniform float uEye; // how far off the eye is, in gift widths\nvec4 seen(vec3 p) {\n  vec3 q = p * uPlace.w + uPlace.xyz;\n  vec2 at = uView.xy + q.xy * (uEye / (uEye - q.z)) * uView.z;\n  return vec4(at.x / uRes.x * 2.0 - 1.0, 1.0 - at.y / uRes.y * 2.0, 0.0, 1.0);\n}\n", s = "#version 300 es\nin vec2 aPos;\nuniform vec2 uCard; // the gift in its own units: 1 wide, and its height\nout vec2 vUv;\n".concat(u, "\nvoid main() {\n  vUv = aPos;\n  gl_Position = seen(vec3((aPos - 0.5) * uCard, 0.0));\n}"), f = "#version 300 es\nprecision highp float;\nin vec2 vUv;\nuniform sampler2D uArt; // the paper, with whatever's stuck on it\nuniform sampler2D uUnder; // the book\nuniform sampler2D uOpen;\nuniform sampler2D uTorn;\nuniform sampler2D uNoise;\nuniform vec2 uMask; // the gift in mask pixels\nuniform vec2 uCard;\nuniform float uRadius;\nuniform float uMend; // 1, and down to 0 as the tears are taken back\nuniform float uClear; // 0, and up to 1 as the last of the paper goes\nuniform float uWrap; // how far the paper's been drawn back over the book, 0 to 1; below 0, not at all\nuniform float uShine; // a light passing over the book's cover: where it is, 0 to 1; below 0, none\nuniform float uDim;\nout vec4 o;\n".concat(l, "\n").concat(i, "\nfloat openAt(vec2 m) {\n  return texture(uOpen, m / uMask).a;\n}\nfloat around(vec2 m, float r) {\n  float a = 0.0;\n  for (int i = 0; i < 8; i++) a += openAt(m + RING[i] * r);\n  return a / 8.0;\n}\nvoid main() {\n  vec3 art = texture(uArt, vUv).rgb;\n  vec2 m = vUv * uMask;\n  // the book, kept with its transparency multiplied in\n  vec4 under = texture(uUnder, vUv);\n  if (uShine >= 0.0) {\n    float band = (vUv.x * 0.8 + vUv.y * uCard.y * 0.6) / (0.8 + uCard.y * 0.6);\n    float glow = exp(-pow((band - uShine) / 0.09, 2.0));\n    under.rgb += vec3(1.0, 0.98, 0.94) * glow * 0.2 * under.a;\n  }\n  vec4 col = vec4(art, 1.0);\n  float c = openAt(m);\n  float wide = around(m, 5.5);\n  if (c + wide > 0.002) {\n    vec4 t = texture(uTorn, vUv);\n    float torn = smoothstep(0.45, 0.9, t.r) * uMend;\n    float near = (around(m, 1.6) * 2.0 + c) / 3.0;\n    float e = mix(0.22, 0.1, torn);\n    float open = smoothstep(0.5 - e, 0.5 + e, near + rag(m) * torn);\n\n    // the paper that stayed, pale and furry where its face went with the strip\n    float fuzz = pale(t.r, bare(m), m) * uMend;\n    vec3 paper = mix(art, mix(art, vec3(1.0, 0.99, 0.97), 0.5 + 0.2 * fur(m)), fuzz * 0.9);\n    // and its torn edge stands a little proud of the book: lit towards the light, dark away\n    float rise = (openAt(m + TO_LIGHT * 2.2) - openAt(m - TO_LIGHT * 2.2)) * torn;\n    paper *= 1.0 + rise * 0.1;\n\n    // a torn edge throws its shadow on the book, away from the light\n    float shade = 0.0;\n    for (int i = 1; i <= 5; i++) {\n      vec2 q = m + TO_LIGHT * (float(i) * 2.6);\n      shade += (1.0 - openAt(q)) * smoothstep(0.0, 0.18, texture(uTorn, q / uMask).r) * (1.2 - float(i) * 0.14);\n    }\n    vec4 book = under;\n    book.rgb *= mix(vec3(1.0), vec3(0.5, 0.42, 0.4), clamp(shade * 0.2, 0.0, 1.0) * 0.7 * uMend * (1.0 - uClear));\n    col = mix(vec4(paper, 1.0), book, open);\n  }\n  // the last of the paper going\n  col = mix(col, under, uClear);\n  // the paper drawn back over the book: from the top left corner across, its edge leading\n  if (uWrap >= 0.0) {\n    float along = (vUv.x + vUv.y * uCard.y) / (1.0 + uCard.y);\n    float front = uWrap * 1.16 - 0.08;\n    float covered = 1.0 - smoothstep(front - 0.012, front + 0.012, along + rag(m) * 0.012);\n    // the edge of the sheet is lifted as it comes: lit along it, its shadow going before it\n    float lip = exp(-pow((along - front + 0.02) / 0.022, 2.0));\n    float thrown = (1.0 - covered) * exp(-max(along - front, 0.0) / 0.05) * 0.4;\n    vec4 still = vec4(col.rgb * (1.0 - thrown), col.a);\n    col = mix(still, vec4(art * (1.0 + lip * 0.12), 1.0), covered);\n  }\n  // the gift's round corners\n  vec2 p = (vUv - 0.5) * uCard;\n  vec2 q = abs(p) - (uCard * 0.5 - uRadius);\n  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;\n  float alpha = clamp(0.5 - d / max(fwidth(d), 1e-5), 0.0, 1.0);\n  o = col * alpha * uDim;\n}"), h = "#version 300 es\nin vec2 aPos;\nuniform vec2 uCard;\nuniform vec4 uBox; // where the picture lies, in gift widths from the gift's top left: x, y, w, h\nuniform vec2 uShift; // how far it's been drawn off, in gift widths\nuniform vec3 uTwist; // turned by this much (z), about this point (xy, gift widths from the top left)\nuniform float uGrow; // and this much bigger, about the same point\nout vec2 vUv;\n".concat(u, "\nvoid main() {\n  vUv = aPos;\n  vec2 at = uBox.xy + aPos * uBox.zw;\n  float c = cos(uTwist.z);\n  float s = sin(uTwist.z);\n  at = uTwist.xy + mat2(c, s, -s, c) * (at - uTwist.xy) * uGrow + uShift;\n  gl_Position = seen(vec3(at - uCard * 0.5, 0.0));\n}"), c = "#version 300 es\nin vec2 aGrid;\nuniform vec2 uCard;\nuniform vec2 uMask;\nuniform vec2 uOrigin;\nuniform vec2 uDir;\nuniform vec4 uSpan; // loose end, torn as far as, folded at, half its width\nuniform vec2 uCurve[4]; // each stretch of the turned-back part: how long, how tightly it turns\nuniform float uLean;\nuniform float uPass; // 2 for the shadow it throws, 4 for the shadow of its top layer on the one below\nuniform float uGap; // how far apart those two layers are\nuniform float uSeed;\nuniform vec2 uDrop;\nuniform vec2 uPivot;\nuniform float uSpin;\nout vec2 vM; // where this bit of paper came from, in mask pixels\nout vec2 vFlap;\nout float vTheta;\nout float vZ;\nout float vS;\nconst vec2 TO_LIGHT = vec2(-0.62, -0.78);\n".concat(u, "\n// a point s along the turned-back part: how far it's moved along the axis, how high, which way\n// it faces. fat makes the fold a little rounder or tighter\nvec3 curl(float s, float fat) {\n  if (s <= 0.0) return vec3(-s, 0.0, 0.0);\n  vec3 at = vec3(0.0);\n  float left = s;\n  for (int i = 0; i < 4; i++) {\n    float scale = i == 0 ? fat : 1.0;\n    float len = i == 3 ? left : min(left, uCurve[i].x * scale);\n    float k = uCurve[i].y / scale;\n    float th = at.z + k * len;\n    if (abs(k) < 1e-5) at.xy += len * vec2(-cos(at.z), sin(at.z));\n    else at.xy += vec2(-(sin(th) - sin(at.z)), cos(at.z) - cos(th)) / k;\n    at.z = th;\n    left -= len;\n    if (left <= 0.0) break;\n  }\n  return at;\n}\n\nvoid main() {\n  float fold = min(uSpan.z, uSpan.y);\n  float len = max(fold - uSpan.x, 0.0);\n  float arc = min(uCurve[0].x, len);\n  // most of the grid goes where the paper bends: a tenth on what's torn but lying flat, the\n  // fold, then the rest\n  float s;\n  if (aGrid.x < 0.1) s = -(uSpan.y - fold) * (1.0 - aGrid.x / 0.1);\n  else if (aGrid.x < 0.4) s = arc * (aGrid.x - 0.1) / 0.3;\n  else s = arc + (len - arc) * (aGrid.x - 0.4) / 0.6;\n  float u = fold - s;\n  float v = (aGrid.y * 2.0 - 1.0) * uSpan.w;\n  // a fold isn't ruled: it's a little rounder here and tighter there along it\n  float fat = 1.0 + 0.22 * sin(v * 0.071 + uSeed * 40.0) + 0.12 * sin(v * 0.19 + uSeed * 90.0);\n  vec3 c = curl(s, fat);\n  vec2 perp = vec2(-uDir.y, uDir.x);\n  vM = uOrigin + uDir * u + perp * v;\n  vec2 at = uOrigin + uDir * (fold + c.x) + perp * (v + uLean * max(s, 0.0));\n  float cs = cos(uSpin);\n  float sn = sin(uSpin);\n  at = uPivot + mat2(cs, sn, -sn, cs) * (at - uPivot) + uDrop;\n  float z = max(c.y, 0.0);\n  // its shadow falls away from the light, further the higher the paper is\n  if (uPass > 1.5 && uPass < 2.5) at -= TO_LIGHT * z * 0.62;\n  if (uPass > 3.5) at -= TO_LIGHT * uGap * 0.62;\n  vFlap = vec2(u, v);\n  vTheta = c.z;\n  vZ = z;\n  vS = s;\n  float k = 1.0 / uMask.x; // gift widths per mask pixel\n  // what's lifted stands off the gift, nearer the eye; a shadow lies on it\n  bool shadow = (uPass > 1.5 && uPass < 2.5) || uPass > 3.5;\n  gl_Position = seen(vec3(at * k - uCard * 0.5, shadow ? 0.0 : z * k));\n}"), d = "#version 300 es\nprecision highp float;\nin vec2 vM;\nin vec2 vFlap;\nin float vTheta;\nin float vZ;\nin float vS;\nuniform sampler2D uArt;\nuniform sampler2D uPiece; // a: the paper this strip took\nuniform sampler2D uTorn;\nuniform sampler2D uNoise;\nuniform vec2 uMask;\nuniform vec4 uBox; // where uPiece sits on the gift, in mask pixels\nuniform vec2 uDir;\nuniform vec3 uBack; // the paper's other side\n// which layer of it to draw: 0 its face, before the fold; 1 its underside; 2 the shadow it\n// throws; 3 its face again, where a long one has gone over on itself; 4 the shadow of that on\n// the underside below it\nuniform float uPass;\nuniform float uMend;\nuniform float uSeed; // each strip is creased its own way\nuniform float uWide; // half its width\nuniform float uRoll; // the radius of its fold\nuniform float uOver; // how far along it goes over on itself\nuniform float uFade; // 1, and down to 0 as one that's been thrown aside goes\nuniform float uUp; // how far a strip that's been thrown aside has turned face up, 0 to 1\nuniform float uDim;\nout vec4 o;\n".concat(l, "\n").concat(i, "\nfloat pieceAt(vec2 m) {\n  vec2 uv = (m - uBox.xy) / uBox.zw;\n  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;\n  return texture(uPiece, uv).a;\n}\nfloat around(vec2 m, float r) {\n  float a = 0.0;\n  for (int i = 0; i < 8; i++) a += pieceAt(m + RING[i] * r);\n  return a / 8.0;\n}\nvoid main() {\n  float c = pieceAt(vM);\n  vec3 n = vec3(uDir * sin(vTheta), cos(vTheta));\n  bool under = n.z < 0.0;\n  float layer = under ? 1.0 : (vS > uOver ? 3.0 : 0.0);\n  if (uPass > 1.5 && uPass < 2.5) {\n    // the shadow of what's lifted, softer and fainter the higher it is. It's gathered in a\n    // picture of its own, the darkest of its layers at each point, so that where the strip lies\n    // over itself its shadow is no darker\n    float r = min(3.5 + vZ * 0.09, 10.0);\n    float soft = (around(vM, r) * 3.0 + around(vM + 0.4, r * 0.5) * 2.0 + c) / 6.0;\n    o = vec4(soft * smoothstep(1.0, 13.0, vZ) * 0.42 / (1.0 + vZ * 0.01) * uFade);\n    return;\n  }\n  if (uPass > 3.5) {\n    // and where a long one has gone over on itself, the shadow of the part on top\n    if (layer < 2.5) discard;\n    float a = (around(vM, 5.0) * 2.0 + c) / 3.0 * 0.3 * uDim * uFade;\n    o = vec4(vec3(0.17, 0.07, 0.05) * a, a);\n    return;\n  }\n  if (abs(layer - uPass) > 0.5) discard;\n  if (under) n = -n;\n\n  float t = texture(uTorn, vM / uMask).r;\n  float torn = smoothstep(0.45, 0.9, t) * uMend;\n  float near = (around(vM, 1.6) * 2.0 + c) / 3.0;\n  float e = mix(0.22, 0.1, torn);\n  float cover = smoothstep(0.5 - e, 0.5 + e, near + rag(vM) * torn);\n  if (cover < 0.004) discard;\n  vec2 uv = vM / uMask;\n  vec3 col;\n  if (under) {\n    // the paper from behind: its other side's colour, flat and matt, a little of the print\n    // showing through, and furry here and there along its torn edges\n    vec3 through = textureLod(uArt, uv, 4.0).rgb;\n    float tooth = dot(texture(uArt, uv).rgb, vec3(0.333)) / max(dot(textureLod(uArt, uv, 3.0).rgb, vec3(0.333)), 0.05);\n    col = mix(uBack, through, 0.16) * clamp(tooth, 0.94, 1.06);\n    float fuzz = pale(t, bare(vM + 91.0) * 0.8, vM) * uMend;\n    col = mix(col, mix(col, vec3(1.0, 0.99, 0.97), 0.3 + 0.3 * fur(vM)), fuzz * 0.8);\n    // (thrown aside, it may have come down face up)\n    col = mix(col, texture(uArt, uv).rgb, uUp);\n  } else {\n    // its face lost its skin to the paper that stayed in a few places of its own\n    col = texture(uArt, uv).rgb;\n    float fuzz = pale(t, bare(vM + 37.0) * 0.6, vM) * uMend;\n    col = mix(col, mix(col, vec3(1.0, 0.99, 0.97), 0.4 + 0.25 * fur(vM)), fuzz * 0.85);\n  }\n\n  // Lit from the upper left. Paper is matt, so the light only falls off gently round a curve;\n  // but once it's been pulled about it cups a little from side to side, and keeps a crease\n  // across it wherever it was bent\n  float lift = smoothstep(0.0, 7.0, vZ);\n  float slow = texture(uNoise, vec2((vS - vFlap.y * 0.18) / 70.0 / 256.0 + uSeed * 1.7, 0.4 + uSeed)).g - 0.5;\n  float cup = texture(uNoise, vec2(vFlap.y / 70.0 / 256.0 + uSeed * 2.3, 0.8)).b - 0.5;\n  vec2 across = vec2(-uDir.y, uDir.x);\n  n.xy += (uDir * slow * 0.3 + across * (cup * 0.3 + vFlap.y / uWide * 0.16)) * lift;\n  n = normalize(n);\n  float lit = dot(n, LIGHT) / LIGHT.z;\n  col *= clamp(mix(1.0, lit, 0.55), 0.76, 1.07);\n  float bent = texture(uNoise, vec2((vS + vFlap.y * 0.27) / 38.0 / 256.0 + uSeed, uSeed * 3.1 + vFlap.y / 240.0 / 256.0)).r;\n  col *= 1.0 - 0.08 * lift * (1.0 - smoothstep(0.0, 0.024, abs(bent - 0.5)));\n  col *= 1.0 + 0.03 * lift * (1.0 - smoothstep(0.0, 0.03, abs(bent - 0.455)));\n  // what's turned away from the eye is in its own shade, and so is the inside of the fold\n  col *= mix(0.84, 1.0, smoothstep(0.0, 0.7, abs(n.z)));\n  if (under) col *= mix(0.9, 1.0, smoothstep(0.0, 26.0, vS - uRoll * 1.4));\n  o = vec4(col * cover, cover) * uDim * uFade;\n}"), p = "#version 300 es\nin vec3 aCenter;\nin vec3 aSide;\nin vec3 aTan;\nin vec4 aUV; // how far along (in its own widths), which edge (-1 or 1), how much light reaches it, how much shadow it throws\nuniform vec2 uCard;\nuniform float uPass; // 0 the ribbon, 1 the shadow it throws\nuniform vec2 uShift; // how far it's been drawn off, in gift widths\nuniform vec3 uTwist; // turned by this much (z), about this point (xy)\nuniform float uGrow; // and this much bigger, about the same point\nuniform float uThin; // the least of its width that's ever seen: its own thickness, edge on\nuniform float uKind; // what it's made of (see the fragment shader)\nuniform vec3 uSoft; // its shadow: how soft where it touches, how much softer for its height, how far it falls for its height\nout vec3 vT;\nout vec3 vB;\nout vec3 vUV;\nout vec4 vShade; // for its shadow: how far from its middle, half its width, how soft, how deep\nconst vec2 TO_LIGHT = vec2(-0.62, -0.78);\n".concat(u, "\nvoid main() {\n  float cs = cos(uTwist.z);\n  float sn = sin(uTwist.z);\n  mat2 spin = mat2(cs, sn, -sn, cs);\n  vec3 c = aCenter;\n  vec3 side = aSide * uGrow;\n  vec3 t = aTan;\n  c.xy = uTwist.xy + spin * (c.xy - uTwist.xy) * uGrow + uShift;\n  c.z *= uGrow;\n  side.xy = spin * side.xy;\n  t.xy = spin * t.xy;\n  // across it, on the page\n  float run = length(t.xy);\n  vec2 perp = run > 1e-4 ? vec2(-t.y, t.x) / run : normalize(side.xy + vec2(1e-5, 0.0));\n  float wide = length(side.xy);\n  float way = dot(side.xy, perp) < 0.0 ? -1.0 : 1.0;\n  vT = t;\n  vB = side;\n  vUV = aUV.xyz;\n  // (how near a loose end it is goes with it, for a cord's fraying)\n  vShade = vec4(0.0, 0.0, 0.0, aUV.w);\n  if (uPass < 0.5) {\n    vec3 p = c + side * aUV.y;\n    if (wide < uThin) p.xy = c.xy + perp * way * uThin * aUV.y;\n    gl_Position = seen(vec3(p.xy - uCard * 0.5, p.z));\n  } else {\n    float z = max(c.z, 0.0);\n    // (it's jute's cord that throws a shadow, not the hairs to each side of it)\n    float reach = max(wide * (uKind > 2.5 ? 0.55 : 1.0), uThin);\n    float soft = uSoft.x + z * uSoft.y;\n    vec2 at = c.xy - TO_LIGHT * z * uSoft.z + perp * way * (reach + soft) * aUV.y;\n    vShade = vec4((reach + soft) * aUV.y, reach, soft, aUV.w / (1.0 + z * 24.0));\n    gl_Position = seen(vec3(at - uCard * 0.5, 0.0));\n  }\n}"), m = { r: 13, wrap: 2.5, bend: 28e-4 }, v = 2 * Math.PI, g = [0.15, -0.21, 0.08, -0.17, 0.25], w = [[0.05, 0.03], [-0.08, 0.05], [0.075, -0.05], [-0.055, 0.065], [0.09, -0.02]], b = [0.93, 1, 0.89, 1.04, 0.96], x = (e2) => 0.22 + 7 * e2 % 5 * 0.07 / 4, y = [1, 0.93, 0.97, 0.9, 0.95], M = Math.PI / 2, T = 2.6 * 2.6, k = (e2, t2, n2) => Math.min(n2, Math.max(t2, e2)), R = (e2, t2, n2) => {
  let a2 = k((n2 - e2) / (t2 - e2), 0, 1);
  return a2 * a2 * (3 - 2 * a2);
}, S = (e2) => e2 < 0.5 ? 2 * e2 * e2 : 1 - Math.pow(-2 * e2 + 2, 2) / 2, E = (e2) => 1 - Math.pow(1 - e2, 3), P = (e2, t2, n2) => e2 + (t2 - e2) * n2;
function A(e2) {
  let t2 = e2 >>> 0;
  return () => {
    let e3 = t2 = t2 + 1831565813 >>> 0;
    return e3 = Math.imul(e3 ^ e3 >>> 15, 1 | e3), (((e3 ^= e3 + Math.imul(e3 ^ e3 >>> 7, 61 | e3)) ^ e3 >>> 14) >>> 0) / 4294967296;
  };
}
function C(e2) {
  let t2 = Array.from({ length: 64 }, () => 2 * e2() - 1);
  return (e3) => {
    let n2 = Math.floor(e3), a2 = e3 - n2, o2 = t2[(n2 % 64 + 64) % 64];
    return o2 + (t2[((n2 + 1) % 64 + 64) % 64] - o2) * a2 * a2 * (3 - 2 * a2);
  };
}
function I(e2, t2) {
  if (e2 <= 0) return [-e2, 0, 0];
  let [n2, a2, o2] = [0, 0, 0], r2 = e2;
  for (let e3 = 0; e3 < t2.length && r2 > 0; e3++) {
    let l2 = e3 === t2.length - 1 ? r2 : Math.min(r2, t2[e3][0]), i2 = t2[e3][1], u2 = o2 + i2 * l2;
    1e-5 > Math.abs(i2) ? (n2 -= l2 * Math.cos(o2), a2 += l2 * Math.sin(o2)) : (n2 -= (Math.sin(u2) - Math.sin(o2)) / i2, a2 += (Math.cos(o2) - Math.cos(u2)) / i2), o2 = u2, r2 -= l2;
  }
  return [n2, a2, o2];
}
function z(e2, t2, n2, a2) {
  let o2 = e2.createProgram();
  for (let [r3, l3] of ([].concat(a2).forEach((t3, n3) => e2.bindAttribLocation(o2, n3, t3)), [[e2.VERTEX_SHADER, t2], [e2.FRAGMENT_SHADER, n2]])) {
    let t3 = e2.createShader(r3);
    if (e2.shaderSource(t3, l3), e2.compileShader(t3), !e2.getShaderParameter(t3, e2.COMPILE_STATUS)) throw Error(e2.getShaderInfoLog(t3));
    e2.attachShader(o2, t3), e2.deleteShader(t3);
  }
  if (e2.linkProgram(o2), !e2.getProgramParameter(o2, e2.LINK_STATUS)) throw Error(e2.getProgramInfoLog(o2));
  let r2 = {}, l2 = e2.getProgramParameter(o2, e2.ACTIVE_UNIFORMS);
  for (let t3 = 0; t3 < l2; t3++) {
    let n3 = e2.getActiveUniform(o2, t3).name;
    r2[n3.replace("[0]", "")] = e2.getUniformLocation(o2, n3);
  }
  return { p: o2, u: r2 };
}
function _(e2, t2) {
  let n2 = arguments.length > 2 && void 0 !== arguments[2] && arguments[2], a2 = document.createElement("canvas");
  return a2.width = e2, a2.height = t2, { canvas: a2, ctx: a2.getContext("2d", n2 ? { willReadFrequently: true } : void 0) };
}

export function createStage(e4, t3, n3) {
        var a2, o2;
        let l3, { onState: i3, onRip: u3, onLet: L3, onMend: U2, onFail: F2, onArrange: D2, onPick: N2, onLook: G2, modeOf: B2 } = n3, O2 = document.createElement("canvas");
        O2.className = "gift-canvas", O2.setAttribute("role", "img"), e4.appendChild(O2);
        let W2 = O2.getContext("webgl2", { antialias: false, alpha: true, premultipliedAlpha: true });
        try {
          if (!W2) throw Error("no webgl2");
          l3 = { card: z(W2, s, f, "aPos"), layer: z(W2, h, "#version 300 es\nprecision highp float;\nin vec2 vUv;\nuniform sampler2D uLayer; // kept with its transparency multiplied in\nuniform float uFade;\nuniform float uFlip; // 1 for a picture the stage drew itself, which is kept bottom row first\nout vec4 o;\nvoid main() {\n  o = texture(uLayer, vec2(vUv.x, uFlip > 0.5 ? 1.0 - vUv.y : vUv.y)) * uFade;\n}", "aPos"), ribbon: z(W2, p, "#version 300 es\nprecision highp float;\nin vec3 vT;\nin vec3 vB;\nin vec3 vUV;\nin vec4 vShade;\nuniform sampler2D uNoise;\nuniform float uPass;\nuniform float uKind; // 0 satin, 1 woven check, 2 cotton twine, 3 jute\nuniform vec3 uColor;\nuniform vec3 uAnd; // a check's or a twine's second colour\nuniform float uDepth; // how dark its shadow is\nuniform float uFade;\nout vec4 o;\nconst vec3 LIGHT = vec3(-0.44, -0.55, 0.71);\n// a smooth wavering along x, a different one for each row\nfloat wave(float x, float row) {\n  float i = floor(x);\n  float f = fract(x);\n  f = f * f * (3.0 - 2.0 * f);\n  float a = texture(uNoise, vec2((i + 0.5) / 256.0, row)).r;\n  float b = texture(uNoise, vec2((i + 1.5) / 256.0, row)).r;\n  return mix(a, b, f) - 0.5;\n}\n// 1 for half of every 1 along x, 0 for the other half, with soft edges\nfloat stripe(float x) {\n  float w = fwidth(x) * 1.2;\n  return 1.0 - smoothstep(0.25 - w, 0.25 + w, abs(fract(x) - 0.5));\n}\nvoid main() {\n  if (uPass > 0.5) {\n    float a = (1.0 - smoothstep(vShade.y - vShade.z, vShade.y + vShade.z, abs(vShade.x))) * vShade.w * uDepth * uFade;\n    o = vec4(a);\n    return;\n  }\n  float u = vUV.x;\n  float v = vUV.y;\n  float edge = clamp((1.0 - abs(v)) / max(fwidth(v), 1e-4), 0.0, 1.0);\n  if (edge < 0.004) discard;\n  vec3 T = normalize(vT);\n  vec3 B = normalize(vB);\n  vec3 N = normalize(cross(T, B));\n  // (the side of it that's seen: its other side, where it's turned over)\n  float inner = N.z < 0.0 ? 1.0 : 0.0;\n  if (N.z < 0.0) N = -N;\n  vec3 L = normalize(LIGHT);\n  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));\n  vec3 col;\n  if (uKind < 0.5) {\n    // Satin. It's never quite flat: it rises and dips along its length and cups a little across,\n    // and its sheen goes with that\n    float slow = wave(u * 0.27, 0.13) + 0.5 * wave(u * 0.61 + 5.0, 0.83);\n    float quick = wave(u * 1.7 + 3.0, 0.57);\n    float cup = wave(u * 0.9 + 7.0, 0.31);\n    vec3 Tn = normalize(T + N * (slow * 0.2 + quick * 0.05));\n    vec3 Nn = normalize(cross(Tn, B));\n    if (dot(Nn, N) < 0.0) Nn = -Nn;\n    // (and it has an edge: woven a little thicker, it rounds over at each side; and where the\n    // knot draws it in it's gathered in folds along its length, deepest at the knot)\n    float gather = clamp((1.0 - vUV.z) * 3.2, 0.0, 1.0);\n    float folds = sin(v * 6.3 + wave(u * 0.21 + 2.0, 0.71) * 5.0) + 0.5 * sin(v * 13.0 + 1.7);\n    Nn = normalize(Nn + B * (v * 0.09 + cup * 0.1 + sign(v) * 0.5 * smoothstep(0.88, 1.0, abs(v)) + folds * 0.3 * gather));\n    float nl = dot(Nn, L);\n    float wrap = clamp(nl * 0.6 + 0.4, 0.0, 1.0);\n    float th = dot(Tn, H);\n    float sheen = sqrt(max(0.0, 1.0 - th * th));\n    // the threads along it throw a narrow bright band and a broad soft one; the threads across\n    // it, mostly hidden, a faint one of their own\n    float bh = dot(B, H);\n    float weft = pow(sqrt(max(0.0, 1.0 - bh * bh)), 24.0);\n    float shine = pow(sheen, 70.0) * 0.3 + pow(sheen, 9.0) * 0.08 + weft * 0.04;\n    col = uColor * (0.45 + 0.52 * wrap) + mix(uColor, vec3(1.0), 0.6) * shine * smoothstep(-0.15, 0.45, nl);\n    // its woven edge: a thread's width a shade deeper, just in from each side\n    col *= 1.0 - 0.06 * smoothstep(0.82, 0.9, abs(v));\n    col *= 1.0 - 0.1 * (1.0 - smoothstep(0.0, 0.03, abs(abs(v) - 0.86)));\n    col *= mix(1.0, 0.8, inner);\n  } else if (uKind < 1.5) {\n    // Gingham: five checks across, the same along. Where two coloured threads cross it's the\n    // full colour, where one crosses white it's half\n    float along = stripe(u * 2.5 + 0.25);\n    float across = stripe((v * 0.5 + 0.5) * 2.5 + 0.25);\n    col = mix(uAnd, uColor, (along + across) * 0.5);\n    // (gathered in folds where the knot draws it in)\n    float gather = clamp((1.0 - vUV.z) * 3.2, 0.0, 1.0);\n    float folds = sin(v * 6.3 + wave(u * 0.21 + 2.0, 0.71) * 5.0) + 0.5 * sin(v * 13.0 + 1.7);\n    float nl = dot(normalize(N + B * (v * 0.06 + folds * 0.26 * gather)), L);\n    float wrap = clamp(nl * 0.6 + 0.4, 0.0, 1.0);\n    // the weave shows as a fine grain\n    float grain = texture(uNoise, vec2(u * 0.31, v * 0.21 + 0.4)).g - 0.5;\n    col *= (0.5 + 0.56 * wrap) * (1.0 + grain * 0.07);\n    col *= 1.0 - 0.08 * smoothstep(0.86, 0.96, abs(v));\n    col *= mix(1.0, 0.82, inner);\n  } else {\n    // Twine: round, so lit round. Its two strands wind along it, each as long as the cord is\n    // wide and slanting across it, and it's narrower at the groove between one and the next.\n    // Jute takes up only the middle of its strip: what's to each side is where its hairs are.\n    bool jute = uKind > 2.5;\n    float core = jute ? 0.55 : 1.0;\n    float w = v / core;\n    float uc = u / core;\n    float wind = jute ? uc * 0.64 + w * 0.21 : uc * 0.5 + w * 0.25;\n    // (0 along the middle of a strand, 1 in the groove)\n    float groove = smoothstep(0.5, 1.0, abs(fract(wind * 2.0 + 0.5) - 0.5) * 2.0);\n    float rough = jute ? (texture(uNoise, vec2(uc * 0.021, 0.61)).r - 0.5) * 0.2 : 0.0;\n    float rim = 1.0 - 0.11 * groove + rough;\n    float inside = clamp((rim - abs(w)) / max(fwidth(w), 1e-4), 0.0, 1.0);\n    float a = clamp(w / rim, -1.0, 1.0) * 1.3;\n    vec3 Nr = normalize(N * cos(a) + B * sin(a));\n    float nl = dot(Nr, L);\n    float lit = (0.42 + 0.64 * clamp(nl * 0.6 + 0.4, 0.0, 1.0)) * (1.0 - 0.26 * groove);\n    // its fibres lie along each strand\n    float fibre = texture(uNoise, vec2(wind * 0.12, w * 0.011 + 0.3)).g - 0.5;\n    float cover = inside;\n    if (jute) {\n      col = mix(uColor, uAnd, clamp(0.18 * stripe(wind) + 0.3 + fibre * 1.0, 0.0, 1.0)) * lit;\n      // the hairs that stand off it: fine, lying this way and that along it, fewer further out\n      float h1 = texture(uNoise, vec2((uc + w * 0.4) * 0.0045, (w - uc * 0.4) * 0.036)).r;\n      float h2 = texture(uNoise, vec2((uc - w * 0.3) * 0.0045 + 0.37, (w + uc * 0.3) * 0.036 + 0.21)).b;\n      float hair = smoothstep(0.63, 0.72, max(h1, h2)) * (1.0 - smoothstep(0.9, 1.78, abs(w))) * 0.86;\n      cover = max(inside, hair);\n      col = mix(mix(uColor, vec3(1.0), 0.12) * 0.96, col, inside);\n    } else {\n      col = mix(uColor, uAnd, stripe(wind)) * lit * (1.0 + fibre * 0.14);\n    }\n    // a loose end has come apart: each fibre of it stops where it stops\n    float fray = 1.0 - vShade.w;\n    if (fray > 0.001) {\n      float stops = texture(uNoise, vec2(v * 0.045 + 0.13, 0.77)).r;\n      cover *= 1.0 - smoothstep(stops * 0.85, stops * 0.85 + 0.14, fray);\n    }\n    edge *= cover;\n  }\n  col *= vUV.z;\n  o = vec4(col * edge, edge) * uFade;\n}", ["aCenter", "aSide", "aTan", "aUV"]), box: z(W2, "#version 300 es\nin vec2 aPos;\nuniform vec4 uView; // the middle of where the gift in hand lies, on the canvas, and pixels per gift width\nuniform vec2 uRes;\nuniform float uEye;\nuniform vec3 uCorner; // one corner of the face, in gift widths from there (z towards the eye)\nuniform vec3 uAcross; // from that corner, along the face\nuniform vec3 uDown; // and down it\nout vec2 vAt;\nvoid main() {\n  vAt = aPos;\n  vec3 q = uCorner + aPos.x * uAcross + aPos.y * uDown;\n  vec2 at = uView.xy + q.xy * (uEye / (uEye - q.z)) * uView.z;\n  gl_Position = vec4(at.x / uRes.x * 2.0 - 1.0, 1.0 - at.y / uRes.y * 2.0, 0.0, 1.0);\n}", "#version 300 es\nprecision highp float;\nin vec2 vAt;\nuniform sampler2D uFace; // kept with its transparency multiplied in\nuniform vec2 uFrom; // the part of the picture that's on this face: where its corner is,\nuniform vec2 uAlong; // the way along it,\nuniform vec2 uOver; // and the way down it\nuniform float uFlip; // 1 for a picture the stage drew itself, which is kept bottom row first\nuniform float uKind; // 0 a picture; 1 the side of a bare book; 2 the stack's shadow on the table\nuniform vec3 uLit; // how bright the light leaves it; how much darker towards its foot; how dark just under its head. (For a shadow: how dark, and how far out it's fully that)\nuniform float uFade;\nout vec4 o;\nvoid main() {\n  if (uKind > 1.5) {\n    vec2 c = abs(vAt - 0.5) * 2.0;\n    float core = uLit.y > 0.0 ? uLit.y : 0.42;\n    float a = (1.0 - smoothstep(core, 1.0, c.x)) * (1.0 - smoothstep(core, 1.0, c.y)) * uLit.x * uFade;\n    o = vec4(vec3(0.235, 0.188, 0.14) * a, a);\n    return;\n  }\n  vec2 uv = uFrom + vAt.x * uAlong + vAt.y * uOver;\n  if (uFlip > 0.5) uv.y = 1.0 - uv.y;\n  vec4 col = texture(uFace, uv);\n  if (uKind > 0.5) {\n    // a bare book from the side: its boards at the top and the foot, in its cover's colour, and\n    // the edges of its pages between them\n    float pages = smoothstep(0.06, 0.1, vAt.y) * (1.0 - smoothstep(0.9, 0.94, vAt.y));\n    vec3 leaves = vec3(0.95, 0.92, 0.85) * (0.93 + 0.07 * sin(vAt.y * 150.0)) * (0.96 + 0.04 * sin(vAt.x * 37.0));\n    col = vec4(mix(col.rgb / max(col.a, 0.05) * 0.86, leaves, pages), 1.0);\n  }\n  // in shade just under the edge of what's on top of it, and a little darker towards its foot\n  float shade = uLit.x * (1.0 - uLit.y * vAt.y) * (1.0 - uLit.z * (1.0 - smoothstep(0.0, 0.3, vAt.y)));\n  o = vec4(col.rgb * shade, col.a) * uFade;\n}", "aPos"), flap: z(W2, c, d, "aGrid"), shade: z(W2, "#version 300 es\nin vec2 aPos;\nout vec2 vUv;\nvoid main() {\n  vUv = aPos;\n  gl_Position = vec4(aPos * 2.0 - 1.0, 0.0, 1.0);\n}", "#version 300 es\nprecision highp float;\nin vec2 vUv;\nuniform sampler2D uShade;\nuniform float uDim;\nout vec4 o;\nvoid main() {\n  float a = texture(uShade, vUv).a * uDim;\n  o = vec4(vec3(0.17, 0.07, 0.05) * a, a);\n}", "aPos"), ground: z(W2, "#version 300 es\nin vec2 aPos;\nuniform vec4 uView;\nuniform vec2 uRes;\nuniform vec2 uCard;\nuniform float uGrow; // how large the gift is seen\nuniform vec2 uShift; // where its middle is from where the gift in hand lies, in gift widths\nuniform float uSpin; // how it's turned on the page\nout vec2 vAt; // the gift's own widths from its middle\nvoid main() {\n  vAt = (aPos - 0.5) * uCard * 2.2;\n  float c = cos(uSpin);\n  float s = sin(uSpin);\n  vec2 at = uView.xy + (mat2(c, s, -s, c) * vAt * uGrow + uShift) * uView.z;\n  gl_Position = vec4(at.x / uRes.x * 2.0 - 1.0, 1.0 - at.y / uRes.y * 2.0, 0.0, 1.0);\n}", "#version 300 es\nprecision highp float;\nin vec2 vAt;\nuniform vec2 uCard;\nuniform float uRadius;\nuniform float uOff; // 0 lying on the page, 1 picked up off it\nuniform float uSpin;\nuniform float uDim;\nout vec4 o;\nfloat box(vec2 p, vec2 size, float r) {\n  vec2 q = abs(p) - (size - r);\n  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;\n}\n// the way a shadow falls on the page (down and a little right), as the turned gift sees it\nvec2 fall(vec2 d) {\n  float c = cos(uSpin);\n  float s = sin(uSpin);\n  return vec2(c * d.x + s * d.y, c * d.y - s * d.x);\n}\nvoid main() {\n  vec2 size = uCard * 0.5;\n  float r = uRadius;\n  float far = 1.0 + uOff * 0.9;\n  float touch = 0.2 * (1.0 - uOff * 0.7) * (1.0 - smoothstep(-0.004, 0.009, box(vAt, size, r)));\n  float near = 0.26 * (1.0 - smoothstep(-0.05 * far, 0.05 * far, box(vAt - fall(vec2(0.008, 0.026)) * far, size, r) + 0.02));\n  float wide = 0.22 * (1.0 - smoothstep(-0.1, 0.1 * far, box(vAt - fall(vec2(0.014, 0.056)) * far, size, r) + 0.04));\n  float a = (1.0 - (1.0 - touch) * (1.0 - near) * (1.0 - wide)) * uDim;\n  o = vec4(vec3(0.235, 0.188, 0.14) * a, a);\n}", "aPos") };
        } catch (e10) {
          return console.error(e10), O2.remove(), null == F2 || F2(), null;
        }
        let H = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        W2.disable(W2.DEPTH_TEST), W2.enable(W2.BLEND), W2.blendFunc(W2.ONE, W2.ONE_MINUS_SRC_ALPHA);
        let q = W2.createVertexArray();
        W2.bindVertexArray(q), W2.bindBuffer(W2.ARRAY_BUFFER, W2.createBuffer()), W2.bufferData(W2.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), W2.STATIC_DRAW), W2.enableVertexAttribArray(0), W2.vertexAttribPointer(0, 2, W2.FLOAT, false, 0, 0);
        let X = W2.createVertexArray();
        W2.bindVertexArray(X);
        let V = new Float32Array(1430);
        for (let e10 = 0, t4 = 0; e10 <= 10; e10++) for (let n4 = 0; n4 <= 64; n4++) V[t4++] = n4 / 64, V[t4++] = e10 / 10;
        let Y = new Uint16Array(3840);
        for (let e10 = 0, t4 = 0; e10 < 10; e10++) for (let n4 = 0; n4 < 64; n4++) {
          let a3 = 65 * e10 + n4, o3 = a3 + 64 + 1;
          Y.set([a3, a3 + 1, o3, o3, a3 + 1, o3 + 1], t4), t4 += 6;
        }
        W2.bindBuffer(W2.ARRAY_BUFFER, W2.createBuffer()), W2.bufferData(W2.ARRAY_BUFFER, V, W2.STATIC_DRAW), W2.enableVertexAttribArray(0), W2.vertexAttribPointer(0, 2, W2.FLOAT, false, 0, 0), W2.bindBuffer(W2.ELEMENT_ARRAY_BUFFER, W2.createBuffer()), W2.bufferData(W2.ELEMENT_ARRAY_BUFFER, Y, W2.STATIC_DRAW), W2.bindVertexArray(null);
        let j = W2.createVertexArray(), Q = W2.createBuffer();
        for (let [e10, [t4, n4]] of (W2.bindVertexArray(j), W2.bindBuffer(W2.ARRAY_BUFFER, Q), [[0, 3], [3, 3], [6, 3], [9, 4]].entries())) W2.enableVertexAttribArray(e10), W2.vertexAttribPointer(e10, n4, W2.FLOAT, false, 4 * r.HE, 4 * t4);
        W2.bindVertexArray(null);
        let K = (e10, t4, n4) => {
          W2.bindTexture(W2.TEXTURE_2D, e10), W2.pixelStorei(W2.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!n4), W2.texImage2D(W2.TEXTURE_2D, 0, W2.RGBA, W2.RGBA, W2.UNSIGNED_BYTE, t4), W2.pixelStorei(W2.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        }, Z = W2.getExtension("EXT_texture_filter_anisotropic"), J = function(e10) {
          let { mips: t4 = false, repeat: n4 = false, premultiplied: a3 = false } = arguments.length > 1 && void 0 !== arguments[1] ? arguments[1] : {}, o3 = W2.createTexture();
          K(o3, e10, a3);
          let r2 = n4 ? W2.REPEAT : W2.CLAMP_TO_EDGE;
          return W2.texParameteri(W2.TEXTURE_2D, W2.TEXTURE_WRAP_S, r2), W2.texParameteri(W2.TEXTURE_2D, W2.TEXTURE_WRAP_T, r2), W2.texParameteri(W2.TEXTURE_2D, W2.TEXTURE_MAG_FILTER, W2.LINEAR), W2.texParameteri(W2.TEXTURE_2D, W2.TEXTURE_MIN_FILTER, t4 ? W2.LINEAR_MIPMAP_LINEAR : W2.LINEAR), t4 && (W2.generateMipmap(W2.TEXTURE_2D), Z && W2.texParameterf(W2.TEXTURE_2D, Z.TEXTURE_MAX_ANISOTROPY_EXT, 4)), o3;
        }, $ = function(e10, t4) {
          let { mips: n4 = false, premultiplied: a3 = false } = arguments.length > 2 && void 0 !== arguments[2] ? arguments[2] : {};
          K(e10, t4, a3), n4 && W2.generateMipmap(W2.TEXTURE_2D);
        }, ee = _(256, 256);
        {
          let e10 = ee.ctx.createImageData(256, 256), t4 = A(7);
          for (let n4 = 0; n4 < e10.data.length; n4++) e10.data[n4] = 256 * t4();
          ee.ctx.putImageData(e10, 0, 0);
        }
        let et = J(ee.ctx.getImageData(0, 0, 256, 256), { repeat: true }), en = J(new ImageData(1, 1)), ea = { tex: W2.createTexture(), fbo: W2.createFramebuffer(), w: 0, h: 0 };
        for (let [e10, t4] of (W2.bindTexture(W2.TEXTURE_2D, ea.tex), [[W2.TEXTURE_WRAP_S, W2.CLAMP_TO_EDGE], [W2.TEXTURE_WRAP_T, W2.CLAMP_TO_EDGE], [W2.TEXTURE_MAG_FILTER, W2.LINEAR], [W2.TEXTURE_MIN_FILTER, W2.LINEAR]])) W2.texParameteri(W2.TEXTURE_2D, e10, t4);
        let eo = { dpr: 1, w: 1, h: 1, x: 0, y: 0, wide: 1, left: 0, top: 0, css: 1, tall: 1.5, room: 1.6 }, er = null, el = [], ei = null, eu = null, es = null, ef = 0, eh = null, ec = false, ed = false, ep = { x: 0, to: 0 }, em = -1, ev = { t: 1, to: 1, first: "R", pull: null, way: [0.6, 0.8], pop: 0, nudge: 0, drawn: "", layers: [] }, eg = /* @__PURE__ */ new Map(), ew = [], eb = { on: false, coming: false }, ex = { x: 0, to: 0 }, ey = /* @__PURE__ */ new Map(), eM = 0, eT = null, ek = window.matchMedia("(hover: hover)").matches, eR = null, eS = { x: 0, y: 0, tx: 0, ty: 0 }, eE = (e10) => {
          e10 !== eR && (eR = e10, null == G2 || G2(e10), tx());
        }, eP = null, eA = 1, eC = 0, eI = 0, ez = 0, e_ = false, eL = { ready: false, tied: false, torn: false, open: false, pulling: false }, eU = (e10) => {
          let t4 = { ...eL, ...e10 };
          Object.keys(t4).every((e11) => t4[e11] === eL[e11]) || (eL = t4, null == i3 || i3(eL));
        }, eF = () => !!(null == er ? void 0 : er.ribbon) && ev.t < 0.999;
        function eD(e10) {
          W2.deleteTexture(e10.tex);
        }
        function eN(e10) {
          for (let t4 of Object.values(e10.tex)) t4 && W2.deleteTexture(t4);
        }
        function eG(e10) {
          let t4 = (e10.clientX - eo.left) / eo.css, n4 = (e10.clientY - eo.top) / (eo.css * er.tall);
          return { x: t4 * er.W, y: n4 * er.H, u: t4, v: n4, on: t4 >= 0 && t4 <= 1 && n4 >= 0 && n4 <= 1 };
        }
        let eB = () => (o2 = er).openData || (o2.openData = er.open.ctx.getImageData(0, 0, er.W, er.H).data), eO = (e10, t4) => e10 >= 0 && t4 >= 0 && e10 < er.W && t4 < er.H, eW = (e10, t4) => eO(e10, t4) && eB()[((0 | t4) * er.W + (0 | e10)) * 4 + 3] > 127;
        function eH(e10) {
          let t4 = er.open.ctx;
          t4.globalCompositeOperation = "source-over", t4.clearRect(0, 0, er.W, er.H), e10 && (t4.fillStyle = "#fff", t4.fillRect(0, 0, er.W, er.H));
          let n4 = er.torn.ctx;
          n4.globalCompositeOperation = "source-over", n4.fillStyle = "#000", n4.fillRect(0, 0, er.W, er.H), er.dirty.open = er.dirty.torn = true, er.openData = null;
        }
        let eq = (e10, t4, n4) => {
          let a3 = k((n4 - t4.u0) / 2, 0, e10.length - 1), o3 = Math.min(Math.floor(a3), e10.length - 2);
          return e10[o3] + (e10[o3 + 1] - e10[o3]) * (a3 - o3);
        }, eX = (e10, t4, n4) => [(t4 - e10.ox) * e10.dx + (n4 - e10.oy) * e10.dy, (t4 - e10.ox) * e10.nx + (n4 - e10.oy) * e10.ny], eV = (e10) => {
          let t4 = e10.r * e10.wrap, n4 = Math.min(e10.over, Math.max(Math.min(e10.fold, e10.torn) - e10.u0 - t4, 0)), a3 = n4 > 1 ? k(e10.bend, (2.25 - e10.wrap) / n4, (3.08 - e10.wrap) / n4) : 0;
          return [[t4, 1 / e10.r], [e10.over, a3], [e10.r2 * e10.turn, -1 / e10.r2], [1e6, a3 * Math.max(0, 1 - e10.turn / 0.6)]];
        };
        function eY(e10, t4, n4) {
          for (let a3 of el) {
            if (a3 === n4 || a3.fall) continue;
            let [o3, r2] = eX(a3, e10, t4);
            if (o3 > a3.torn - 2 && o3 < a3.torn + 12 && r2 > -eq(a3.lo, a3, o3) - 3 && r2 < eq(a3.hi, a3, o3) + 3) return true;
          }
          return false;
        }
        function ej(e10, t4, n4) {
          let a3 = [], o3 = (t5, n5) => a3.push([e10.ox + e10.dx * t5 + e10.nx * n5, e10.oy + e10.dy * t5 + e10.ny * n5]), r2 = (t5) => e10.u0 + (Math.floor((t5 - e10.u0) / 2 + 1e-6) + 1) * 2;
          for (let a4 = t4; a4 < n4; a4 = r2(a4)) o3(a4, eq(e10.hi, e10, a4));
          o3(n4, eq(e10.hi, e10, n4));
          let l4 = [];
          for (let e11 = t4; e11 < n4; e11 = r2(e11)) l4.push(e11);
          o3(n4, -eq(e10.lo, e10, n4));
          for (let t5 = l4.length - 1; t5 >= 0; t5--) o3(l4[t5], -eq(e10.lo, e10, l4[t5]));
          let i4 = a3.length;
          if (t4 <= e10.u0 + 1e-6) {
            let n5 = -eq(e10.lo, e10, t4), a4 = eq(e10.hi, e10, t4);
            for (let r3 = n5 + 3; r3 < a4 - 3; r3 += 3) o3(t4 + 4 * e10.end(r3 / 9) + 1.5 * e10.end(r3 / 3.1 + 20), r3);
          }
          return { pts: a3, sides: i4 };
        }
        let eQ = function(e10, t4) {
          let n4 = arguments.length > 2 && void 0 !== arguments[2] ? arguments[2] : 0, a3 = arguments.length > 3 && void 0 !== arguments[3] ? arguments[3] : t4.length;
          e10.beginPath(), e10.moveTo(t4[n4][0], t4[n4][1]);
          for (let o3 = n4 + 1; o3 < a3; o3++) e10.lineTo(t4[o3][0], t4[o3][1]);
        };
        function eK(e10, t4, n4) {
          let [a3, o3, r2, l4] = [1 / 0, 1 / 0, -1 / 0, -1 / 0];
          for (let [t5, n5] of e10) a3 = Math.min(a3, t5), o3 = Math.min(o3, n5), r2 = Math.max(r2, t5), l4 = Math.max(l4, n5);
          a3 = k(Math.floor(a3) - 2, 0, er.W), o3 = k(Math.floor(o3) - 2, 0, er.H);
          let i4 = k(Math.ceil(r2) + 2, 0, er.W) - a3, u4 = k(Math.ceil(l4) + 2, 0, er.H) - o3;
          if (i4 <= 0 || u4 <= 0) return null;
          let s2 = er.scratch.ctx;
          for (let t5 of (s2.save(), s2.beginPath(), s2.rect(a3, o3, i4, u4), s2.clip(), s2.globalCompositeOperation = "source-over", s2.clearRect(a3, o3, i4, u4), s2.fillStyle = "#fff", eQ(s2, e10), s2.fill(), s2.globalCompositeOperation = "destination-out", el)) {
            if (t5 === n4 || t5.fall) continue;
            let e11 = t5.torn - 2, a4 = t5.torn + 12, o4 = (e12, n5) => [t5.ox + t5.dx * e12 + t5.nx * n5, t5.oy + t5.dy * e12 + t5.ny * n5];
            eQ(s2, [o4(e11, -eq(t5.lo, t5, e11) - 3), o4(e11, eq(t5.hi, t5, e11) + 3), o4(a4, eq(t5.hi, t5, a4) + 3), o4(a4, -eq(t5.lo, t5, a4) - 3)]), s2.fill();
          }
          return t4 && (s2.globalCompositeOperation = "destination-out", s2.drawImage(er.before.canvas, 0, 0)), s2.restore(), [a3, o3, i4, u4];
        }
        function eZ(e10, t4) {
          let n4 = e10.torn;
          if (t4 <= n4) return;
          e10.torn = t4;
          let a3 = eK(ej(e10, Math.max(e10.u0, n4 - 2), t4).pts, true, e10);
          if (a3) {
            let [t5, n5, o4, r3] = a3;
            e10.piece.ctx.drawImage(er.scratch.canvas, t5, n5, o4, r3, t5 - e10.box.x, n5 - e10.box.y, o4, r3), e10.dirty = true, e10.data = null;
          }
          let o3 = t4 - 3, r2 = Math.max(e10.u0, n4 - 3 - 2);
          if (o3 <= r2) return;
          let { pts: l4, sides: i4 } = ej(e10, r2, o3), u4 = eK(l4, false, e10);
          if (u4) {
            let [e11, t5, n5, a4] = u4;
            er.open.ctx.drawImage(er.scratch.canvas, e11, t5, n5, a4, e11, t5, n5, a4), er.dirty.open = true, er.openData = null;
          }
          let [s2, f2, h2, c2] = [1 / 0, 1 / 0, -1 / 0, -1 / 0];
          for (let [e11, t5] of l4) s2 = Math.min(s2, e11), f2 = Math.min(f2, t5), h2 = Math.max(h2, e11), c2 = Math.max(c2, t5);
          s2 = k(Math.floor(s2) - 20, 0, er.W), f2 = k(Math.floor(f2) - 20, 0, er.H);
          let d2 = k(Math.ceil(h2) + 20, 0, er.W) - s2, p2 = k(Math.ceil(c2) + 20, 0, er.H) - f2;
          if (d2 > 0 && p2 > 0) {
            let e11 = er.scratch.ctx, t5 = Math.floor(i4 / 2);
            for (let [n6, a4] of (e11.save(), e11.beginPath(), e11.rect(s2, f2, d2, p2), e11.clip(), e11.globalCompositeOperation = "source-over", e11.clearRect(s2, f2, d2, p2), e11.lineJoin = "round", e11.lineCap = "round", [[36, 42], [30, 85], [24, 128], [18, 170], [12, 213], [6, 255]])) e11.lineWidth = n6, e11.strokeStyle = "rgb(".concat(a4, ",0,0)"), eQ(e11, l4, 0, t5), e11.stroke(), eQ(e11, l4, t5, i4), e11.stroke(), l4.length > i4 + 1 && (eQ(e11, l4, i4), e11.stroke());
            e11.globalCompositeOperation = "destination-out", e11.drawImage(er.before.canvas, 0, 0), e11.restore();
            let n5 = er.torn.ctx;
            n5.globalCompositeOperation = "lighten", n5.drawImage(er.scratch.canvas, s2, f2, d2, p2, s2, f2, d2, p2);
          }
          er.dirty.torn = true;
        }
        function eJ(e10, t4, n4) {
          for (let a3 = 0; a3 < n4; a3++) {
            let n5 = e10.x - t4.x * a3, o3 = e10.y - t4.y * a3;
            if (!eO(n5, o3) || eW(n5, o3)) return a3 ? { x: n5 + t4.x, y: o3 + t4.y } : null;
          }
          return null;
        }
        function e$(e10, t4) {
          e10.held = true, el = el.filter((t5) => t5 !== e10).concat(e10);
          let n4 = er.before.ctx;
          return n4.clearRect(0, 0, er.W, er.H), n4.drawImage(er.open.canvas, 0, 0), { flap: e10, grab: t4 };
        }
        function e0(e10, t4, n4, a3) {
          let o3 = (function(e11) {
            for (let t5 of el) {
              if (t5.fall) continue;
              let [n5, a4] = eX(t5, e11.x, e11.y);
              if (n5 > t5.torn - 3 - 5 && n5 < t5.torn + 5 && a4 > -eq(t5.lo, t5, n5) - 2 && a4 < eq(t5.hi, t5, n5) + 2) return t5;
            }
            return null;
          })(e10);
          if (o3) return o3.dx * t4.x + o3.dy * t4.y > 0.25 && o3.torn < o3.max - 2 ? e$(o3, o3.torn) : null;
          let r2 = (function(e11, t5, n5) {
            let a4 = arguments.length > 3 && void 0 !== arguments[3] ? arguments[3] : 1, o4 = A(7919 * eA++ + er.salt), r3 = -t5.y, l4 = t5.x;
            for (let i4 of [1, 0.7]) {
              let u4 = er.unit * (0.105 + 0.05 * o4()) * i4 * a4, s2 = -Math.min(0.55 * u4, 24), f2 = Math.ceil((1400 - s2) / 2) + 2, h2 = () => {
                let [e12, t6, a5, r4] = [C(o4), C(o4), C(o4), C(o4)], l5 = u4 * (0.82 + 0.36 * o4()), i5 = -0.06 + 0.26 * o4(), h3 = new Float32Array(f2);
                for (let o5 = 0; o5 < f2; o5++) {
                  let f3 = s2 + 2 * o5, c3 = Math.max(f3, 0), d3 = 0.3 + Math.min(1, c3 / 70), p3 = 0.3 * u4 * e12(f3 / 64) * d3 + 6.5 * Math.tanh(3.5 * t6(f3 / 29)) * d3 + 4 * a5(f3 / 13) + 1.6 * r4(f3 / 3.7), m2 = Math.max(5, l5 + Math.min(i5 * c3, 0.9 * u4) + p3);
                  h3[o5] = n5 ? Math.max(3.5, m2 * (0.07 + 0.93 * R(0, 96, f3 - s2))) : m2;
                }
                return h3;
              }, c2 = { ox: e11.x, oy: e11.y, dx: t5.x, dy: t5.y, nx: r3, ny: l4, u0: s2, hi: h2(), lo: h2() }, d2 = 0, p2 = [false, false, false, false];
              e: for (let n6 = 0; n6 < 1400; n6 += 2) {
                let a5 = e11.x + t5.x * n6, o5 = e11.y + t5.y * n6;
                if (!eO(a5, o5) || eY(a5, o5) || n6 > 10 && eW(a5 + 5 * t5.x, o5 + 5 * t5.y)) break;
                for (let [e12, t6] of [-0.9, -0.45, 0.45, 0.9].entries()) {
                  let i5 = t6 < 0 ? t6 * eq(c2.lo, c2, n6) : t6 * eq(c2.hi, c2, n6), u5 = a5 + r3 * i5, s3 = o5 + l4 * i5;
                  if (eO(u5, s3) && !eY(u5, s3)) p2[e12] = true;
                  else if (p2[e12] && !eW(u5, s3) && eO(u5, s3)) break e;
                }
                d2 = n6;
              }
              if (d2 < 0.05 * er.unit) continue;
              let v2 = Math.ceil((d2 - s2) / 2) + 2;
              c2.hi = c2.hi.subarray(0, v2), c2.lo = c2.lo.subarray(0, v2), c2.max = d2, c2.wide = Math.max(...c2.hi, ...c2.lo) + 8;
              let [g2, w2, b2, x2] = [1 / 0, 1 / 0, -1 / 0, -1 / 0];
              for (let [n6, a5] of [[s2, -c2.wide], [s2, c2.wide], [d2, -c2.wide], [d2, c2.wide]]) {
                let o5 = e11.x + t5.x * n6 + r3 * a5, i5 = e11.y + t5.y * n6 + l4 * a5;
                g2 = Math.min(g2, o5), w2 = Math.min(w2, i5), b2 = Math.max(b2, o5), x2 = Math.max(x2, i5);
              }
              return c2.box = { x: g2 = k(Math.floor(g2), 0, er.W - 1), y: w2 = k(Math.floor(w2), 0, er.H - 1), w: k(Math.ceil(b2), g2 + 1, er.W) - g2, h: k(Math.ceil(x2), w2 + 1, er.H) - w2 }, c2.piece = _(c2.box.w, c2.box.h, true), c2.tex = J(c2.piece.canvas), c2.dirty = false, c2.data = null, c2.end = C(o4), c2.torn = s2, c2.fold = s2, c2.r = m.r, c2.wrap = m.wrap, c2.wrapV = 0, c2.bend = m.bend, c2.lean = 0, c2.over = 1e6, c2.r2 = 12, c2.turn = 0, c2.held = false, c2.rest = null, c2.fall = null, c2.seed = o4(), c2;
            }
            return null;
          })(e10, t4, n4, a3);
          return r2 ? (el.push(r2), e$(r2, 0.5 * r2.u0)) : null;
        }
        function e1(e10, t4, n4, a3, o3) {
          let r2 = 1 - Math.exp(-(18 * o3));
          e10.r += (m.r - e10.r) * r2, e10.wrap += (m.wrap - e10.wrap) * r2, e10.wrapV = 0, e10.bend += (m.bend - e10.bend) * r2, e10.turn += (0 - e10.turn) * r2, e10.turn < 0.01 && (e10.turn = 0, e10.over = 1e6);
          let l4 = Math.min((function(e11, t5, n5) {
            if (t5 <= n5) return Math.max(e11.u0, n5 - 2 * (n5 - t5));
            let a4 = eV(e11), o4 = n5, r3 = t5 + 4 * e11.r + 2;
            for (let e12 = 0; e12 < 22; e12++) {
              let e13 = (o4 + r3) / 2;
              e13 + I(e13 - n5, a4)[0] > t5 ? r3 = e13 : o4 = e13;
            }
            return (o4 + r3) / 2;
          })(e10, t4, a3), e10.max);
          e10.fold += (l4 - e10.fold) * (1 - Math.exp(-o3 * (H ? 60 : 30))), e10.lean += (k(n4 / Math.max(70, e10.fold - a3 + 40), -0.45, 0.45) - e10.lean) * (1 - Math.exp(-(14 * o3)));
          let i4 = e10.torn;
          return e10.fold > e10.torn && (eZ(e10, e10.fold), (eC -= o3) <= 0 && (eC = 0.18, e32())), e10.torn - i4;
        }
        function e22(e10, t4, n4) {
          if (e10.fall) return;
          let a3 = Math.max(e10.u0, e10.torn - 3 - 4), o3 = eK(ej(e10, a3, e10.torn + 14).pts, false, e10);
          if (o3) {
            let [e11, t5, n5, a4] = o3;
            er.open.ctx.drawImage(er.scratch.canvas, e11, t5, n5, a4, e11, t5, n5, a4), er.dirty.open = true, er.openData = null;
          }
          let r2 = A(Math.round(1e6 * e10.seed) + 3), l4 = Math.min(e10.fold, e10.torn), i4 = Math.max(0, l4 - e10.u0), u4 = e10.ox + e10.dx * (l4 - 0.3 * i4), s2 = e10.oy + e10.dy * (l4 - 0.3 * i4), f2 = Math.hypot(t4, n4), [h2, c2] = f2 > 1 ? [t4 / f2, n4 / f2] : [e10.dx, e10.dy], d2 = h2 > 1e-3 ? (er.W - u4) / h2 : h2 < -1e-3 ? -u4 / h2 : 1 / 0, p2 = c2 > 1e-3 ? (er.H - s2) / c2 : c2 < -1e-3 ? -s2 / c2 : 1 / 0, m2 = d2 < p2, v2 = k(Math.min(d2, p2), 0, er.W + er.H), g2 = !m2 && c2 > 0, w2 = (m2 || g2 ? Math.PI / 2 : 0) - Math.atan2(e10.dy, e10.dx), b2 = w2 - Math.PI * Math.round(w2 / Math.PI) + (r2() - 0.5) * 0.3, x2 = 0.62 * e10.wide + 8 + 26 * r2(), y2 = (r2() - 0.5) * 90, M2 = m2 ? [u4 + h2 * v2 + Math.sign(h2) * x2, s2 + c2 * v2 + y2] : g2 ? [u4 < er.W / 2 ? -x2 : er.W + x2, k(s2 + y2, 0.25 * er.H, 0.8 * er.H)] : [u4 + h2 * v2 + y2, s2 + c2 * v2 + Math.sign(c2) * x2], [T2, R2] = [Math.cos(b2), Math.sin(b2)], S2 = [e10.dx * i4 * 0.75, e10.dy * i4 * 0.75], E2 = [M2[0] - (T2 * S2[0] - R2 * S2[1]), M2[1] - (R2 * S2[0] + T2 * S2[1])];
          e10.held = false, e10.rest = null, e10.fall = { t: 0, time: 0.5 + 0.25 * r2(), x: 0, y: 0, by: 0, to: [E2[0] - u4, E2[1] - s2], turn: b2, up: r2() > 0.3, px: u4, py: s2 };
          let P2 = el.filter((e11) => e11.fall);
          P2.length > 22 && (el = el.filter((e11) => e11 !== P2[0]), eD(P2[0]));
        }
        function e5(e10) {
          let t4 = arguments.length > 1 && void 0 !== arguments[1] ? arguments[1] : 0, n4 = arguments.length > 2 && void 0 !== arguments[2] ? arguments[2] : 0;
          if (null == L3 || L3({ size: (e10.torn - e10.u0) / er.unit }), e10.max - e10.torn < 22) {
            eZ(e10, e10.max);
            let a4 = Math.hypot(t4, n4), o4 = a4 > 1 ? Math.min(1, 1500 / a4) : 0;
            e22(e10, 420 * e10.dx + t4 * o4 * 0.6, 420 * e10.dy + n4 * o4 * 0.6), e32();
            return;
          }
          let a3 = A(Math.round(1e6 * e10.seed) + Math.round(e10.torn)), o3 = e10.torn - e10.u0, r2 = o3 > 0.27 * er.unit;
          e10.rest = { r: 8 + 8 * a3(), wrap: 2.42 + 0.45 * a3(), bend: 3e-3 + 0.012 * a3(), lean: (a3() - 0.5) * 0.2, turn: r2 ? 2.7 + 0.45 * a3() : 0 }, r2 && 0 === e10.turn && (e10.over = o3 * (0.3 + 0.16 * a3()), e10.r2 = 10 + 9 * a3()), e10.held = false, e10.wrapV = 0, e32(), e10.data || (e10.data = e10.piece.ctx.getImageData(0, 0, e10.box.w, e10.box.h).data);
          let l4 = 0;
          for (let t5 = 3; t5 < e10.data.length; t5 += 4) e10.data[t5] > 127 && l4++;
          l4 < 4e-3 * er.area && (el = el.filter((t5) => t5 !== e10), eD(e10));
        }
        function e32() {
          let { W: e10, H: t4 } = er, n4 = eB(), a3 = e10 >> 1, o3 = t4 >> 1, r2 = new Uint8Array(a3 * o3), l4 = [];
          for (let t5 = 0; t5 < o3; t5++) for (let i5 = 0; i5 < a3; i5++) {
            if (n4[(2 * t5 * e10 + 2 * i5) * 4 + 3] > 127) continue;
            let u5 = 0 === i5 || 0 === t5 || i5 === a3 - 1 || t5 === o3 - 1;
            r2[t5 * a3 + i5] = u5 ? 2 : 1, u5 && l4.push(t5 * a3 + i5);
          }
          for (; l4.length; ) {
            let e11 = l4.pop(), t5 = e11 % a3;
            t5 > 0 && 1 === r2[e11 - 1] && (r2[e11 - 1] = 2, l4.push(e11 - 1)), t5 < a3 - 1 && 1 === r2[e11 + 1] && (r2[e11 + 1] = 2, l4.push(e11 + 1)), e11 >= a3 && 1 === r2[e11 - a3] && (r2[e11 - a3] = 2, l4.push(e11 - a3)), e11 < a3 * (o3 - 1) && 1 === r2[e11 + a3] && (r2[e11 + a3] = 2, l4.push(e11 + a3));
          }
          let i4 = er.open.ctx;
          i4.globalCompositeOperation = "source-over", i4.fillStyle = "#fff";
          let u4 = false;
          for (let e11 = 0; e11 < r2.length; e11++) 1 === r2[e11] && (i4.fillRect(e11 % a3 * 2 - 1, 2 * Math.floor(e11 / a3) - 1, 4, 4), u4 = true);
          if (u4) for (let e11 of (er.dirty.open = true, er.openData = null, el)) {
            if (e11.held || e11.fall) continue;
            let t5 = e11.ox + e11.dx * (e11.torn + 7), n5 = e11.oy + e11.dy * (e11.torn + 7);
            (!eO(t5, n5) || eW(t5, n5)) && e22(e11, 260 * e11.dx, 260 * e11.dy + 120);
          }
        }
        function e42() {
          let e10 = eB(), t4 = 0;
          for (let n4 = 3; n4 < e10.length; n4 += 4) e10[n4] > 127 && t4++;
          return t4 / er.area;
        }
        function e6(e10) {
          if (!er || ei || eu || eh || eF()) return false;
          let t4 = null;
          for (let n5 = 0; n5 < 4 && !t4; n5++) {
            let n6 = (function() {
              let { W: e11, H: t5 } = er, n7 = A(13 * eA + 3), a4 = [];
              for (let n8 = 8; n8 < t5; n8 += 16) for (let t6 = 8; t6 < e11; t6 += 16) eW(t6, n8) || a4.push([t6, n8]);
              if (!a4.length) return null;
              let o3 = null;
              for (let e12 = 0; e12 < 36; e12++) {
                let [e13, t6] = a4[Math.floor(n7() * a4.length)], r2 = n7() * v, l4 = { x: Math.cos(r2), y: Math.sin(r2) }, i4 = eJ({ x: e13, y: t6 }, l4, 1400) || { x: e13, y: t6 };
                if (eY(i4.x, i4.y)) continue;
                let u4 = 0;
                for (; u4 < 1400 && eO(i4.x + l4.x * u4, i4.y + l4.y * u4) && !eW(i4.x + l4.x * u4, i4.y + l4.y * u4) && !eY(i4.x + l4.x * u4, i4.y + l4.y * u4); ) u4 += 6;
                let s2 = u4 * (0.75 + 0.25 * Math.max(Math.abs(l4.x), Math.abs(l4.y)));
                u4 > 30 && (!o3 || s2 > o3.score) && (o3 = { g: i4, d: l4, score: s2 });
              }
              return o3;
            })();
            if (!n6) return false;
            t4 = e0(n6.g, n6.d, false, e10 ? 1.5 : 1.15), eA++;
          }
          if (!t4) return false;
          let n4 = t4.flap, a3 = A(31 * eA + 7);
          return eu = { flap: n4, t: 0, time: H ? 0.01 : e10 ? 0.2 + (n4.max - n4.u0) / 3600 : 0.5 + (n4.max - n4.u0) / 2400, reach: (n4.max - n4.u0) * 2 + 80, sway: (a3() - 0.5) * 60 }, eU({ pulling: true, torn: true }), tx(), true;
        }
        let e8 = (e10) => ({ a: R(0, 0.42, e10), b: R(0.3, 0.68, e10), c: k((e10 - 0.6) / 0.4, 0, 1) });
        function e7(e10) {
          let { ribbon: t4, tall: n4 } = er, a3 = e10.u - r.HM[0], o3 = (e10.v - r.HM[1]) * n4;
          if (0.34 > Math.abs(a3) && o3 > -0.24 && o3 < 0.5) return true;
          let l4 = Math.max(0.05, 1.3 * t4.wide);
          return Math.abs(o3) < l4 || t4.cross && Math.abs(a3) < l4;
        }
        function e9(e10, t4) {
          ev.to = e10, t4 && (ev.way = t4), tx();
        }
        function te() {
          if (eU({ pulling: false }), ed || es || ef > 0) return;
          let e10 = e42();
          e10 > 0.965 ? tt() : e10 > 0.66 && !eL.open && (em = H ? -1 : 0, eU({ open: true, torn: true }));
        }
        function tt() {
          for (let e10 of el) e10.fall || e22(e10, 300 * e10.dx, 300 * e10.dy);
          eH(true), ec = false, ed = true, ep.to = 1, eL.open || (em = H ? -1 : 0), eU({ open: true, torn: true, pulling: false });
        }
        let tn = (e10, t4) => {
          t4.forEach((t5, n4) => {
            let [a3, o3] = t5;
            W2.activeTexture(W2.TEXTURE0 + n4), W2.bindTexture(W2.TEXTURE_2D, o3), W2.uniform1i(e10[a3], n4);
          });
        }, ta = (e10, t4, n4, a3) => (o3) => {
          W2.uniform4f(o3.uView, ...e10), W2.uniform2f(o3.uRes, ...t4), W2.uniform4f(o3.uPlace, ...n4), W2.uniform1f(o3.uEye, 2.6), W2.uniform2f(o3.uCard, 1, a3);
        };
        function to(e10, t4, n4) {
          let { p: a3, u: o3 } = l3.card;
          W2.useProgram(a3), t4.common(o3), tn(o3, [["uArt", e10.art], ["uUnder", e10.under], ["uOpen", e10.open], ["uTorn", e10.torn], ["uNoise", et]]), W2.uniform2f(o3.uMask, ...e10.mask), W2.uniform1f(o3.uRadius, e10.radius), W2.uniform1f(o3.uMend, 1), W2.uniform1f(o3.uClear, n4.clear), W2.uniform1f(o3.uWrap, n4.wrap), W2.uniform1f(o3.uShine, n4.shine), W2.uniform1f(o3.uDim, 1), W2.bindVertexArray(q), W2.drawArrays(W2.TRIANGLE_STRIP, 0, 4);
        }
        function tr(e10, t4, n4, a3) {
          let o3 = r.HM[0], i4 = r.HM[1] * e10.tall, u4 = e10.ribbon.cloth, s2 = l3.ribbon, f2 = (e11) => {
            W2.useProgram(s2.p), n4.common(s2.u), W2.uniform2f(s2.u.uShift, ...a3.shift), W2.uniform3f(s2.u.uTwist, o3, i4, 0.12 * a3.off + e11), W2.uniform1f(s2.u.uGrow, a3.grow), W2.uniform1f(s2.u.uThin, 16e-4), W2.uniform3f(s2.u.uSoft, 42e-4, 0.62, 0.86), W2.uniform1f(s2.u.uKind, u4.kind), W2.uniform3f(s2.u.uColor, u4.rgb[0] / 255, u4.rgb[1] / 255, u4.rgb[2] / 255), W2.uniform3f(s2.u.uAnd, u4.and[0] / 255, u4.and[1] / 255, u4.and[2] / 255), W2.uniform1f(s2.u.uDepth, 0.5), W2.uniform1f(s2.u.uFade, a3.fade), W2.activeTexture(W2.TEXTURE0), W2.bindTexture(W2.TEXTURE_2D, et), W2.uniform1i(s2.u.uNoise, 0), W2.bindVertexArray(j);
          }, h2 = !e10.tag;
          for (let r2 of t4) {
            let t5 = "bands" === r2.name ? 0 : a3.shiver;
            if (!h2 && "bands" !== r2.name) {
              h2 = true;
              let t6 = e10.ribbon.tag.box, { p: r3, u: u5 } = l3.layer;
              W2.useProgram(r3), n4.common(u5), W2.uniform1f(u5.uFade, a3.fade), W2.uniform1f(u5.uFlip, 0), W2.uniform2f(u5.uShift, ...a3.shift), W2.uniform1f(u5.uGrow, a3.grow), W2.uniform3f(u5.uTwist, o3, i4, 0.12 * a3.off + a3.shiver), W2.uniform4f(u5.uBox, o3 + t6.x, i4 + t6.y, t6.w, t6.h), W2.activeTexture(W2.TEXTURE0), W2.bindTexture(W2.TEXTURE_2D, e10.tag), W2.uniform1i(u5.uLayer, 0), W2.bindVertexArray(q), W2.drawArrays(W2.TRIANGLE_STRIP, 0, 4);
            }
            for (let [e11, a4] of (W2.bindFramebuffer(W2.FRAMEBUFFER, n4.shade.fbo), W2.viewport(0, 0, n4.shade.w, n4.shade.h), W2.clear(W2.COLOR_BUFFER_BIT), W2.blendEquation(W2.MAX), f2(t5), W2.uniform1f(s2.u.uPass, 1), r2.strips)) W2.drawArrays(W2.TRIANGLE_STRIP, e11, a4);
            for (let [e11, a4] of (W2.blendEquation(W2.FUNC_ADD), W2.bindFramebuffer(W2.FRAMEBUFFER, n4.fbo), W2.viewport(0, 0, n4.w, n4.h), W2.useProgram(l3.shade.p), W2.activeTexture(W2.TEXTURE4), W2.bindTexture(W2.TEXTURE_2D, n4.shade.tex), W2.uniform1i(l3.shade.u.uShade, 4), W2.uniform1f(l3.shade.u.uDim, 1), W2.bindVertexArray(q), W2.drawArrays(W2.TRIANGLE_STRIP, 0, 4), f2(t5), W2.uniform1f(s2.u.uPass, 0), r2.strips)) W2.drawArrays(W2.TRIANGLE_STRIP, e11, a4);
          }
        }
        function tl(e10, t4) {
          let n4 = W2.createTexture();
          for (let [a4, o3] of (W2.bindTexture(W2.TEXTURE_2D, n4), W2.texImage2D(W2.TEXTURE_2D, 0, W2.RGBA8, e10, t4, 0, W2.RGBA, W2.UNSIGNED_BYTE, null), [[W2.TEXTURE_WRAP_S, W2.CLAMP_TO_EDGE], [W2.TEXTURE_WRAP_T, W2.CLAMP_TO_EDGE], [W2.TEXTURE_MAG_FILTER, W2.LINEAR], [W2.TEXTURE_MIN_FILTER, W2.LINEAR]])) W2.texParameteri(W2.TEXTURE_2D, a4, o3);
          let a3 = W2.createFramebuffer();
          return W2.bindFramebuffer(W2.FRAMEBUFFER, a3), W2.framebufferTexture2D(W2.FRAMEBUFFER, W2.COLOR_ATTACHMENT0, W2.TEXTURE_2D, n4, 0), { tex: n4, fbo: a3, w: e10, h: t4 };
        }
        function ti(e10) {
          W2.deleteTexture(e10.tex), W2.deleteTexture(e10.side), e10.spine && e10.spine !== e10.under && W2.deleteTexture(e10.spine), W2.deleteTexture(e10.under);
        }
        function tu() {
          let e10 = new Set(ew.map((e11) => e11.key));
          for (let [t4, n4] of eg) e10.has(t4) || (ti(n4), eg.delete(t4));
        }
        function ts() {
          let e10 = ew.filter((e11) => e11.opened && !e11.leaving).sort((e11, t5) => {
            var n5, a3;
            return (null != (n5 = ey.get(e11.slot)) ? n5 : 0) - (null != (a3 = ey.get(t5.slot)) ? a3 : 0);
          }).map((e11) => {
            var t5, n5;
            let a3 = eg.get(e11.key), o3 = y[e11.slot % 5], r2 = null != (t5 = null == a3 ? void 0 : a3.thick) ? t5 : 0.22, l4 = P(M, 0.36, S(e11.turned || 0));
            return { m: e11, grow: o3, wide: (r2 * Math.sin(l4) + Math.cos(l4)) * o3, room: (0.35227423327508994 * r2 + 0.9358968236779348 - r2) * o3, tall: (null != (n5 = null == a3 ? void 0 : a3.tall) ? n5 : 1.5) * o3 };
          }), t4 = e10.reduce((e11, t5) => e11 + t5.wide, 0) + 0.022 * Math.max(0, e10.length - 1), n4 = e10.reduce((e11, t5) => {
            var n5, a3;
            return e11 + t5.wide - (t5.wide - (null != (a3 = null == (n5 = eg.get(t5.m.key)) ? void 0 : n5.thick) ? a3 : 0.22) * t5.grow);
          }, 0) + 0.022 * Math.max(0, e10.length - 1);
          return { books: e10, wide: t4, fit: n4 + (ek ? Math.max(0, ...e10.map((e11) => e11.room)) : 0), tall: Math.max(0, ...e10.map((e11) => e11.tall)) };
        }
        function tf() {
          let e10 = arguments.length > 0 && void 0 !== arguments[0] && arguments[0], t4 = e10 ? 0 : 0.5 * eS.x, n4 = 1.24 + (e10 ? 0 : 0.13 * eS.y), [a3, o3] = [Math.cos(n4), Math.sin(n4)], [r2, l4] = [Math.cos(t4), Math.sin(t4)];
          return ew.filter((e11) => !e11.opened).map((e11) => {
            var i4, u4, s2;
            let [f2, h2] = w[e11.slot % 5], [c2, d2] = [f2 * r2 - h2 * l4, f2 * l4 + h2 * r2], p2 = null != (u4 = e11.z) ? u4 : 0;
            return { m: e11, x: c2, y: d2 * a3 - p2 * o3, z: d2 * o3 + p2 * a3, yaw: -1.14 + g[e11.slot % 5] + t4, pitch: n4, size: b[e11.slot % 5], thick: x(e11.slot), tall: null != (s2 = null == (i4 = eg.get(e11.key)) ? void 0 : i4.tall) ? s2 : 1.5 };
          });
        }
        function th() {
          let e10 = arguments.length > 0 && void 0 !== arguments[0] ? arguments[0] : ts(), [t4, n4] = [0.32479628443877623, 0.945783999449539], [a3, o3, r2, l4] = [1 / 0, 1 / 0, -1 / 0, -1 / 0];
          for (let e11 of tf(true)) {
            if (e11.m.leaving) continue;
            let [i5, u5] = [Math.cos(e11.yaw), Math.sin(e11.yaw)];
            for (let [s3, f3] of [[-0.5, -e11.tall / 2], [0.5, -e11.tall / 2], [0.5, e11.tall / 2], [-0.5, e11.tall / 2]]) {
              let h3 = (s3 * i5 - f3 * u5) * e11.size, c2 = (s3 * u5 + f3 * i5) * e11.size;
              for (let i6 of [0, -e11.thick * e11.size]) {
                let u6 = e11.y + c2 * t4 - i6 * n4;
                a3 = Math.min(a3, e11.x + h3), r2 = Math.max(r2, e11.x + h3), o3 = Math.min(o3, u6), l4 = Math.max(l4, u6);
              }
            }
          }
          let i4 = a3 <= r2, u4 = e10.books.length > 0, s2 = Math.min(1.7, eo.room - 0.1), f2 = eT ? { ...eT.stack } : { s: 1, x: 0, y: 0 };
          if (i4) {
            let e11 = Math.min(1.05, s2 / (r2 - a3), (u4 ? 0.5 * eo.tall : eo.tall + 0.04) / (l4 - o3));
            f2.s = e11, f2.x = -((a3 + r2) / 2) * e11, f2.y = (u4 ? 0.27 * eo.tall : 0) - (o3 + l4) / 2 * e11;
          }
          let h2 = eT ? { ...eT.shelf } : { s: 0.4, x: 0, y: 0 };
          return u4 && (h2.x = 0, i4 ? (h2.s = Math.min(0.56, 0.44 * eo.tall / e10.tall, s2 / e10.fit), h2.y = -eo.tall / 2 - 0.02 + 0.44 * eo.tall) : (h2.s = Math.min(0.8, 0.82 * eo.tall / e10.tall, Math.min(2.4, eo.room - 0.12) / e10.fit), h2.y = e10.tall * h2.s / 2 - 0.02)), { stack: f2, shelf: h2 };
        }
        function tc() {
          if ("open" !== B2() || eo.css * eo.room < 1e3) return 0;
          let e10 = (eo.room - 1) / 2 - 0.08;
          return e10 >= 0.7 ? Math.min(e10, 1.3) : 0;
        }
        function td() {
          let e10 = eT || th(), t4 = S(k(ex.x, 0, 1)), n4 = tc(), a3 = P(n4 ? k((n4 - 0.1) / 1.8, 0.3, 0.62) : 0.82, 1, t4), o3 = n4 ? 0 : P(1.25, 0, t4), r2 = n4 ? P(-(0.56 + n4 / 2), 0, t4) : 0, l4 = n4 ? 1 : R(0.05, 0.7, ex.x), i4 = e10.stack.s * a3, u4 = (e11, t5) => {
            let n5, a4 = e11.m.there < 1;
            return { ...e11, place: t5, pose: a4 ? (function(e12, t6, n6) {
              let a5 = n6 < 0.5 ? 4 * n6 * n6 * n6 : 1 - Math.pow(-2 * n6 + 2, 3) / 2, o4 = (n7) => P(e12[n7], t6[n7], a5);
              return { x: o4("x"), y: o4("y"), z: o4("z") + 0.3 * Math.sin(Math.PI * a5), pitch: o4("pitch"), yaw: o4("yaw"), roll: o4("roll"), s: o4("s") };
            })({ x: 0, y: (n5 = e11.m.open) ? -0.012 : 0, z: 0.085 * !!n5, pitch: 0, yaw: 0, roll: 0, s: 1 }, e11.m.leaving && e11.m.from || t5, e11.m.there) : t5, flying: a4, fade: a4 ? P(1, l4, R(0.75, 1, e11.m.there)) : l4 };
          };
          return [...tf().map((t5) => u4(t5, { x: r2 + e10.stack.x * a3 + t5.x * i4, y: e10.stack.y * a3 + o3 + t5.y * i4, z: t5.z * i4 - 0.02, pitch: t5.pitch, yaw: t5.yaw, roll: 0, s: i4 * t5.size })), ...ew.filter((e11) => e11.opened).map((t5) => {
            var n5, l5, i5;
            let s2 = eg.get(t5.key), f2 = y[t5.slot % 5], h2 = e10.shelf.s * a3 * f2, [c2, d2] = [null != (n5 = null == s2 ? void 0 : s2.thick) ? n5 : 0.22, null != (l5 = null == s2 ? void 0 : s2.tall) ? l5 : 1.5], p2 = (null != (i5 = t5.sx) ? i5 : 0) * e10.shelf.s * a3, m2 = S(t5.turned || 0), v2 = P(M, 0.36, m2), [g2, w2] = [Math.cos(v2), Math.sin(v2)];
            return u4({ m: t5, thick: c2, tall: d2, shelved: true }, { x: r2 + e10.shelf.x + p2 + (0.5 * g2 + c2 * w2) * h2, y: e10.shelf.y * a3 + o3 - d2 / 2 * h2, z: (0.06 * m2 - 0.5 * w2) * h2, pitch: 0, yaw: 0, roll: v2, s: h2 });
          })];
        }
        function tp(e10, t4, n4) {
          let a3 = arguments.length > 3 && void 0 !== arguments[3] ? arguments[3] : 1, [o3, r2, l4, i4] = [Math.cos(e10.yaw), Math.sin(e10.yaw), Math.cos(e10.pitch), Math.sin(e10.pitch)], [u4, s2] = [Math.cos(e10.roll || 0), Math.sin(e10.roll || 0)], f2 = (e11) => {
            let [t5, n5, a4] = e11, f3 = t5 * u4 + a4 * s2, h3 = a4 * u4 - t5 * s2, c3 = f3 * r2 + n5 * o3;
            return [f3 * o3 - n5 * r2, c3 * l4 - h3 * i4, c3 * i4 + h3 * l4];
          }, h2 = (t5) => {
            let n5 = f2(t5);
            return [e10.x + n5[0] * e10.s, e10.y + n5[1] * e10.s, e10.z + n5[2] * e10.s];
          }, c2 = t4 / 2, d2 = a3 / 2;
          return [{ side: "top", n: [0, 0, 1], c: [-d2, -c2, 0], a: [d2, -c2, 0], d: [-d2, c2, 0], from: [0, 0], along: [1, 0], over: [0, 1] }, { side: "front", n: [0, 1, 0], c: [-d2, c2, 0], a: [d2, c2, 0], d: [-d2, c2, -n4], from: [0, 1], along: [1, 0], over: [0, -n4 / t4] }, { side: "right", n: [1, 0, 0], c: [d2, c2, 0], a: [d2, -c2, 0], d: [d2, c2, -n4], from: [1, 1], along: [0, -1], over: [-n4, 0] }, { side: "left", n: [-1, 0, 0], c: [-d2, -c2, 0], a: [-d2, c2, 0], d: [-d2, -c2, -n4], from: [0, 0], along: [0, 1], over: [n4, 0] }, { side: "back", n: [0, -1, 0], c: [d2, -c2, 0], a: [-d2, -c2, 0], d: [d2, -c2, -n4], from: [1, 0], along: [-1, 0], over: [0, n4 / t4] }].map((e11) => ({ ...e11, n: f2(e11.n), c: h2(e11.c), a: h2(e11.a), d: h2(e11.d) })).filter((e11) => e11.n[2] > 0.02);
        }
        function tm(e10, t4, n4, a3, o3, r2) {
          let { from: l4, along: i4, over: u4, flip: s2 = 0, kind: f2 = 0, lit: h2 = [1, 0, 0], fade: c2 = 1 } = r2;
          W2.uniform3f(e10.uCorner, ...t4), W2.uniform3f(e10.uAcross, n4[0] - t4[0], n4[1] - t4[1], n4[2] - t4[2]), W2.uniform3f(e10.uDown, a3[0] - t4[0], a3[1] - t4[1], a3[2] - t4[2]), W2.uniform2f(e10.uFrom, ...l4), W2.uniform2f(e10.uAlong, ...i4), W2.uniform2f(e10.uOver, ...u4), W2.uniform1f(e10.uFlip, s2), W2.uniform1f(e10.uKind, f2), W2.uniform3f(e10.uLit, ...h2), W2.uniform1f(e10.uFade, c2), W2.bindTexture(W2.TEXTURE_2D, o3), W2.drawArrays(W2.TRIANGLE_STRIP, 0, 4);
        }
        function tv(e10) {
          if (ex.x < 0.6 && !tc() || !ew.length) return null;
          let t4 = [eo.left + eo.css / 2, eo.top + eo.css * eo.tall / 2], n4 = (e11) => {
            let n5 = T / (T - e11[2]);
            return [t4[0] + e11[0] * n5 * eo.css, t4[1] + e11[1] * n5 * eo.css];
          }, a3 = (t5) => {
            let n5 = 0;
            for (let a4 = 0; a4 < t5.length; a4++) {
              let [o3, r2] = t5[a4], [l4, i4] = t5[(a4 + 1) % t5.length], u4 = (l4 - o3) * (e10.clientY - r2) - (i4 - r2) * (e10.clientX - o3);
              if (!(1e-9 > Math.abs(u4))) {
                if (n5 && Math.sign(u4) !== n5) return false;
                n5 = Math.sign(u4);
              }
            }
            return true;
          };
          for (let e11 of td().filter((e12) => !e12.flying && eg.has(e12.m.key)).sort((e12, t5) => {
            var n5, a4;
            return (null != (n5 = t5.m.z) ? n5 : 0) - (null != (a4 = e12.m.z) ? a4 : 0);
          })) for (let t5 of tp(e11.pose, e11.tall, e11.thick)) {
            let o3 = [t5.a[0] + t5.d[0] - t5.c[0], t5.a[1] + t5.d[1] - t5.c[1], t5.a[2] + t5.d[2] - t5.c[2]];
            if (a3([t5.c, t5.a, o3, t5.d].map(n4))) return e11.m;
          }
          return null;
        }
        let tg = (e10) => !!e10.fall && e10.fall.t >= 1;
        function tw(e10, t4) {
          if (!e10.length) return;
          let { tex: n4 } = er, { p: a3, u: o3 } = l3.flap;
          for (let r2 of (W2.useProgram(a3), t4(o3), tn(o3, [["uArt", n4.art], ["uTorn", n4.torn], ["uNoise", et]]), W2.uniform2f(o3.uMask, er.W, er.H), W2.uniform1f(o3.uMend, 1), W2.uniform1f(o3.uDim, 1), W2.uniform3f(o3.uBack, er.back[0] / 255, er.back[1] / 255, er.back[2] / 255), W2.bindVertexArray(X), e10)) {
            if (r2.torn - r2.u0 < 0.5) continue;
            r2.dirty && $(r2.tex, r2.piece.canvas), r2.dirty = false, W2.activeTexture(W2.TEXTURE3), W2.bindTexture(W2.TEXTURE_2D, r2.tex), W2.uniform1i(o3.uPiece, 3), W2.uniform4f(o3.uBox, r2.box.x, r2.box.y, r2.box.w, r2.box.h), W2.uniform2f(o3.uOrigin, r2.ox, r2.oy), W2.uniform2f(o3.uDir, r2.dx, r2.dy), W2.uniform4f(o3.uSpan, r2.u0, r2.torn, r2.fold, r2.wide);
            let e11 = eV(r2);
            W2.uniform2fv(o3.uCurve, e11.flat()), W2.uniform1f(o3.uLean, r2.lean), W2.uniform1f(o3.uSeed, r2.seed), W2.uniform1f(o3.uWide, r2.wide), W2.uniform1f(o3.uRoll, r2.r), W2.uniform1f(o3.uOver, e11[0][0] + e11[1][0]), W2.uniform1f(o3.uGap, 2 * r2.r2);
            let t5 = r2.fall;
            W2.uniform2f(o3.uDrop, t5 ? t5.x : 0, t5 ? t5.y : 0), W2.uniform2f(o3.uPivot, t5 ? t5.px : 0, t5 ? t5.py : 0), W2.uniform1f(o3.uSpin, t5 ? t5.by : 0), W2.uniform1f(o3.uFade, 1), W2.uniform1f(o3.uUp, (null == t5 ? void 0 : t5.up) ? R(0.15, 0.7, t5.t) : 0);
            let n5 = (e12) => {
              W2.uniform1f(o3.uPass, e12), W2.drawElements(W2.TRIANGLES, Y.length, W2.UNSIGNED_SHORT, 0);
            };
            n5(0), W2.bindFramebuffer(W2.FRAMEBUFFER, ea.fbo), W2.viewport(0, 0, ea.w, ea.h), W2.clear(W2.COLOR_BUFFER_BIT), W2.blendEquation(W2.MAX), n5(2), W2.blendEquation(W2.FUNC_ADD), W2.bindFramebuffer(W2.FRAMEBUFFER, null), W2.viewport(0, 0, eo.w, eo.h), W2.useProgram(l3.shade.p), W2.activeTexture(W2.TEXTURE4), W2.bindTexture(W2.TEXTURE_2D, ea.tex), W2.uniform1i(l3.shade.u.uShade, 4), W2.uniform1f(l3.shade.u.uDim, 1), W2.bindVertexArray(q), W2.drawArrays(W2.TRIANGLE_STRIP, 0, 4), W2.useProgram(a3), W2.bindVertexArray(X), n5(1), r2.turn > 0 && (n5(4), n5(3));
          }
        }
        function tb(t4) {
          eI = 0;
          let n4 = Math.min(0.05, (t4 - ez) / 1e3);
          ez = t4;
          let a3 = (function(t5) {
            var n5;
            let a4 = (function(e10) {
              let t6 = false;
              Math.abs(ex.to - ex.x) > 1e-3 ? (ex.x = H ? ex.to : ex.x + (ex.to - ex.x) * (1 - Math.exp(-(6 * e10))), t6 = true) : ex.x = ex.to;
              let n6 = 0;
              for (let a6 of ew) {
                a6.leaving || a6.opened || (null === a6.z || H ? a6.z = -n6 : Math.abs(a6.z + n6) > 1e-4 && (a6.z += (-n6 - a6.z) * (1 - Math.exp(-(10 * e10))), t6 = true), n6 += x(a6.slot) * b[a6.slot % 5]);
                let o6 = +!a6.leaving;
                a6.there !== o6 && (a6.there = H ? o6 : k(a6.there + (o6 > a6.there ? 1 : -1) * (e10 / 0.85), 0, 1), t6 = true);
              }
              for (let n7 of ew) {
                let a6 = n7.opened && !n7.leaving && eR === n7.slot ? 1 : 0;
                void 0 === n7.turned && (n7.turned = 0), Math.abs(n7.turned - a6) > 1e-3 ? (n7.turned = H ? a6 : n7.turned + (a6 - n7.turned) * (1 - Math.exp(-(9 * e10))), t6 = true) : n7.turned = a6;
              }
              for (let [n7, a6] of [["x", eb.on || H ? 0 : eS.tx], ["y", eb.on || H ? 0 : eS.ty]]) Math.abs(eS[n7] - a6) > 1e-3 ? (eS[n7] += (a6 - eS[n7]) * (1 - Math.exp(-(5 * e10))), t6 = true) : eS[n7] = a6;
              let a5 = ts(), o5 = -a5.wide / 2;
              for (let n7 of a5.books) null === n7.m.sx || void 0 === n7.m.sx || H ? n7.m.sx = o5 : Math.abs(n7.m.sx - o5) > 1e-4 && (n7.m.sx += (o5 - n7.m.sx) * (1 - Math.exp(-(9 * e10))), t6 = true), o5 += n7.wide + 0.022;
              let r3 = th(a5);
              if (!eT || H || ex.x < 0.05) eT = r3;
              else {
                let n7 = 1 - Math.exp(-(7 * e10));
                for (let e11 of ["stack", "shelf"]) for (let a6 of ["s", "x", "y"]) Math.abs(r3[e11][a6] - eT[e11][a6]) > 1e-4 ? (eT[e11][a6] += (r3[e11][a6] - eT[e11][a6]) * n7, t6 = true) : eT[e11][a6] = r3[e11][a6];
              }
              return ew.some((e11) => e11.leaving && e11.there <= 0) && (ew = ew.filter((e11) => !(e11.leaving && e11.there <= 0)), eb.coming = false, tu(), t6 = true), t6;
            })(t5);
            if (!er || !eb.on || eb.coming) return a4;
            let o4 = (function(e10) {
              if (!(null == er ? void 0 : er.ribbon)) return false;
              let t6 = false;
              if (ev.pop > 0 && (ev.pop = Math.max(0, ev.pop - e10 / 0.42), t6 = true), ev.nudge > 0 && (ev.nudge = Math.max(0, ev.nudge - e10 / 0.5), t6 = true), (null == ei ? void 0 : ei.mode) !== "untie" && ev.t !== ev.to) {
                let n6 = H ? 8 : ev.to > ev.t ? ev.t < 0.6 ? 1.3 : 0.4 : 3, a5 = ev.t;
                ev.t = ev.to > ev.t ? Math.min(ev.to, ev.t + e10 * n6) : Math.max(ev.to, ev.t - e10 * n6), 0 === ev.t && (ev.pull = null), ev.pull && ev.t > 0.5 && (ev.pull = null), a5 < 0.999 && ev.t >= 0.999 && (ev.left = true, eU({ tied: false }), ec && (es = { n: 0, wait: 0.15 })), t6 = true;
              }
              return eU({ tied: eF() && ev.to < 0.5 }), t6;
            })(t5) || a4;
            if (Math.abs(ep.to - ep.x) > 1e-3 ? (ep.x += (ep.to - ep.x) * (1 - Math.exp(-t5 * (H ? 30 : 5))), o4 = true) : ep.x = ep.to, em >= 0 && ((em += t5 / 1.1) > 1.3 && (em = -1), o4 = true), eh) return eh.t += t5, (eh.t - eh.wait) / (H ? 0.01 : 0.85) >= 1 && (eH(false), eh = null, er.ribbon && (ev.t = ev.to = 0, ev.pull = null, ev.drawn = "", ev.pop = +!H), eU({ torn: false, open: false, tied: !!er.ribbon, pulling: false })), true;
            for (let e10 of el) {
              let n6 = e10.fall;
              if (!n6 || n6.t >= 1) continue;
              n6.t = Math.min(1, n6.t + t5 / (H ? 0.01 : n6.time));
              let a5 = E(n6.t);
              n6.x = n6.to[0] * a5, n6.y = n6.to[1] * a5, n6.by = n6.turn * a5, o4 = true;
            }
            (null == ei ? void 0 : ei.mode) === "peel" && (ei.now = eG(ei.at));
            let r2 = 0, l4 = 0, i4 = null;
            if (null == ei ? void 0 : ei.flap) {
              let n6 = ei.flap;
              i4 = n6;
              let [a5, u4] = eX(n6, ei.now.x, ei.now.y), s3 = n6.fold;
              if (r2 = e1(n6, a5, u4 - ei.side, ei.grab, t5), l4 = Math.abs(n6.fold - s3), o4 = true, n6.torn >= n6.max - 0.75) {
                let t6 = ei.v || [0, 0];
                ei = null, delete e4.dataset.pulling, e5(n6, t6[0], t6[1]), te();
              }
            }
            if (eu) {
              eu.t += t5;
              let e10 = eu.flap;
              i4 = e10;
              let n6 = k(eu.t / eu.time, 0, 1), a5 = e10.fold;
              r2 = e1(e10, e10.u0 + S(n6) * eu.reach, eu.sway * Math.sin(3.1 * n6), 0.5 * e10.u0, t5), l4 = Math.abs(e10.fold - a5), o4 = true, (n6 >= 1 || e10.torn >= e10.max - 0.75) && (e5(e10, 900 * e10.dx, 900 * e10.dy), eu = null, te());
            }
            let s2 = 1 / Math.max(t5, 1e-3) / er.unit;
            for (let e10 of (null == u3 || u3({ rate: r2 * s2, move: l4 * s2, wide: i4 ? 2 * i4.wide / er.unit : 0, held: !!i4, pressure: null != (n5 = null == ei ? void 0 : ei.pressure) ? n5 : null }), es && !ei && !eu && (o4 = true, es.wait -= t5, es.wait <= 0 && (es.n < 9 && 0.93 > e42() && e6(true) ? (es.n++, es.wait = 0.14) : (ef = Math.max(ef, 1e-3), es = null))), ef > 0 && ef < 1 && (o4 = true, (ef = Math.min(1, ef + t5 / (H ? 0.01 : 0.34))) >= 1 && tt()), el)) !e10.held && !e10.fall && e10.rest && (function(e11, t6) {
              let n6 = 1 - Math.exp(-(11 * t6));
              if (e11.fold += (e11.torn - e11.fold) * (1 - Math.exp(-(15 * t6))), e11.r += (e11.rest.r - e11.r) * n6, e11.bend += (e11.rest.bend - e11.bend) * n6, e11.lean += (e11.rest.lean - e11.lean) * n6, e11.turn += (e11.rest.turn - e11.turn) * (1 - Math.exp(-t6 * (H ? 40 : 5.5))), H) e11.wrap += (e11.rest.wrap - e11.wrap) * n6;
              else for (let n7 = 0; n7 < 2; n7++) e11.wrapV += (-300 * (e11.wrap - e11.rest.wrap) - 12 * e11.wrapV) * (t6 / 2), e11.wrap += e11.wrapV * (t6 / 2);
              return Math.abs(e11.torn - e11.fold) > 0.05 || Math.abs(e11.wrap - e11.rest.wrap) > 2e-3 || Math.abs(e11.wrapV) > 0.01 || Math.abs(e11.r - e11.rest.r) > 0.02 || Math.abs(e11.lean - e11.rest.lean) > 2e-3 || Math.abs(e11.turn - e11.rest.turn) > 4e-3;
            })(e10, t5) && (o4 = true);
            return o4;
          })(n4);
          W2.viewport(0, 0, eo.w, eo.h), W2.clearColor(0, 0, 0, 0), W2.clear(W2.COLOR_BUFFER_BIT);
          let o3 = [eo.x + eo.wide / 2, eo.y + eo.wide * eo.tall / 2];
          er && eb.on && !eb.coming && (function(e10) {
            let { tex: t5, tall: n5 } = er;
            er.dirty.open && $(t5.open, er.open.canvas), er.dirty.torn && $(t5.torn, er.torn.canvas), er.dirty.open = er.dirty.torn = false;
            let a4 = E(k(ep.x, 0, 1)), o4 = [0, -0.012 * a4, 0.085 * a4, 1], i4 = 2.6 / (2.6 - o4[2]), u4 = [e10[0], e10[1], eo.wide, 0], s2 = ta(u4, [eo.w, eo.h], o4, n5), f2 = { fbo: null, w: eo.w, h: eo.h, shade: ea, common: s2 };
            tw(el.filter(tg), ta(u4, [eo.w, eo.h], [0, 0, 0, 1], n5));
            let { p: h2, u: c2 } = l3.ground;
            if (W2.useProgram(h2), W2.uniform4f(c2.uView, u4[0], u4[1] + o4[1] * eo.wide, u4[2], 0), W2.uniform2f(c2.uRes, eo.w, eo.h), W2.uniform2f(c2.uCard, 1, n5), W2.uniform1f(c2.uRadius, er.radius), W2.uniform1f(c2.uGrow, i4), W2.uniform2f(c2.uShift, 0, 0), W2.uniform1f(c2.uSpin, 0), W2.uniform1f(c2.uOff, a4), W2.uniform1f(c2.uDim, 1), W2.bindVertexArray(q), W2.drawArrays(W2.TRIANGLE_STRIP, 0, 4), to({ art: t5.art, under: t5.under, open: t5.open, torn: t5.torn, mask: [er.W, er.H], radius: er.radius }, f2, { clear: ef >= 1 ? 0 : ef, wrap: eh ? k((eh.t - eh.wait) / 0.85, 0, 1) : -1, shine: em }), er.ribbon && (ev.t < 0.999 || ev.left) && !eh) {
              !(function() {
                let { ribbon: e12 } = er, { a: t6, b: n6, c: a6 } = e8(ev.t), o5 = ev.pull && t6 < 1 ? ev.pull : null, r2 = "".concat(t6.toFixed(3), ":").concat(n6.toFixed(3), ":").concat(a6.toFixed(3), ":").concat(ev.first, ":").concat(o5 ? "".concat(o5[0].toFixed(3), ",").concat(o5[1].toFixed(3)) : "");
                if (r2 === ev.drawn) return;
                ev.drawn = r2;
                let l4 = e12.build({ first: ev.first, a: t6, b: n6, c: a6, pull: o5, way: ev.way });
                ev.layers = l4.layers, W2.bindBuffer(W2.ARRAY_BUFFER, Q), W2.bufferData(W2.ARRAY_BUFFER, l4.data, W2.DYNAMIC_DRAW);
              })();
              let e11 = e8(ev.t).c, a5 = e11 > 0 ? { ...f2, common: ta(u4, [eo.w, eo.h], [0, 0, 0, 1], n5) } : f2;
              tr({ ribbon: er.ribbon, tag: t5.tag, tall: n5 }, ev.layers, a5, { shift: (function() {
                let e12 = e8(ev.t).c;
                if (e12 <= 0) return [0, 0];
                let [t6, n6] = ev.way, [a6, o5] = [r.HM[0], r.HM[1] * er.tall], l4 = (Math.min(t6 > 1e-3 ? (1 - a6) / t6 : t6 < -1e-3 ? -a6 / t6 : 1 / 0, n6 > 1e-3 ? (er.tall - o5) / n6 : n6 < -1e-3 ? -o5 / n6 : 1 / 0, 2) + 0.14) * S(R(0.35, 1, e12));
                return [t6 * l4, n6 * l4];
              })(), off: 0.6 * R(0.3, 1, e11), fade: 1 - 0.999 * R(0.6, 1, ev.pop), grow: 1 + 0.05 * ev.pop * ev.pop, shiver: 0.05 * ev.nudge * Math.sin(20 * ev.nudge) });
            }
            tw(el.filter((e11) => !tg(e11)), s2);
          })(o3), (function(e10) {
            if (!ew.length) return;
            let t5 = td().filter((e11) => e11.fade > 4e-3 && eg.has(e11.m.key));
            if (!t5.length) return;
            let { p: n5, u: a4 } = l3.box;
            W2.useProgram(n5), W2.uniform4f(a4.uView, e10[0], e10[1], eo.wide, 0), W2.uniform2f(a4.uRes, eo.w, eo.h), W2.uniform1f(a4.uEye, T), W2.activeTexture(W2.TEXTURE0), W2.uniform1i(a4.uFace, 0), W2.bindVertexArray(q);
            let o4 = t5.filter((e11) => !e11.flying && !e11.shelved).sort((e11, t6) => e11.m.z - t6.m.z), r2 = t5.filter((e11) => !e11.flying && e11.shelved), i4 = o4[o4.length - 1], u4 = function(e11, t6, n6, o5, r3) {
              let l4 = arguments.length > 5 && void 0 !== arguments[5] ? arguments[5] : 0, i5 = tp(e11, t6, 0, n6)[0];
              i5 && tm(a4, i5.c, i5.a, i5.d, en, { from: [0, 0], along: [1, 0], over: [0, 1], kind: 2, lit: [o5, l4, 0], fade: r3 });
            }, s2 = (e11, t6) => ({ ...e11.pose, x: e11.pose.x + t6 * e11.pose.s, y: e11.pose.y + (e11.thick * Math.sin(e11.pose.pitch) + 0.5 * t6) * e11.pose.s, z: e11.pose.z - e11.thick * Math.cos(e11.pose.pitch) * e11.pose.s });
            if (o4.length) {
              let e11 = o4[0];
              u4(s2(e11, 0.04), e11.tall + 0.5, 1.5, 0.55, e11.fade);
            }
            if (r2.length) {
              let e11 = Math.min(...r2.map((e12) => e12.pose.x - e12.thick * e12.pose.s)), t6 = Math.max(...r2.map((e12) => e12.pose.x)), n6 = Math.max(...r2.map((e12) => e12.pose.y + e12.tall / 2 * e12.pose.s)), a5 = r2[0].pose.s;
              u4({ x: (e11 + t6) / 2 + 0.02 * a5, y: n6 + 8e-3 * a5, z: 0, pitch: 0, yaw: 0, roll: 0, s: 1 }, 0.15 * a5, t6 - e11 + 0.42 * a5, 0.6, r2[0].fade);
            }
            for (let e11 of [...o4, ...r2, ...t5.filter((e12) => e12.flying)]) {
              let t6 = eg.get(e11.m.key), n6 = e11.m.opened, r3 = n6 ? t6.under : t6.tex;
              for (let l4 of (e11.flying || e11.shelved || e11 === o4[0] || u4(s2(e11, 0.03), t6.tall + 0.1, 1.1, 0.44, e11.fade, 0.8), tp(e11.pose, t6.tall, e11.thick).reverse())) if ("top" === l4.side) {
                let t7 = !e11.flying && !e11.shelved && e11 !== i4;
                tm(a4, l4.c, l4.a, l4.d, r3, { from: l4.from, along: l4.along, over: l4.over, flip: +!n6, lit: [t7 ? 0.94 : 1, 0, 0], fade: e11.fade });
              } else if (n6 && "left" === l4.side) tm(a4, l4.c, l4.a, l4.d, (t6.spine || (t6.spine = t6.paint ? J(t6.paint(), { mips: true }) : t6.under), t6.spine), { from: [1, 0], along: [0, 1], over: [-1, 0], lit: [0.9 + 0.1 * k(l4.n[2], 0, 1), 0, 0], fade: e11.fade });
              else {
                let o5 = k(0.62 + 0.5 * (-0.55 * l4.n[0] + -0.6 * l4.n[1] + 0.58 * l4.n[2]), 0.56, 1);
                tm(a4, l4.c, l4.a, l4.d, n6 ? t6.under : t6.side, { from: l4.from, along: l4.along, over: l4.over, flip: +!n6, kind: +!!n6, lit: [o5, 0.16, e11.flying || e11.shelved || e11 === i4 ? 0 : 0.22], fade: e11.fade });
              }
            }
          })(o3), a3 && (eI = requestAnimationFrame(tb));
        }
        function tx() {
          eI || e_ || (ez = performance.now(), eI = requestAnimationFrame(tb));
        }
        function ty() {
          let n4 = e4.getBoundingClientRect(), a3 = t3.getBoundingClientRect();
          n4.width && a3.width && (eo.dpr = Math.min(window.devicePixelRatio || 1, 2), eo.w = Math.round(n4.width * eo.dpr), eo.h = Math.round(n4.height * eo.dpr), (O2.width !== eo.w || O2.height !== eo.h) && (O2.width = eo.w, O2.height = eo.h, ea.w = Math.ceil(eo.w / 2), ea.h = Math.ceil(eo.h / 2), W2.bindTexture(W2.TEXTURE_2D, ea.tex), W2.texImage2D(W2.TEXTURE_2D, 0, W2.RGBA8, ea.w, ea.h, 0, W2.RGBA, W2.UNSIGNED_BYTE, null), W2.bindFramebuffer(W2.FRAMEBUFFER, ea.fbo), W2.framebufferTexture2D(W2.FRAMEBUFFER, W2.COLOR_ATTACHMENT0, W2.TEXTURE_2D, ea.tex, 0), W2.bindFramebuffer(W2.FRAMEBUFFER, null)), eo.left = a3.left, eo.top = a3.top, eo.css = a3.width, eo.tall = a3.height / a3.width, eo.room = n4.width / a3.width, eo.x = (a3.left - n4.left) * eo.dpr, eo.y = (a3.top - n4.top) * eo.dpr, eo.wide = a3.width * eo.dpr, tx());
        }
        let tM = () => "arrange" === B2(), tT = () => eu || eh || es || ef > 0 || eb.coming;
        function tk(t4) {
          var n4, a3;
          if ("mouse" === t4.pointerType && 0 !== t4.button) return;
          if (!eb.on) {
            let e10 = tv(t4);
            eE(null), e10 && (null == N2 || N2(e10.slot));
            return;
          }
          if (!er || ei || eb.coming) return;
          if (tc() && !eu && !eh && !es && !(ef > 0 && ef < 1)) {
            let e10 = tv(t4);
            if (e10) {
              null == N2 || N2(e10.slot);
              return;
            }
          }
          let o3 = eG(t4);
          if (tM()) {
            (null == D2 ? void 0 : D2("down", o3, t4)) && (ei = { id: t4.pointerId, mode: "arrange" }, e4.dataset.pulling = "", null == (a3 = e4.setPointerCapture) || a3.call(e4, t4.pointerId));
            return;
          }
          if (!o3.on || tT() || ed) return;
          let l4 = { clientX: t4.clientX, clientY: t4.clientY };
          if (eF()) {
            if (ev.to > 0.5) return;
            if (!e7(o3)) {
              ev.nudge = 1, tx();
              return;
            }
            let n5 = o3.u - r.HM[0], a4 = (o3.v - r.HM[1]) * er.tall;
            ei = { id: t4.pointerId, mode: "untie", x0: t4.clientX, y0: t4.clientY, from: [n5, a4], far: 0, t0: ev.t }, ev.first = n5 < 0 ? "L" : "R", ev.to = ev.t, e4.dataset.pulling = "";
          } else ei = { id: t4.pointerId, mode: "peel", start: o3, now: o3, at: l4, flap: null, pressure: "pen" === t4.pointerType ? t4.pressure : null, v: [0, 0], when: performance.now() };
          null == (n4 = e4.setPointerCapture) || n4.call(e4, t4.pointerId), tx();
        }
        function tR(t4) {
          if (!eb.on) {
            let n5 = tv(t4);
            n5 ? e4.dataset.over = "" : delete e4.dataset.over;
            let a3 = [eo.left + eo.css / 2, eo.top + eo.css * eo.tall / 2];
            eS.tx = k((t4.clientX - a3[0]) / (1.2 * eo.css), -1, 1), eS.ty = k((t4.clientY - a3[1]) / (eo.css * eo.tall), -1, 1), eE(ek && (null == n5 ? void 0 : n5.opened) ? n5.slot : null), tx();
            return;
          }
          if (!er || eb.coming) return;
          let n4 = eG(t4);
          if (!ei) return void (tM() ? (null == D2 ? void 0 : D2("over", n4, t4)) ? e4.dataset.over = "" : delete e4.dataset.over : n4.on && !ed && (!eF() || e7(n4)) || tc() && tv(t4) ? e4.dataset.over = "" : delete e4.dataset.over);
          if (t4.pointerId === ei.id) {
            if ("arrange" === ei.mode) {
              null == D2 || D2("move", n4, t4);
              return;
            }
            if ("untie" === ei.mode) {
              let e10 = (t4.clientX - ei.x0) / eo.css, n5 = (t4.clientY - ei.y0) / eo.css, a3 = Math.hypot(e10, n5);
              if (ei.far = Math.max(ei.far, a3), a3 > 0.012) {
                ei.way = [e10 / a3, n5 / a3];
                let t5 = er.ribbon.tails[ev.first];
                ev.pull = [t5[0] + e10, t5[1] + n5];
              }
              ev.t = ev.to = k(ei.t0 + a3 / 0.42 * 0.6, 0, 0.6);
            } else {
              let a3 = performance.now(), o3 = Math.max(1, a3 - ei.when) / 1e3;
              ei.v = [0.5 * ei.v[0] + (n4.x - ei.now.x) / o3 * 0.5, 0.5 * ei.v[1] + (n4.y - ei.now.y) / o3 * 0.5], ei.when = a3, ei.at = { clientX: t4.clientX, clientY: t4.clientY }, ei.now = n4, "pen" === t4.pointerType && (ei.pressure = t4.pressure), ei.flap || (function() {
                let { start: t5, now: n5 } = ei, a4 = n5.x - t5.x, o4 = n5.y - t5.y, r2 = Math.hypot(a4, o4);
                if (r2 < 6) return;
                let l4 = { x: a4 / r2, y: o4 / r2 }, i4 = null, u4 = (function(e10, t6) {
                  for (let n6 = el.length - 1; n6 >= 0; n6--) {
                    let a5 = el[n6];
                    if (a5.fall) continue;
                    let o5 = Math.min(a5.fold, a5.torn), r3 = o5 - a5.u0;
                    if (r3 < 4) continue;
                    let [l5, i5] = eX(a5, e10, t6), u5 = eV(a5), s2 = null;
                    for (let e11 = 48; e11 >= 0; e11--) {
                      let t7 = r3 * e11 / 48, n7 = o5 + I(t7, u5)[0];
                      if (s2 && (s2.at - l5) * (n7 - l5) <= 0 && t7 > a5.r) {
                        let e12 = 1e-6 > Math.abs(s2.at - n7) ? 0 : (s2.at - l5) / (s2.at - n7), r4 = s2.s + (t7 - s2.s) * e12, u6 = o5 - r4, f2 = i5 - a5.lean * r4;
                        a5.data || (a5.data = a5.piece.ctx.getImageData(0, 0, a5.box.w, a5.box.h).data);
                        let h2 = Math.round(a5.ox + a5.dx * u6 + a5.nx * f2) - a5.box.x, c2 = Math.round(a5.oy + a5.dy * u6 + a5.ny * f2) - a5.box.y;
                        if (h2 >= 0 && c2 >= 0 && h2 < a5.box.w && c2 < a5.box.h && a5.data[(c2 * a5.box.w + h2) * 4 + 3] > 127) return { flap: a5, grab: u6 };
                        break;
                      }
                      s2 = { s: t7, at: n7 };
                    }
                  }
                  return null;
                })(t5.x, t5.y);
                if (u4) i4 = e$(u4.flap, u4.grab);
                else if (eW(t5.x, t5.y)) {
                  let e10 = (function(e11, t6, n6) {
                    for (let a5 = 0; a5 < n6; a5++) {
                      let n7 = e11.x + t6.x * a5, o5 = e11.y + t6.y * a5;
                      if (!eO(n7, o5)) break;
                      if (!eW(n7, o5)) return { x: n7, y: o5 };
                    }
                    return null;
                  })(t5, l4, r2 + 3);
                  e10 && (i4 = e0(e10, l4, false));
                } else {
                  let e10 = eJ(t5, l4, 48);
                  i4 = e10 ? e0(e10, l4, false) : e0(t5, l4, true);
                }
                i4 && (ei.flap = i4.flap, ei.grab = i4.grab, ei.side = eX(i4.flap, n5.x, n5.y)[1], e4.dataset.pulling = "", eU({ pulling: true, torn: true }));
              })();
            }
            tx();
          }
        }
        function tS(t4) {
          if (!ei || t4.pointerId !== ei.id) return;
          let n4 = ei;
          if (ei = null, delete e4.dataset.pulling, tx(), "arrange" === n4.mode) {
            null == D2 || D2("pointercancel" === t4.type ? "cancel" : "up", eG(t4), t4);
            return;
          }
          if ("untie" === n4.mode) return void (n4.far < 0.015 || ev.t > 0.2 ? (null == U2 || U2(), e9(1, n4.way && n4.far > 0.05 ? n4.way : void 0)) : e9(0));
          if (!n4.flap) return;
          let a3 = performance.now() - n4.when > 90;
          e5(n4.flap, a3 ? 0 : n4.v[0], a3 ? 0 : n4.v[1]), te();
        }
        function tE() {
          ei || delete e4.dataset.over, eS.tx = eS.ty = 0, eE(null), tx();
        }
        e4.addEventListener("pointerdown", tk), e4.addEventListener("pointermove", tR), e4.addEventListener("pointerup", tS), e4.addEventListener("pointercancel", tS), e4.addEventListener("pointerleave", tE);
        let tP = new ResizeObserver(ty);
        for (let n4 of (tP.observe(e4), tP.observe(t3), (null == (a2 = t3.parentElement) ? void 0 : a2.children) || [])) n4 !== t3 && tP.observe(n4);
        ty();
        let tA = () => {
          el.forEach(eD), el = [], ei = eu = es = eh = null, ef = 0, ec = false, ed = false, ev.left = false, ep = { x: 0, to: 0 }, em = -1, delete e4.dataset.pulling;
        };
        return { replace(e10) {
          var t4, n4;
          let { wrap: a3 = false, label: o3 = "", opened: r2 = false, key: l4 = "", slot: i4 = 0 } = arguments.length > 1 && void 0 !== arguments[1] ? arguments[1] : {}, [u4, s2] = e10.size, f2 = s2 / u4, h2 = Math.round(640 * f2);
          ty(), eb.on && er && er.slot !== i4 && (eP = { slot: er.slot, open: eL.open }), tA();
          let c2 = ew.find((e11) => e11.slot === i4);
          !c2 || H || a3 ? (ew = ew.filter((e11) => e11 !== c2), eb.coming = false) : (c2.from = null == (n4 = td().find((e11) => e11.m === c2)) ? void 0 : n4.place, c2.leaving = true, c2.open = r2, eb.coming = true), eb.on = true, ex.to = 0;
          let d2 = er;
          er = { gift: e10, key: l4, slot: i4, W: 640, H: h2, tall: f2, radius: e10.radius, back: e10.back, ribbon: e10.ribbon, salt: 0 | e10.salt, unit: Math.sqrt(640 * h2), area: 640 * h2, open: _(640, h2, true), torn: _(640, h2), scratch: _(640, h2), before: _(640, h2), openData: null, tex: { art: J(e10.art, { mips: true }), under: J(e10.under, { mips: true, premultiplied: true }), tag: (null == (t4 = e10.ribbon) ? void 0 : t4.tag) ? J(e10.ribbon.tag.canvas, { mips: true, premultiplied: true }) : null, open: null, torn: null }, dirty: { open: false, torn: false } }, eH(a3 && !H || r2), er.tex.open = J(er.open.canvas), er.tex.torn = J(er.torn.canvas), er.dirty.open = er.dirty.torn = false, d2 && eN(d2), ev.pull = null, ev.drawn = "", ev.nudge = 0, ev.pop = 0, r2 ? (ev.t = ev.to = 1, ed = true, ep = { x: 1, to: 1 }) : a3 && !H ? (eh = { t: 0, wait: 0.5 }, ev.t = ev.to = 1) : ev.t = ev.to = +!e10.ribbon, o3 && O2.setAttribute("aria-label", o3), ty(), tu(), eU({ ready: true, tied: !!e10.ribbon && !eh && !r2, torn: r2, open: r2, pulling: false }), tx();
        }, pile(e10) {
          ty();
          let t4 = new Set(e10.map((e11) => e11.slot));
          for (let n5 of (ew = ew.filter((e11) => e11.leaving || t4.has(e11.slot)), e10)) {
            eg.has(n5.key) || eg.set(n5.key, (function(e12) {
              var t5, n6;
              let [a3, o3] = e12.size, r2 = o3 / a3, l4 = k(Math.round(eo.wide), 360, 1024), i4 = Math.round(l4 * r2), u4 = tl(Math.ceil(l4 / 2), Math.ceil(i4 / 2)), s2 = J(e12.art), f2 = e12.paper ? J(e12.paper) : s2, h2 = (null == (t5 = e12.ribbon) ? void 0 : t5.tag) ? J(e12.ribbon.tag.canvas, { premultiplied: true }) : null, c2 = J(e12.under, { mips: true, premultiplied: true }), d2 = null == (n6 = e12.ribbon) ? void 0 : n6.build({ first: "R", a: 0, b: 0, pull: null });
              d2 && (W2.bindBuffer(W2.ARRAY_BUFFER, Q), W2.bufferData(W2.ARRAY_BUFFER, d2.data, W2.DYNAMIC_DRAW), ev.drawn = "");
              let p2 = (t6, n7, a4) => {
                let o4 = tl(l4, i4);
                W2.viewport(0, 0, l4, i4), W2.clearColor(0, 0, 0, 0), W2.clear(W2.COLOR_BUFFER_BIT);
                let s3 = { fbo: o4.fbo, w: l4, h: i4, shade: u4, common: ta([l4 / 2, i4 / 2, l4, 0], [l4, i4], [0, 0, 0, 1], r2) };
                return to({ art: t6, under: c2, open: en, torn: en, mask: [1, 1], radius: e12.radius }, s3, { clear: 0, wrap: -1, shine: -1 }), (null == n7 ? void 0 : n7.length) && tr({ ribbon: e12.ribbon, tag: a4 ? h2 : null, tall: r2 }, n7, s3, { shift: [0, 0], off: 0, fade: 1, grow: 1, shiver: 0 }), W2.deleteFramebuffer(o4.fbo), o4.tex;
              }, m2 = p2(s2, null == d2 ? void 0 : d2.layers, true), v2 = p2(f2, null == d2 ? void 0 : d2.layers.filter((e13) => "bands" === e13.name), false);
              return W2.bindFramebuffer(W2.FRAMEBUFFER, null), W2.viewport(0, 0, eo.w, eo.h), W2.deleteTexture(s2), f2 !== s2 && W2.deleteTexture(f2), h2 && W2.deleteTexture(h2), W2.deleteFramebuffer(u4.fbo), W2.deleteTexture(u4.tex), { tex: m2, side: v2, under: c2, tall: r2, radius: e12.radius, thick: e12.thick || 0.22, paint: e12.spine, spine: null };
            })(n5.gift));
            let e11 = ew.find((e12) => e12.slot === n5.slot);
            if (!e11) {
              let t5 = eP && eP.slot === n5.slot;
              e11 = { slot: n5.slot, z: null, sx: null, there: t5 && !H ? 0 : 1, open: !!t5 && eP.open, leaving: false }, ew.push(e11);
            }
            e11.leaving && !eb.coming && (e11.leaving = false), e11.key = n5.key, e11.opened && !n5.opened && (e11.z = null), e11.opened = !!n5.opened, e11.opened ? ey.has(e11.slot) || ey.set(e11.slot, ++eM) : ey.delete(e11.slot);
          }
          eP = null, ew.sort((e11, t5) => e11.slot - t5.slot);
          let n4 = 0;
          for (let e11 of ew) e11.leaving || e11.opened || (null === e11.z && e11.there >= 1 && (e11.z = -n4), n4 += x(e11.slot) * b[e11.slot % 5]);
          tu(), eU({ ready: true }), tx();
        }, away() {
          eb.on && er && (eP = { slot: er.slot, open: eL.open }), tA(), ei && (ei = null), eb.on = false, eb.coming = false, ew.forEach((e10) => e10.leaving = false), ex.to = 1, eU({ pulling: false }), tx();
        }, paper(e10, t4) {
          er && ($(er.tex.art, e10, { mips: true }), t4 && (er.back = t4), er.gift = { ...er.gift, art: e10 }, tx());
        }, book(e10) {
          er && ($(er.tex.under, e10, { mips: true, premultiplied: true }), er.gift = { ...er.gift, under: e10 }, tx());
        }, ribbon(e10) {
          er && (er.tex.tag && W2.deleteTexture(er.tex.tag), er.tex.tag = null, er.ribbon = e10, er.gift = { ...er.gift, ribbon: e10 }, ev.pull = null, ev.drawn = "", e10 ? (e10.tag && (er.tex.tag = J(e10.tag.canvas, { mips: true, premultiplied: true })), eL.torn || eh || (ev.t = ev.to = 0, ev.pop = 0.6 * !H)) : ev.t = ev.to = 1, eU({ tied: eF() }), tx());
        }, untie() {
          er && eF() && !eh && (null == U2 || U2(), e9(1));
        }, tear() {
          !er || ed || tT() || e6(false);
        }, unwrap() {
          !er || ed || eh || (ec = true, eF() ? (null == U2 || U2(), e9(1)) : es || 0 !== ef || (es = { n: 0, wait: 0 }), tx());
        }, fresh() {
          if (!er || eh) return;
          let e10 = eL.open;
          if (tA(), !e10 && !eL.torn) {
            er.ribbon && (ev.t = ev.to = 0, ev.pull = null, ev.drawn = "", ev.pop = +!H), eU({ tied: !!er.ribbon, pulling: false }), tx();
            return;
          }
          null == U2 || U2(), ev.t = ev.to = 1, eH(true), eh = { t: 0, wait: 0.05 }, eU({ pulling: false }), tx();
        }, destroy() {
          var t4;
          e_ = true, cancelAnimationFrame(eI), tP.disconnect(), e4.removeEventListener("pointerdown", tk), e4.removeEventListener("pointermove", tR), e4.removeEventListener("pointerup", tS), e4.removeEventListener("pointercancel", tS), e4.removeEventListener("pointerleave", tE), el.forEach(eD), er && eN(er), eg.forEach(ti), W2.deleteTexture(et), null == (t4 = W2.getExtension("WEBGL_lose_context")) || t4.loseContext(), O2.remove();
        } };
}
