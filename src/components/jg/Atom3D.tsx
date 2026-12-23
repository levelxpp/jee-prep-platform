"use client";

import { useEffect, useRef } from "react";

// The rating atom: one electron shell per tier reached. Drawn with three.js, loaded on the client only.
export default function Atom3D({ shells, accent = "#2d3fe0", className }: { shells: number; accent?: string; className?: string }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const THREE = await import("three");
      const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
      if (disposed) return;

      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      } catch {
        return; // no WebGL: the hero still reads fine without the atom
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

      const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
      camera.position.set(0, 0.4, 9);

      const root = new THREE.Group();
      scene.add(root);

      // nucleus: a tight cluster of glossy spheres
      const brand = new THREE.Color(accent);
      const mark = new THREE.Color("#ffd43b");
      const ballGeo = new THREE.SphereGeometry(0.34, 40, 40);
      const protonMat = new THREE.MeshPhysicalMaterial({ color: brand, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1, metalness: 0.05 });
      const neutronMat = new THREE.MeshPhysicalMaterial({ color: mark, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 });
      const nucleus = new THREE.Group();
      const pts = 13;
      for (let i = 0; i < pts; i++) {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / pts);
        const th = Math.PI * (1 + Math.sqrt(5)) * i;
        const r = i === 0 ? 0 : 0.42;
        const m = new THREE.Mesh(ballGeo, i % 2 ? neutronMat : protonMat);
        m.position.set(r * Math.cos(th) * Math.sin(phi), r * Math.sin(th) * Math.sin(phi), r * Math.cos(phi));
        nucleus.add(m);
      }
      root.add(nucleus);

      // shells
      const n = 6;
      const lit = Math.max(1, Math.min(6, shells));
      const dimMat = new THREE.MeshBasicMaterial({ color: "#dfe3ee", transparent: true, opacity: 0.6 });
      const ringMat = new THREE.MeshPhysicalMaterial({ color: brand, roughness: 0.3, metalness: 0.1, transparent: true, opacity: 0.55 });
      const eMat = new THREE.MeshPhysicalMaterial({ color: brand, emissive: brand, emissiveIntensity: 0.55, roughness: 0.2, clearcoat: 1 });
      const eGeo = new THREE.SphereGeometry(0.13, 24, 24);
      const orbits: { pivot: InstanceType<typeof THREE.Group>; e: InstanceType<typeof THREE.Mesh>[]; r: number; speed: number; phase: number }[] = [];
      for (let i = 0; i < n; i++) {
        const r = 1.55 + i * 0.42;
        const pivot = new THREE.Group();
        pivot.rotation.set((i * Math.PI) / n + 0.5, (i * 1.7) % Math.PI, (i * 0.9) % Math.PI);
        const on = i < lit;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r, on ? 0.022 : 0.012, 12, 160), on ? ringMat : dimMat);
        pivot.add(ring);
        const e: InstanceType<typeof THREE.Mesh>[] = [];
        const count = !on ? 0 : i === 0 ? 1 : 2;
        for (let k = 0; k < count; k++) { const m = new THREE.Mesh(eGeo, eMat); pivot.add(m); e.push(m); }
        root.add(pivot);
        orbits.push({ pivot, e, r, speed: 0.9 - i * 0.09, phase: i * 1.3 });
      }

      scene.add(new THREE.HemisphereLight("#ffffff", "#dfe3ef", 1.1));
      const key = new THREE.DirectionalLight("#ffffff", 1.4);
      key.position.set(4, 6, 6);
      scene.add(key);

      const size = () => {
        const w = el.clientWidth || 1; const h = el.clientHeight || 1;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.position.z = 10.5;
        camera.updateProjectionMatrix();
      };
      size();
      const ro = new ResizeObserver(size);
      ro.observe(el);

      const target = { x: 0, y: 0 };
      const onMove = (ev: PointerEvent) => {
        const b = el.getBoundingClientRect();
        target.x = ((ev.clientX - b.left) / b.width - 0.5) * 0.9;
        target.y = ((ev.clientY - b.top) / b.height - 0.5) * 0.6;
      };
      window.addEventListener("pointermove", onMove, { passive: true });

      let visible = true;
      const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; });
      io.observe(el);

      const clock = new THREE.Clock();
      let raf = 0;
      const frame = () => {
        raf = requestAnimationFrame(frame);
        if (!visible || document.hidden) return;
        const t = clock.getElapsedTime();
        orbits.forEach((o) => o.e.forEach((m, k) => {
          const a = t * o.speed + o.phase + (k * Math.PI);
          m.position.set(Math.cos(a) * o.r, Math.sin(a) * o.r, 0);
        }));
        nucleus.rotation.y = t * 0.35;
        nucleus.rotation.x = Math.sin(t * 0.4) * 0.2;
        root.rotation.y += (target.x + t * 0.08 - root.rotation.y) * 0.05;
        root.rotation.x += (target.y - root.rotation.x) * 0.05;
        renderer.render(scene, camera);
      };
      if (reduce) {
        orbits.forEach((o) => o.e.forEach((m, k) => m.position.set(Math.cos(o.phase + k * Math.PI) * o.r, Math.sin(o.phase + k * Math.PI) * o.r, 0)));
        root.rotation.set(0.25, -0.4, 0);
        renderer.render(scene, camera);
      } else frame();

      cleanup = () => {
        cancelAnimationFrame(raf);
        ro.disconnect(); io.disconnect();
        window.removeEventListener("pointermove", onMove);
        scene.traverse((o) => {
          const m = o as InstanceType<typeof THREE.Mesh>;
          if (m.geometry) m.geometry.dispose();
        });
        [protonMat, neutronMat, ringMat, eMat, dimMat].forEach((m) => m.dispose());
        pmrem.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => { disposed = true; cleanup(); };
  }, [shells, accent]);

  return <div ref={host} className={className} aria-hidden="true" />;
}
