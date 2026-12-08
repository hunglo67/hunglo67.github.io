/* Sở thích — mô hình 3D thật (three.js), tự dựng bằng code, không dùng ảnh có bản quyền.
   Bóng đá · Bi-a số 8 · Quân cờ vàng (TFT) · Khiên hextech (LoL).
   Chỉ tải three.js khi mục Sở thích sắp hiện ra; nếu máy không có WebGL thì giữ ảnh cũ. */

const tiles = [...document.querySelectorAll('.hobby-tile[data-hobby]')];
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}

if (tiles.length && hasWebGL()) {
  const section = document.getElementById('so-thich') || tiles[0];
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { io.disconnect(); start(); }
  }, { rootMargin: '600px 0px' });
  io.observe(section);
}

async function start() {
  const THREE = await import('three');
  const { RoomEnvironment } = await import('../vendor/three/RoomEnvironment.js');

  /* ---------- Vân bề mặt vẽ bằng canvas (ánh xạ đúng UV của SphereGeometry) ---------- */
  const sphereTexture = (W, H, shade) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'); const img = ctx.createImageData(W, H); const d = img.data;
    const b = document.createElement('canvas'); b.width = W; b.height = H;
    const bctx = b.getContext('2d'); const bimg = bctx.createImageData(W, H); const bd = bimg.data;
    for (let j = 0; j < H; j++) {
      const th = ((j + 0.5) / H) * Math.PI, st = Math.sin(th), ct = Math.cos(th);
      for (let i = 0; i < W; i++) {
        const ph = ((i + 0.5) / W) * Math.PI * 2;
        const x = -Math.cos(ph) * st, y = ct, z = Math.sin(ph) * st;
        const [r, g, bl, bump] = shade(x, y, z);
        const k = (j * W + i) * 4;
        d[k] = r; d[k + 1] = g; d[k + 2] = bl; d[k + 3] = 255;
        bd[k] = bd[k + 1] = bd[k + 2] = bump; bd[k + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0); bctx.putImageData(bimg, 0, 0);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const bumpMap = new THREE.CanvasTexture(b);
    return { map, bumpMap };
  };

  /* Quả bóng đá: 12 mảng ngũ giác đen + 20 lục giác trắng (Voronoi trên mặt cầu) */
  const footballTex = () => {
    const P = (1 + Math.sqrt(5)) / 2, n = (v) => { const l = Math.hypot(...v); return v.map((a) => a / l); };
    const pent = [], hex = [];
    for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) { pent.push(n([0, s1, s2 * P]), n([s1, s2 * P, 0]), n([s2 * P, 0, s1])); }
    for (const a of [-1, 1]) for (const b2 of [-1, 1]) for (const c2 of [-1, 1]) hex.push(n([a, b2, c2]));
    for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) { hex.push(n([0, s1 * P, s2 / P]), n([s1 * P, s2 / P, 0]), n([s2 / P, 0, s1 * P])); }
    const centers = [...pent.map((v) => [v, 1]), ...hex.map((v) => [v, 0])];
    return sphereTexture(1024, 512, (x, y, z) => {
      let b1 = -9, b2 = -9, isP = 0;
      for (const [v, p] of centers) {
        const dt = (x * v[0] + y * v[1] + z * v[2]) * (p ? 1.0 : 1.012);
        if (dt > b1) { b2 = b1; b1 = dt; isP = p; } else if (dt > b2) b2 = dt;
      }
      const edge = b1 - b2;                          // 0 ở đường may
      const seam = Math.min(1, edge / 0.012);         // độ rộng đường may
      const puff = Math.min(1, edge / 0.06);          // mảng da hơi phồng
      let col = isP ? [24, 24, 26] : [242, 242, 236];
      if (seam < 1) { const t = seam; col = col.map((c) => c * t + 40 * (1 - t)); }
      return [col[0], col[1], col[2], 60 + 195 * Math.sqrt(puff) * (0.35 + 0.65 * seam)];
    });
  };

  /* Bi số 8: đen bóng, vòng tròn trắng có số 8 */
  const eightTex = () => {
    const g = document.createElement('canvas'); g.width = g.height = 256;
    const gx = g.getContext('2d'); gx.fillStyle = '#fff'; gx.fillRect(0, 0, 256, 256);
    gx.fillStyle = '#111'; gx.font = '700 176px "Helvetica Neue", Helvetica, Arial, sans-serif'; gx.textAlign = 'center'; gx.textBaseline = 'middle';
    gx.fillText('8', 128, 136);
    const gd = gx.getImageData(0, 0, 256, 256).data;
    const R = Math.sin(0.42);
    return sphereTexture(1024, 512, (x, y, z) => {
      if (z > 0) {
        const r = Math.hypot(x, y) / R;
        if (r < 1.02) {
          const u = Math.round((x / R * 0.5 + 0.5) * 255), v = Math.round((-y / R * 0.5 + 0.5) * 255);
          const k = (Math.min(255, Math.max(0, v)) * 256 + Math.min(255, Math.max(0, u))) * 4;
          const a = Math.min(1, Math.max(0, (1.02 - r) / 0.03));
          const val = gd[k];
          const c = 14 + (Math.max(val, 14) - 14) * a;
          return [c, c, c * 0.99, 200];
        }
      }
      return [14, 14, 16, 200];
    });
  };

  /* ---------- Dựng từng mô hình ---------- */
  const builders = {
    football() {
      const { map, bumpMap } = footballTex();
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96),
        new THREE.MeshPhysicalMaterial({ map, bumpMap, bumpScale: 2.2, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35 }));
      m.rotation.set(0.35, 0, 0.2);
      return { obj: m, spin: 0.55 };
    },
    billiards() {
      const { map } = eightTex();
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96),
        new THREE.MeshPhysicalMaterial({ map, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03 }));
      m.rotation.set(-0.15, -0.35, 0.12);
      return { obj: m, spin: 0.45, sway: true };
    },
    tft() {
      const g = new THREE.Group();
      const gold = new THREE.MeshPhysicalMaterial({ color: 0xf1c24c, metalness: 1, roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.15 });
      const pts = [[0, 0], [0.62, 0], [0.62, 0.07], [0.55, 0.11], [0.56, 0.16], [0.46, 0.2], [0.36, 0.26], [0.27, 0.4], [0.21, 0.62],
        [0.19, 0.8], [0.32, 0.84], [0.34, 0.88], [0.2, 0.92], [0.24, 0.97], [0.3, 1.06], [0.31, 1.15], [0.27, 1.25], [0.18, 1.32], [0.08, 1.35], [0, 1.355]]
        .map(([x, y]) => new THREE.Vector2(x, y));
      const pawn = new THREE.Mesh(new THREE.LatheGeometry(pts, 96), gold);
      pawn.position.y = 0.1;
      const hexMat = new THREE.MeshPhysicalMaterial({ color: 0x2b2363, metalness: 0.3, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 });
      const rimMat = new THREE.MeshPhysicalMaterial({ color: 0xd9a93c, metalness: 1, roughness: 0.3 });
      const hexTile = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.02, 0.16, 6), hexMat); hexTile.position.y = 0.02;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.08, 0.08, 6), rimMat); rim.position.y = -0.08;
      g.add(hexTile, rim, pawn);
      g.position.y = -0.55; g.scale.setScalar(0.86);
      const wrap = new THREE.Group(); wrap.add(g); wrap.rotation.x = 0.22;
      return { obj: wrap, spinTarget: g, spin: 0.5 };
    },
    lol() {
      const g = new THREE.Group();
      const shape = (s) => {
        const sh = new THREE.Shape();
        sh.moveTo(0, 1.0 * s);
        sh.bezierCurveTo(0.35 * s, 0.86 * s, 0.62 * s, 0.9 * s, 0.82 * s, 0.82 * s);
        sh.bezierCurveTo(0.84 * s, 0.2 * s, 0.6 * s, -0.55 * s, 0, -1.0 * s);
        sh.bezierCurveTo(-0.6 * s, -0.55 * s, -0.84 * s, 0.2 * s, -0.82 * s, 0.82 * s);
        sh.bezierCurveTo(-0.62 * s, 0.9 * s, -0.35 * s, 0.86 * s, 0, 1.0 * s);
        return sh;
      };
      const ext = (s, depth, bevel) => new THREE.ExtrudeGeometry(shape(s), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 6, curveSegments: 48 });
      const gold = new THREE.MeshPhysicalMaterial({ color: 0xe3b453, metalness: 1, roughness: 0.25, clearcoat: 0.5 });
      const teal = new THREE.MeshPhysicalMaterial({ color: 0x0c3b48, metalness: 0.6, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 });
      const outer = new THREE.Mesh(ext(1, 0.16, 0.05), gold); outer.position.z = -0.1;
      const inner = new THREE.Mesh(ext(0.8, 0.12, 0.03), teal); inner.position.z = 0.02;
      // viên đá hextech phát sáng ở giữa
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0),
        new THREE.MeshPhysicalMaterial({ color: 0x38e8ff, emissive: 0x0aa9d6, emissiveIntensity: 1.6, metalness: 0, roughness: 0.05, transmission: 0.2, clearcoat: 1 }));
      gem.scale.set(0.8, 1.25, 0.5); gem.position.set(0, 0.08, 0.22);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 16, 64), gold); ring.position.set(0, 0.08, 0.17);
      g.add(outer, inner, ring, gem);
      g.scale.setScalar(0.92);
      return { obj: g, spin: 0.6, sway: true, gem };
    }
  };

  /* ---------- Mỗi ô một khung 3D ---------- */
  const scenes = [];
  for (const tile of tiles) {
    const build = builders[tile.dataset.hobby]; if (!build) continue;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); } catch (e) { continue; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const canvas = renderer.domElement; canvas.className = 'hobby-3d'; canvas.setAttribute('aria-hidden', 'true');
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(2.5, 3, 4); scene.add(key);
    const rimL = new THREE.DirectionalLight(0x22d37a, 0.9); rimL.position.set(-3, 1, -2); scene.add(rimL);
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50); camera.position.set(0, 0, 4.6);
    const item = build(); scene.add(item.obj);
    tile.appendChild(canvas); tile.classList.add('is-3d');
    const st = { tile, renderer, scene, camera, item, visible: true, hover: 0, hoverT: 0, px: 0, py: 0, rx: 0, ry: 0, angle: 0 };
    const resize = () => {
      const r = tile.getBoundingClientRect(); const s = Math.max(1, Math.round(r.width));
      renderer.setSize(s, Math.max(1, Math.round(r.height)), false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
    };
    resize(); new ResizeObserver(resize).observe(tile);
    tile.addEventListener('pointerenter', () => { st.hoverT = 1; });
    tile.addEventListener('pointerleave', () => { st.hoverT = 0; st.px = st.py = 0; });
    tile.addEventListener('pointermove', (e) => {
      const r = tile.getBoundingClientRect();
      st.px = ((e.clientX - r.left) / r.width - 0.5) * 2; st.py = ((e.clientY - r.top) / r.height - 0.5) * 2;
    });
    new IntersectionObserver(([en]) => { st.visible = en.isIntersecting; }).observe(tile);
    scenes.push(st);
  }
  if (!scenes.length) return;

  const draw = (st, t, dt) => {
    const { item } = st;
    st.hover += (st.hoverT - st.hover) * Math.min(1, dt * 6);
    st.angle += dt * item.spin * (1 + st.hover * 2.2);
    const target = item.spinTarget || item.obj;
    if (item.sway) { target.rotation.y = Math.sin(st.angle) * 0.6; } else { target.rotation.y = st.angle; }
    st.rx += (st.py * 0.35 - st.rx) * Math.min(1, dt * 5);
    st.ry += (st.px * 0.45 - st.ry) * Math.min(1, dt * 5);
    st.scene.rotation.set(st.rx, st.ry, 0);
    st.item.obj.position.y = Math.sin(t * 1.6) * 0.04;
    if (item.gem) item.gem.material.emissiveIntensity = 1.3 + Math.sin(t * 2.4) * 0.5;
    st.renderer.render(st.scene, st.camera);
  };

  if (reduce) { scenes.forEach((st) => draw(st, 0, 0)); return; }
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!document.hidden) scenes.forEach((st) => { if (st.visible) draw(st, now / 1000, dt); });
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
