// 3D postava v prohlížeči (three.js). Na hlavě je obličej z fotky, barvy podle avatara.
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { View } from 'react-native';
import * as THREE from 'three';
import { HAIR_COLORS, SHIRTS, SKINS } from '../lib/avatar';
import type { Avatar3DHandle, Avatar3DProps } from './Avatar3D.types';

/** Textura hlavy: barva pleti a obličej z fotky na přední straně koule. */
function headTexture(skin: string, face: HTMLImageElement | null): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = skin;
  g.fillRect(0, 0, c.width, c.height);
  if (face) {
    // Přední strana koule (směr ke kameře) je v textuře na 1/4 šířky.
    const w = 300;
    const h = 330;
    const x = c.width * 0.25 - w / 2;
    const y = 120;
    g.save();
    g.beginPath();
    g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    g.clip();
    g.drawImage(face, x, y, w, h);
    g.restore();
    // Měkký přechod okraje obličeje do pleti.
    const grad = g.createRadialGradient(x + w / 2, y + h / 2, w * 0.36, x + w / 2, y + h / 2, w * 0.52);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, skin);
    g.fillStyle = grad;
    g.fillRect(x - 20, y - 20, w + 40, h + 40);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export default forwardRef<Avatar3DHandle, Avatar3DProps>(function Avatar3D({ avatar, face, size }, ref) {
  const host = useRef<any>(null);
  const api = useRef<{ snapshot: () => string } | null>(null);

  useImperativeHandle(ref, () => ({ snapshot: () => api.current?.snapshot() ?? null }));

  useEffect(() => {
    const el = host.current as HTMLElement;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.setSize(size, size);
    el.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'none';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 1.25, 5.2);
    camera.lookAt(0, 1.05, 0);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x445544, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(2, 4, 3);
    scene.add(sun);

    const skin = SKINS[avatar.skin] ?? SKINS[0];
    const mat = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
    const skinMat = mat(skin);
    const shirtMat = mat(SHIRTS[avatar.shirt] ?? SHIRTS[0]);
    const hairMat = mat(HAIR_COLORS[avatar.hairColor] ?? HAIR_COLORS[0]);
    const shortsMat = mat('#1f2a26');
    const shoeMat = mat('#f2f6f4');

    const figure = new THREE.Group();
    scene.add(figure);
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z = 0, rz = 0) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      mesh.rotation.z = rz;
      figure.add(mesh);
      return mesh;
    };

    // Tělo, ruce, nohy (nízkopolygonový sportovec).
    add(new THREE.CapsuleGeometry(0.42, 0.55, 8, 20), shirtMat, 0, 1.05);
    add(new THREE.CapsuleGeometry(0.13, 0.55, 6, 12), shirtMat, -0.58, 1.12, 0, 0.35);
    add(new THREE.CapsuleGeometry(0.13, 0.55, 6, 12), shirtMat, 0.58, 1.12, 0, -0.35);
    add(new THREE.SphereGeometry(0.13, 16, 12), skinMat, -0.78, 0.7);
    add(new THREE.SphereGeometry(0.13, 16, 12), skinMat, 0.78, 0.7);
    add(new THREE.CapsuleGeometry(0.17, 0.35, 6, 12), shortsMat, -0.2, 0.45);
    add(new THREE.CapsuleGeometry(0.17, 0.35, 6, 12), shortsMat, 0.2, 0.45);
    add(new THREE.CapsuleGeometry(0.13, 0.3, 6, 12), skinMat, -0.2, 0.08);
    add(new THREE.CapsuleGeometry(0.13, 0.3, 6, 12), skinMat, 0.2, 0.08);
    add(new THREE.BoxGeometry(0.26, 0.14, 0.42), shoeMat, -0.2, -0.13, 0.08);
    add(new THREE.BoxGeometry(0.26, 0.14, 0.42), shoeMat, 0.2, -0.13, 0.08);
    add(new THREE.CylinderGeometry(0.14, 0.16, 0.18, 16), skinMat, 0, 1.68);

    // Hlava s obličejem.
    const headMat = new THREE.MeshStandardMaterial({ roughness: 0.65 });
    const head = add(new THREE.SphereGeometry(0.46, 48, 32), headMat, 0, 2.12);
    head.scale.set(1, 1.12, 1);
    const setFace = (img: HTMLImageElement | null) => {
      headMat.map?.dispose();
      headMat.map = headTexture(skin, img);
      headMat.needsUpdate = true;
    };
    setFace(null);
    if (face) {
      const img = new window.Image();
      img.onload = () => setFace(img);
      img.src = face;
    }

    // Vlasy (podle účesu), pleš = žádné.
    if (avatar.hair !== 4) {
      const len = avatar.hair === 3 ? Math.PI * 0.62 : avatar.hair === 1 ? Math.PI * 0.3 : Math.PI * 0.4;
      const hair = add(new THREE.SphereGeometry(0.5, 40, 20, 0, Math.PI * 2, 0, len), hairMat, 0, 2.14, -0.03);
      hair.scale.set(1, 1.12, 1.04);
      hair.rotation.x = -0.35;
      if (avatar.hair === 2) add(new THREE.SphereGeometry(0.16, 16, 12), hairMat, 0, 2.2, -0.55);
    }
    // Doplňky.
    if (avatar.extra === 1) add(new THREE.TorusGeometry(0.47, 0.05, 8, 40), mat('#ff6b5e'), 0, 2.35).rotation.x = Math.PI / 2;
    if (avatar.extra === 2) {
      add(new THREE.SphereGeometry(0.5, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.42), mat('#ff6b5e'), 0, 2.2);
      add(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 24, 1, false, -Math.PI / 2, Math.PI), mat('#ff6b5e'), 0, 2.36, 0.25).rotation.x = 0.15;
    }
    if (avatar.extra === 5) {
      add(new THREE.SphereGeometry(0.53, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.42), mat('#a5243b'), 0, 2.2);
      add(new THREE.TorusGeometry(0.49, 0.09, 12, 40), mat('#f2f6f4'), 0, 2.36).rotation.x = Math.PI / 2;
      add(new THREE.SphereGeometry(0.13, 16, 12), mat('#f2f6f4'), 0, 2.82);
    }
    if (avatar.extra === 4) {
      add(new THREE.TorusGeometry(0.52, 0.04, 8, 40, Math.PI), mat('#1f2a26'), 0, 2.15);
      add(new THREE.SphereGeometry(0.12, 16, 12), mat('#1f2a26'), -0.5, 2.1);
      add(new THREE.SphereGeometry(0.12, 16, 12), mat('#1f2a26'), 0.5, 2.1);
    }

    // Otáčení prstem, jinak se pomalu točí.
    let angle = 0.35;
    let drag: number | null = null;
    let idle = 0;
    const down = (e: PointerEvent) => (drag = e.clientX);
    const move = (e: PointerEvent) => {
      if (drag == null) return;
      angle += (e.clientX - drag) * 0.012;
      drag = e.clientX;
      idle = 0;
    };
    const up = () => (drag = null);
    renderer.domElement.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);

    let raf = 0;
    const loop = () => {
      idle++;
      if (drag == null && idle > 90) angle += 0.006;
      figure.rotation.y = angle;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    loop();

    // Snímek do avatara: hlava a ramena zepředu, průhledné pozadí.
    api.current = {
      snapshot: () => {
        const prev = figure.rotation.y;
        figure.rotation.y = 0.12;
        const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
        cam.position.set(0, 1.95, 3.1);
        cam.lookAt(0, 1.9, 0);
        renderer.render(scene, cam);
        // Zmenšení na 256 px, ať je obrázek malý.
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        c.getContext('2d')!.drawImage(renderer.domElement, 0, 0, 256, 256);
        figure.rotation.y = prev;
        return c.toDataURL('image/png');
      },
    };

    return () => {
      cancelAnimationFrame(raf);
      renderer.domElement.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, [avatar.skin, avatar.hair, avatar.hairColor, avatar.shirt, avatar.extra, face, size]);

  return <View ref={host} style={{ width: size, height: size }} accessibilityLabel="3D postava, otáčej tažením" />;
});
