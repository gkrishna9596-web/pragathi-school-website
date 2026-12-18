/**
 * Home hero — WebGL photo slideshow (Three.js)
 * Photos dissolve into each other through an animated noise mask,
 * with a soft liquid distortion that follows the mouse.
 * Falls back to the CSS background image if WebGL is unavailable.
 */
import * as THREE from "../assets/vendor/three.module.min.js";

const root = document.querySelector("[data-hero-gl]");
if (root) init(root);

function init(el) {
  const slides = JSON.parse(el.dataset.slides);
  const captions = JSON.parse(el.dataset.captions || "[]");
  const DURATION = 6000;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: "high-performance" });
  } catch (e) {
    return; // keep CSS background fallback
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const loader = new THREE.TextureLoader();

  const uniforms = {
    uTex1: { value: null },
    uTex2: { value: null },
    uRatio1: { value: new THREE.Vector2(1, 1) },
    uRatio2: { value: new THREE.Vector2(1, 1) },
    uProgress: { value: 0 },
    uTime: { value: 0 },
    uZoom: { value: 0 },
    uMouse: { value: new THREE.Vector2(0.5, 0.5) },
    uHover: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D uTex1, uTex2;
      uniform vec2 uRatio1, uRatio2, uMouse, uRes;
      uniform float uProgress, uTime, uZoom, uHover;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.02; a *= 0.5; }
        return v;
      }
      vec2 cover(vec2 uv, vec2 ratio, float zoom) {
        vec2 c = (uv - 0.5) * ratio * (1.0 - zoom) + 0.5;
        return c;
      }

      void main() {
        vec2 uv = vUv;
        float aspect = uRes.x / uRes.y;

        // liquid ripple around the mouse
        vec2 m = uMouse;
        vec2 d = uv - m; d.x *= aspect;
        float dist = length(d);
        float ripple = sin(dist * 22.0 - uTime * 2.4) * exp(-dist * 5.0) * 0.006 * uHover;
        uv += normalize(d + 1e-5) * ripple;

        // slow drift so the picture always breathes
        float n = fbm(uv * 3.0 + vec2(uTime * 0.04, -uTime * 0.03));

        // transition mask
        float p = uProgress * 1.5 - 0.25;
        float mask = 1.0 - smoothstep(p - 0.18, p + 0.18, n);

        vec2 uv1 = cover(uv, uRatio1, uZoom) + (n - 0.5) * 0.18 * mask;
        vec2 uv2 = cover(uv, uRatio2, 0.0) - (n - 0.5) * 0.18 * (1.0 - mask);

        // gentle chromatic shift on the moving edge
        float edge = mask * (1.0 - mask) * 4.0;
        vec2 shift = vec2(0.006 * edge, 0.0);
        vec4 a = vec4(texture2D(uTex1, uv1 + shift).r, texture2D(uTex1, uv1).g, texture2D(uTex1, uv1 - shift).b, 1.0);
        vec4 b = vec4(texture2D(uTex2, uv2 + shift).r, texture2D(uTex2, uv2).g, texture2D(uTex2, uv2 - shift).b, 1.0);

        vec4 col = mix(a, b, mask);
        // bright seam on the dissolving edge
        col.rgb += vec3(0.75, 0.12, 0.5) * edge * 0.18;
        gl_FragColor = col;
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  scene.add(mesh);

  const textures = [];
  let current = 0;
  let transitioning = false;
  let slideStart = performance.now();

  function ratioFor(tex) {
    const img = tex.image;
    const w = el.clientWidth, h = el.clientHeight;
    const ir = img.width / img.height, vr = w / h;
    return vr > ir ? new THREE.Vector2(1, ir / vr) : new THREE.Vector2(vr / ir, 1);
  }
  function updateRatios() {
    if (uniforms.uTex1.value) uniforms.uRatio1.value.copy(ratioFor(uniforms.uTex1.value));
    if (uniforms.uTex2.value) uniforms.uRatio2.value.copy(ratioFor(uniforms.uTex2.value));
  }
  function resize() {
    const w = el.clientWidth, h = el.clientHeight;
    renderer.setSize(w, h, false);
    uniforms.uRes.value.set(w, h);
    updateRatios();
  }

  function load(src) {
    return new Promise((res) => loader.load(src, (t) => {
      t.minFilter = THREE.LinearFilter;
      t.generateMipmaps = false;
      res(t);
    }));
  }

  const counterEl = document.querySelector("[data-hero-index]");
  const captionEl = document.querySelector("[data-hero-caption]");
  const barEl = document.querySelector("[data-hero-bar]");

  function setMeta(i) {
    if (counterEl) counterEl.textContent = String(i + 1).padStart(2, "0");
    if (captionEl && window.gsap) {
      gsap.to(captionEl.firstElementChild, { yPercent: -100, duration: .5, ease: "power3.in", onComplete() {
        captionEl.firstElementChild.textContent = captions[i] || "";
        gsap.fromTo(captionEl.firstElementChild, { yPercent: 100 }, { yPercent: 0, duration: .7, ease: "power3.out" });
      }});
    } else if (captionEl) captionEl.firstElementChild.textContent = captions[i] || "";
  }

  function next() {
    if (transitioning || textures.length < 2) return;
    transitioning = true;
    const n = (current + 1) % textures.length;
    uniforms.uTex2.value = textures[n];
    updateRatios();
    setMeta(n);
    const done = () => {
      uniforms.uTex1.value = textures[n];
      uniforms.uZoom.value = 0;
      uniforms.uProgress.value = 0;
      updateRatios();
      current = n;
      transitioning = false;
      slideStart = performance.now();
    };
    if (window.gsap) gsap.to(uniforms.uProgress, { value: 1, duration: 2.2, ease: "power2.inOut", onComplete: done });
    else { uniforms.uProgress.value = 1; done(); }
  }

  // mouse
  const target = new THREE.Vector2(0.5, 0.5);
  let hoverTarget = 0;
  el.parentElement.addEventListener("pointermove", (e) => {
    const r = el.getBoundingClientRect();
    target.set((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height);
    hoverTarget = 1;
  });
  el.parentElement.addEventListener("pointerleave", () => { hoverTarget = 0; });

  // only render while visible
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(el);

  const clock = new THREE.Clock();
  function tick() {
    requestAnimationFrame(tick);
    if (!visible || !uniforms.uTex1.value) return;
    const t = clock.getElapsedTime();
    uniforms.uTime.value = t;
    uniforms.uMouse.value.lerp(target, 0.06);
    uniforms.uHover.value += (hoverTarget - uniforms.uHover.value) * 0.04;
    const elapsed = performance.now() - slideStart;
    if (!transitioning) {
      uniforms.uZoom.value = Math.min(elapsed / DURATION, 1) * 0.06;
      if (barEl) barEl.style.transform = `scaleX(${Math.min(elapsed / DURATION, 1)})`;
      if (elapsed > DURATION && !reduced) next();
    }
    renderer.render(scene, camera);
  }

  // load first image fast, rest in background
  load(slides[0]).then((t0) => {
    textures[0] = t0;
    uniforms.uTex1.value = t0;
    resize();
    el.classList.add("is-ready");
    tick();
    Promise.all(slides.slice(1).map(load)).then((rest) => { textures.push(...rest); });
  });

  window.addEventListener("resize", resize);
}
