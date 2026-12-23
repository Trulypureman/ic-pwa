/**
 * Name Tag: optional 3D view ("View in 3D").
 *
 * Three.js (public/lib/three.min.js, about 150 KB compressed) is loaded only
 * when a customer taps the button. The front of the plate uses the same
 * picture as the flat preview (drawn by name-tag.ts), so text, fonts and
 * emblems always match. Drag to spin; "Turn over" shows the pin, magnet or
 * special pin on the back. No spinning on its own under "reduce motion".
 */
import { loadScript } from '../../core/load-script';

declare const THREE: any;

/** What the 3D view needs to know about the tag being designed. */
export type TagLook = {
  /** Plate size in mm. */
  w: number;
  h: number;
  epoxy: boolean;
  /** 'Pin', 'Magnet' or 'Special pin'. */
  fitting: string;
  /** Draw the flat front, centred on (cx, cy), at k pixels per mm. */
  draw: (x: CanvasRenderingContext2D, cx: number, cy: number, k: number) => void;
};

export type Tag3D = { update: () => void; flip: () => void; close: () => void };

const PX_PER_MM = 20;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function canShow3d(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function roundedShape(w: number, h: number, r: number) {
  const S = new THREE.Shape(),
    x = -w / 2,
    y = -h / 2;
  S.moveTo(x + r, y);
  S.lineTo(x + w - r, y);
  S.quadraticCurveTo(x + w, y, x + w, y + r);
  S.lineTo(x + w, y + h - r);
  S.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  S.lineTo(x + r, y + h);
  S.quadraticCurveTo(x, y + h, x, y + h - r);
  S.lineTo(x, y + r);
  S.quadraticCurveTo(x, y, x + r, y);
  return S;
}

/** A flat face whose picture is stretched over the whole plate. */
function faceGeo(w: number, h: number, r: number) {
  const g = new THREE.ShapeGeometry(roundedShape(w, h, r), 12),
    p = g.attributes.position,
    uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w / 2) / w, (p.getY(i) + h / 2) / h);
  return g;
}

/** Soft studio light for the metal to reflect, drawn on a canvas (nothing to download). */
function studioLight(renderer: any) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const x = c.getContext('2d')!,
    g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#f2f5f4');
  g.addColorStop(0.5, '#8c9590');
  g.addColorStop(1, '#2a302d');
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 256);
  x.fillStyle = '#fff';
  x.fillRect(60, 40, 120, 26);
  x.fillRect(330, 52, 90, 20);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer),
    env = pm.fromEquirectangular(t).texture;
  t.dispose();
  pm.dispose();
  return env;
}

/** Load Three.js and show the tag in `canvas`. `look()` is read again on every update(). */
export async function open3d(canvas: HTMLCanvasElement, look: () => TagLook): Promise<Tag3D> {
  await loadScript('lib/three.min.js');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.environment = studioLight(renderer);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 0.5));
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(-40, 60, 90);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 0.8);
  rim.position.set(50, -30, -90);
  scene.add(rim);
  const cam = new THREE.PerspectiveCamera(30, 2, 1, 1000);
  const root = new THREE.Group();
  scene.add(root);

  const artC = document.createElement('canvas'),
    bumpC = document.createElement('canvas'),
    art = new THREE.CanvasTexture(artC),
    bump = new THREE.CanvasTexture(bumpC);
  art.encoding = THREE.sRGBEncoding;
  art.anisotropy = 4;

  let rotY = -0.35,
    rotX = 0.12,
    goalY = rotY,
    goalX = rotX,
    idle = !still(),
    raf = 0,
    plateW = 70,
    closed = false;

  /** The front picture, plus a height map so engraved letters sit lower than the plate. */
  function paintFaces(t: TagLook) {
    const W = Math.round(t.w * PX_PER_MM),
      H = Math.round(t.h * PX_PER_MM);
    for (const c of [artC, bumpC]) {
      c.width = W;
      c.height = H;
    }
    const a = artC.getContext('2d')!;
    t.draw(a, W / 2, H / 2, PX_PER_MM);
    const b = bumpC.getContext('2d')!;
    b.fillStyle = '#000';
    b.fillRect(0, 0, W, H);
    if (!t.epoxy) {
      // only the letters inside the border are cut into the plate
      const i = 0.9 * PX_PER_MM;
      b.save();
      b.beginPath();
      b.rect(i, i, W - 2 * i, H - 2 * i);
      b.clip();
      b.drawImage(artC, 0, 0);
      b.restore();
    }
    art.needsUpdate = bump.needsUpdate = true;
  }

  function clearRoot() {
    for (const o of [...root.children]) {
      root.remove(o);
      o.geometry?.dispose();
      o.material?.dispose();
    }
  }

  function build() {
    const t = look(),
      T = 1.6,
      r = t.epoxy ? 1.6 : 1.2;
    plateW = t.w;
    clearRoot();
    paintFaces(t);
    const add = (geo: any, mat: any, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      root.add(m);
      return m;
    };
    // the plate's edge
    add(
      new THREE.ExtrudeGeometry(roundedShape(t.w, t.h, r), {
        depth: T,
        bevelEnabled: true,
        bevelThickness: 0.25,
        bevelSize: 0.25,
        bevelSegments: 3,
        curveSegments: 12,
      }),
      new THREE.MeshStandardMaterial({
        color: t.epoxy ? 0xc9962e : 0xb9bec2,
        metalness: 0.9,
        roughness: 0.32,
      }),
      0,
      0,
      -T / 2,
    );
    // front: engraved letters cut in, or a glossy epoxy finish
    add(
      faceGeo(t.w, t.h, r),
      t.epoxy
        ? new THREE.MeshPhysicalMaterial({
            map: art,
            metalness: 0.35,
            roughness: 0.2,
            clearcoat: 1,
            clearcoatRoughness: 0.04,
          })
        : new THREE.MeshStandardMaterial({
            map: art,
            bumpMap: bump,
            bumpScale: -0.9,
            metalness: 0.55,
            roughness: 0.38,
          }),
      0,
      0,
      T / 2 + 0.26,
    );
    if (t.epoxy) {
      const dome = add(
        new THREE.SphereGeometry(1, 48, 16),
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.05,
          roughness: 0.02,
          clearcoat: 1,
        }),
        0,
        0,
        T / 2 + 0.27,
      );
      dome.scale.set(t.w / 2 - 1.2, t.h / 2 - 1.2, 0.9);
    }
    // back plate and fitting
    add(
      faceGeo(t.w, t.h, r),
      new THREE.MeshStandardMaterial({ color: 0xc4c9cc, metalness: 0.85, roughness: 0.45 }),
      0,
      0,
      -T / 2 - 0.26,
    ).rotation.y = Math.PI;
    const steel = () => new THREE.MeshStandardMaterial({ color: 0xe3e6e8, metalness: 1, roughness: 0.25 }),
      zb = -T / 2 - 0.3;
    if (t.fitting == 'Magnet') {
      for (const s of [-1, 1])
        add(
          new THREE.BoxGeometry(t.w * 0.2, t.h * 0.45, 2.4),
          new THREE.MeshStandardMaterial({ color: 0x1d2022, metalness: 0.4, roughness: 0.5 }),
          s * t.w * 0.17,
          0,
          zb - 1.2,
        );
    } else if (t.fitting == 'Special pin') {
      for (const s of [-1, 1]) {
        add(new THREE.CylinderGeometry(0.5, 0.5, 6, 12), steel(), s * t.w * 0.28, 0, zb - 3).rotation.x =
          Math.PI / 2;
        add(
          new THREE.CylinderGeometry(2.6, 2.6, 1.4, 24),
          new THREE.MeshStandardMaterial({ color: 0x2a2d2f, metalness: 0.3, roughness: 0.5 }),
          s * t.w * 0.28,
          0,
          zb - 5.5,
        ).rotation.x = Math.PI / 2;
      }
    } else {
      add(new THREE.BoxGeometry(t.w * 0.7, t.h * 0.12, 0.8), steel(), 0, 0, zb - 0.4);
      add(
        new THREE.CylinderGeometry(0.35, 0.35, t.w * 0.62, 12),
        steel(),
        -t.w * 0.02,
        -t.h * 0.12,
        zb - 1.1,
      ).rotation.z = Math.PI / 2;
      add(new THREE.BoxGeometry(4.5, 3.4, 2.2), steel(), t.w * 0.28, -t.h * 0.1, zb - 1.1);
    }
    size();
  }

  function size() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.position.set(0, 0, Math.max(plateW * 1.5, (plateW * 1.55) / cam.aspect));
    cam.updateProjectionMatrix();
    kick();
  }

  function frame() {
    raf = 0;
    if (closed) return;
    if (idle) goalY += 0.004;
    rotY += (goalY - rotY) * 0.12;
    rotX += (goalX - rotX) * 0.12;
    root.rotation.set(rotX, rotY, 0);
    renderer.render(scene, cam);
    if (idle || Math.abs(goalY - rotY) > 0.001 || Math.abs(goalX - rotX) > 0.001) kick();
  }
  function kick() {
    if (!raf && !closed && !document.hidden) raf = requestAnimationFrame(frame);
  }

  // drag to spin
  let down: { x: number; y: number; gy: number; gx: number } | null = null;
  const onDown = (e: PointerEvent) => {
    idle = false;
    down = { x: e.clientX, y: e.clientY, gy: goalY, gx: goalX };
    canvas.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!down) return;
    goalY = down.gy + (e.clientX - down.x) * 0.012;
    goalX = Math.max(-0.9, Math.min(0.9, down.gx + (e.clientY - down.y) * 0.01));
    kick();
  };
  const onUp = () => (down = null);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  document.addEventListener('visibilitychange', kick);
  const resize = new ResizeObserver(size);
  resize.observe(canvas);

  build();

  return {
    update: build,
    flip() {
      idle = false;
      goalY = Math.round(goalY / Math.PI) * Math.PI + Math.PI;
      goalX = 0.08;
      kick();
    },
    close() {
      closed = true;
      cancelAnimationFrame(raf);
      resize.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      document.removeEventListener('visibilitychange', kick);
      clearRoot();
      art.dispose();
      bump.dispose();
      scene.environment?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
