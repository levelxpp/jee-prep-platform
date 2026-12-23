"use client";

import { useEffect, useRef, useState } from "react";
import type { Family } from "./Elements";

export type CityItem = {
  id: string; n: number; symbol: string; name: string; family: Family;
  acc: number | null; attempts: number; rating: number; questions: number;
};

// The periodic table raised into 3D: each chapter is a tower, taller where your accuracy is higher.
export default function ChapterCity3D({ items, onPick, disabled }: { items: CityItem[]; onPick: (it: CityItem) => void; disabled?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const pickRef = useRef(onPick);
  const disRef = useRef(disabled);
  useEffect(() => { pickRef.current = onPick; disRef.current = disabled; }, [onPick, disabled]);
  const [hover, setHover] = useState<{ it: CityItem; x: number; y: number } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const THREE = await import("three");
      const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
      const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
      if (disposed) return;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setFailed(true); return; }
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

      const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);

      // layout: families side by side, 3 columns each, like the 2D table
      const fams: string[] = [];
      items.forEach((it) => { if (!fams.includes(it.family.key)) fams.push(it.family.key); });
      const COLS = 3; const STEP = 1.18; const GAP = 1.1;
      const pos = new Map<string, { x: number; z: number }>();
      let x0 = 0; let maxRows = 0;
      fams.forEach((f) => {
        const list = items.filter((i) => i.family.key === f);
        list.forEach((it, k) => pos.set(it.id, { x: x0 + (k % COLS) * STEP, z: Math.floor(k / COLS) * STEP }));
        maxRows = Math.max(maxRows, Math.ceil(list.length / COLS));
        x0 += COLS * STEP + GAP;
      });
      const width = x0 - GAP - STEP + 1;
      const depth = (maxRows - 1) * STEP + 1;
      const cx = (width - 1) / 2; const cz = (depth - 1) / 2;

      // floor
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(width + 6, depth + 6), new THREE.ShadowMaterial({ opacity: 0.12 }));
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);
      const grid = new THREE.GridHelper(Math.max(width, depth) + 6, Math.round(Math.max(width, depth) + 6), 0xdfe3ec, 0xeef0f5);
      (grid.material as InstanceType<typeof THREE.Material>).transparent = true;
      (grid.material as InstanceType<typeof THREE.Material>).opacity = 0.9;
      scene.add(grid);

      const faceTex = (it: CityItem) => {
        const c = document.createElement("canvas"); c.width = c.height = 256;
        const g = c.getContext("2d")!;
        g.fillStyle = it.attempts ? it.family.ink : "#ffffff"; g.fillRect(0, 0, 256, 256);
        g.fillStyle = it.attempts ? "#ffffff" : it.family.ink;
        g.font = "600 34px Geist, system-ui, sans-serif"; g.textBaseline = "top"; g.fillText(String(it.n), 22, 20);
        if (it.attempts) { g.textAlign = "right"; g.fillText(String(it.rating), 234, 20); g.textAlign = "left"; }
        g.font = "800 118px 'Bricolage Grotesque Variable', system-ui, sans-serif"; g.textBaseline = "middle"; g.fillText(it.symbol, 20, 140);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
        return t;
      };

      const meshes: InstanceType<typeof THREE.Mesh>[] = [];
      const towers: { mesh: InstanceType<typeof THREE.Mesh>; h: number; grow: number }[] = [];
      const geo = new THREE.BoxGeometry(1, 1, 1);
      items.forEach((it, i) => {
        const p = pos.get(it.id)!;
        const h = it.attempts ? 0.45 + ((it.acc ?? 0) / 100) * 2.6 : 0.22;
        const side = new THREE.MeshPhysicalMaterial({ color: it.attempts ? it.family.ink : it.family.line, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 });
        const top = new THREE.MeshPhysicalMaterial({ map: faceTex(it), roughness: 0.35, clearcoat: 0.4 });
        const m = new THREE.Mesh(geo, [side, side, top, side, side, side]);
        m.position.set(p.x - cx, h / 2, p.z - cz);
        m.scale.set(1, reduce ? h : 0.001, 1);
        m.castShadow = true; m.receiveShadow = true;
        m.userData = { it, side, h };
        scene.add(m);
        meshes.push(m);
        towers.push({ mesh: m, h, grow: i * 0.035 });
      });

      scene.add(new THREE.HemisphereLight("#ffffff", "#d9deea", 0.9));
      const sun = new THREE.DirectionalLight("#ffffff", 1.6);
      sun.position.set(-6, 12, 8);
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      const s = Math.max(width, depth);
      Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s });
      scene.add(sun);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.enablePan = false;
      controls.minPolarAngle = 0.25; controls.maxPolarAngle = 1.25;
      controls.autoRotate = !reduce; controls.autoRotateSpeed = 0.6;
      controls.minDistance = 6; controls.maxDistance = 40;
      controls.target.set(0, 1.1, 0);
      camera.position.set(width * 0.08, Math.max(width, depth) * 0.62 + 1.5, Math.max(width, depth) * 0.95);

      const size = () => {
        const w = el.clientWidth || 1; const h = el.clientHeight || 1;
        renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      };
      size();
      const ro = new ResizeObserver(size); ro.observe(el);

      const ray = new THREE.Raycaster(); const mouse = new THREE.Vector2();
      let hovered: InstanceType<typeof THREE.Mesh> | null = null;
      let downAt = { x: 0, y: 0 };
      const hit = (ev: PointerEvent) => {
        const b = renderer.domElement.getBoundingClientRect();
        mouse.set(((ev.clientX - b.left) / b.width) * 2 - 1, -((ev.clientY - b.top) / b.height) * 2 + 1);
        ray.setFromCamera(mouse, camera);
        return { m: (ray.intersectObjects(meshes)[0]?.object as InstanceType<typeof THREE.Mesh>) ?? null, b };
      };
      const onMove = (ev: PointerEvent) => {
        const { m, b } = hit(ev);
        if (hovered && hovered !== m) (hovered.userData.side as InstanceType<typeof THREE.MeshPhysicalMaterial>).emissive.set(0x000000);
        hovered = m;
        if (m) {
          (m.userData.side as InstanceType<typeof THREE.MeshPhysicalMaterial>).emissive.set(0x2d3fe0).multiplyScalar(0.35);
          renderer.domElement.style.cursor = "pointer";
          setHover({ it: m.userData.it, x: ev.clientX - b.left, y: ev.clientY - b.top });
          controls.autoRotate = false;
        } else {
          renderer.domElement.style.cursor = "grab";
          setHover(null);
        }
      };
      const onLeave = () => { setHover(null); if (hovered) (hovered.userData.side as InstanceType<typeof THREE.MeshPhysicalMaterial>).emissive.set(0x000000); hovered = null; controls.autoRotate = !reduce; };
      const onDown = (ev: PointerEvent) => { downAt = { x: ev.clientX, y: ev.clientY }; };
      const onUp = (ev: PointerEvent) => {
        if (Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y) > 5 || disRef.current) return;
        const { m } = hit(ev);
        if (m) pickRef.current(m.userData.it);
      };
      const cv = renderer.domElement;
      cv.addEventListener("pointermove", onMove);
      cv.addEventListener("pointerleave", onLeave);
      cv.addEventListener("pointerdown", onDown);
      cv.addEventListener("pointerup", onUp);

      let visible = true;
      const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; }); io.observe(el);
      const clock = new THREE.Clock();
      let raf = 0;
      const frame = () => {
        raf = requestAnimationFrame(frame);
        if (!visible || document.hidden) return;
        const t = clock.getElapsedTime();
        towers.forEach((tw) => {
          const k = Math.min(1, Math.max(0, (t - tw.grow) / 0.9));
          const e = 1 - Math.pow(1 - k, 3);
          const hh = Math.max(0.001, tw.h * e);
          tw.mesh.scale.y = hh; tw.mesh.position.y = hh / 2;
        });
        controls.update();
        renderer.render(scene, camera);
      };
      frame();

      cleanup = () => {
        cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); controls.dispose();
        cv.removeEventListener("pointermove", onMove); cv.removeEventListener("pointerleave", onLeave);
        cv.removeEventListener("pointerdown", onDown); cv.removeEventListener("pointerup", onUp);
        meshes.forEach((m) => (m.material as InstanceType<typeof THREE.MeshPhysicalMaterial>[]).forEach((mat) => { mat.map?.dispose(); mat.dispose(); }));
        geo.dispose(); floor.geometry.dispose(); pmrem.dispose(); renderer.dispose(); cv.remove();
      };
    })();
    return () => { disposed = true; cleanup(); };
  }, [items]);

  if (failed) return <div className="jg-wait">3D view needs WebGL, which this browser has turned off. The table view shows the same chapters.</div>;
  return (
    <div className="jg-city" ref={host}>
      <div className="jg-city-help">Drag to turn. Scroll to zoom. Click a tower to drill it.</div>
      {hover && (
        <div className="jg-city-tip" style={{ left: hover.x, top: hover.y }}>
          <b>{hover.it.name}</b>
          <span>{hover.it.attempts ? `${hover.it.acc}% accuracy · rating ${hover.it.rating}` : "Not started"} · {hover.it.questions} Qs</span>
          <span className="go">Click to drill 10 questions</span>
        </div>
      )}
    </div>
  );
}
