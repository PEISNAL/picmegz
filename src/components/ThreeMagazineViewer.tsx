import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { Magazine } from '../types/magazine';
import { DeviceMode } from './DeviceModeToggle';
import { ASPECT_RATIO_DIMENSIONS, PAPER_STYLES } from '../constants/editorial';
import { renderPageToCanvas } from '../utils/pageRenderer';
import { haptic } from '../utils/haptics';

interface ThreeMagazineViewerProps {
  magazine: Magazine;
  deviceMode?: DeviceMode;
  initialPageIndex?: number;
  onEditPage: (pageIndex: number) => void;
  onActivePageChange?: (pageIndex: number) => void;
}

interface LeafVisual {
  group: THREE.Group;
  frontMesh: THREE.Mesh;
  backMesh: THREE.Mesh;
  frontGeom: THREE.PlaneGeometry;
  backGeom: THREE.PlaneGeometry;
  frontMat: THREE.MeshStandardMaterial;
  backMat: THREE.MeshStandardMaterial;
  baseFrontPos: Float32Array;
  baseBackPos: Float32Array;
  currentP: number;
  targetP: number;
  lastRenderedP: number;
}

const SEG_X = 32;
const SEG_Y = 16;

function createPaperRoughnessTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(195 + rand() * 48);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 4);
  return tex;
}

/** Deform a single leaf's front & back geometries for a realistic curved page turn */
function deformLeaf(
  leaf: LeafVisual,
  p: number,
  leafIndex: number,
  totalLeaves: number,
  pageW: number,
  pageH: number
) {
  const clampedP = Math.max(0, Math.min(1, p));
  const turnSin = Math.sin(clampedP * Math.PI); // 0 at rest, 1 at 90deg mid-turn

  // Stack Z offset so pages stack cleanly without Z-fighting
  const stackThickness = 0.0065;
  const rightStackZ = (totalLeaves - 1 - leafIndex) * stackThickness;
  const leftStackZ = leafIndex * stackThickness;
  const baseZ = rightStackZ * (1 - clampedP) + leftStackZ * clampedP;

  const updateGeom = (geom: THREE.PlaneGeometry, basePos: Float32Array, zBias: number) => {
    const pos = geom.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const count = pos.count;

    for (let i = 0; i < count; i++) {
      const ix = i * 3;
      const origX = basePos[ix]; // 0 .. pageW (front) or 0 .. pageW
      const origY = basePos[ix + 1]; // -pageH/2 .. +pageH/2

      const u = Math.max(0, Math.min(1, origX / pageW)); // 0 at spine, 1 at outer edge
      const v = (origY + pageH / 2) / pageH; // 0 at bottom, 1 at top

      // Natural paper lag: outer edge trails behind spine during turn, slight corner lead
      const cornerLead = (1 - v) * 0.075 * u * turnSin;
      const lag = -0.34 * u * u * turnSin + cornerLead;
      const localAngle = Math.max(0, Math.min(Math.PI, clampedP * Math.PI + lag));

      // Subtle resting spine arch (classic open book curve)
      const restArch = (1 - turnSin * 0.85) * 0.055 * Math.sin(Math.pow(u, 0.72) * Math.PI);

      // Mid-turn lift arc
      const liftArch = turnSin * 0.14 * Math.sin(u * Math.PI);

      const radius = origX;
      const x = Math.cos(localAngle) * radius;
      const zCurve = Math.sin(localAngle) * radius;

      // Slight organic vertical wave during page turn
      const yWave = origY + turnSin * 0.028 * u * (v - 0.5);

      arr[ix] = x;
      arr[ix + 1] = yWave;
      arr[ix + 2] = baseZ + zCurve + restArch + liftArch + zBias;
    }

    pos.needsUpdate = true;
    geom.computeVertexNormals();
  };

  updateGeom(leaf.frontGeom, leaf.baseFrontPos, 0.0014);
  updateGeom(leaf.backGeom, leaf.baseBackPos, -0.0014);
}

export const ThreeMagazineViewer: React.FC<ThreeMagazineViewerProps> = ({
  magazine,
  deviceMode = 'desktop',
  initialPageIndex = 0,
  onEditPage,
  onActivePageChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isSinglePageMode = deviceMode === 'mobile';
  const totalLeaves = isSinglePageMode
    ? Math.max(1, magazine.pages.length)
    : Math.max(1, Math.ceil(magazine.pages.length / 2));
  const maxStep = isSinglePageMode ? Math.max(0, magazine.pages.length - 1) : totalLeaves;

  // Desktop: spreadIndex = turned leaves (0=cover, 1..N-1=spreads, N=back cover)
  // Mobile:  spreadIndex = current single page index (0=cover .. pages.length-1=back cover)
  const initialSpread = isSinglePageMode
    ? Math.min(maxStep, initialPageIndex)
    : initialPageIndex === 0
      ? 0
      : Math.min(maxStep, Math.floor((initialPageIndex + 1) / 2));
  const [spreadIndex, setSpreadIndex] = useState<number>(initialSpread);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isLoadingTextures, setIsLoadingTextures] = useState(true);

  // Keep spreadIndex in valid range when switching between Desktop spread & Mobile single-page
  useEffect(() => {
    setSpreadIndex((prev) => Math.max(0, Math.min(maxStep, prev)));
  }, [maxStep, isSinglePageMode]);

  const spreadRef = useRef(spreadIndex);
  spreadRef.current = spreadIndex;

  const isZoomedRef = useRef(isZoomed);
  isZoomedRef.current = isZoomed;

  const isSinglePageRef = useRef(isSinglePageMode);
  isSinglePageRef.current = isSinglePageMode;

  const leavesRef = useRef<LeafVisual[]>([]);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startTime: number;
    startRelX: number;
    leafIdx: number;
    direction: 'next' | 'prev' | null;
    dragDelta: number;
    lastX: number;
    lastTime: number;
    velocityX: number;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startTime: 0,
    startRelX: 0.5,
    leafIdx: -1,
    direction: null,
    dragDelta: 0,
    lastX: 0,
    lastTime: 0,
    velocityX: 0,
  });

  const goNext = useCallback(() => {
    setSpreadIndex((prev) => {
      const next = Math.min(maxStep, prev + 1);
      if (next !== prev) haptic('light');
      return next;
    });
  }, [maxStep]);

  const goPrev = useCallback(() => {
    setSpreadIndex((prev) => {
      const next = Math.max(0, prev - 1);
      if (next !== prev) haptic('light');
      return next;
    });
  }, []);

  // Notify parent of current visible page
  useEffect(() => {
    const visiblePage = isSinglePageMode
      ? Math.min(magazine.pages.length - 1, spreadIndex)
      : spreadIndex === 0
        ? 0
        : Math.min(magazine.pages.length - 1, spreadIndex * 2 - 1);
    onActivePageChange?.(visiblePage);
  }, [spreadIndex, magazine.pages.length, isSinglePageMode, onActivePageChange]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev]);

  // Main Three.js scene lifecycle
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    setIsLoadingTextures(true);

    const dims = ASPECT_RATIO_DIMENSIONS[magazine.aspectRatio];
    const pageH = 3.1;
    const pageW = pageH * (dims.width / dims.height);

    // Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 3));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // NoToneMapping ensures 100% faithful paper colors (pure #FFFFFF stays crisp white, never greyed)
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.userSelect = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Scene & Camera
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      34,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      50
    );
    camera.position.set(0, -0.35, 6.4);
    camera.lookAt(0, 0, 0);

    // Physically-calibrated Pure Neutral White Gallery Lighting
    // (ambient 2.65 + key 0.58*cosθ) / PI ≈ 1.00 on flat pages -> exact true-to-setting paper color, zero yellow/grey cast
    const ambient = new THREE.AmbientLight(0xffffff, 2.65);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 0.58);
    keyLight.position.set(2.2, 3.2, 6.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.radius = 5;
    scene.add(keyLight);

    // Shadow-receiving gallery desk plane (richer spatial depth so pure white pages pop crisply)
    const deskGeom = new THREE.PlaneGeometry(24, 24);
    const deskMat = new THREE.ShadowMaterial({ opacity: 0.22 });
    const desk = new THREE.Mesh(deskGeom, deskMat);
    desk.position.z = -0.16;
    desk.receiveShadow = true;
    scene.add(desk);

    // Book root group (handles smooth centering & subtle mouse parallax)
    const bookGroup = new THREE.Group();
    scene.add(bookGroup);

    const roughnessMap = createPaperRoughnessTexture();
    const paperStyle = PAPER_STYLES[magazine.paperStyle];
    const fallbackColor = new THREE.Color(paperStyle.bg);

    // Build leaves
    const leaves: LeafVisual[] = [];
    for (let i = 0; i < totalLeaves; i++) {
      const frontGeom = new THREE.PlaneGeometry(pageW, pageH, SEG_X, SEG_Y);
      frontGeom.translate(pageW / 2, 0, 0);

      const backGeom = new THREE.PlaneGeometry(pageW, pageH, SEG_X, SEG_Y);
      // Flip X UVs on back face so it reads correctly when turned 180deg to the left
      const uv = backGeom.attributes.uv as THREE.BufferAttribute;
      for (let uIdx = 0; uIdx < uv.count; uIdx++) {
        uv.setX(uIdx, 1 - uv.getX(uIdx));
      }
      backGeom.translate(pageW / 2, 0, 0);

      const frontMat = new THREE.MeshStandardMaterial({
        color: fallbackColor,
        roughness: 0.86,
        metalness: 0.0,
        roughnessMap,
        side: THREE.FrontSide,
        transparent: isSinglePageMode,
        opacity: 1,
      });

      const backMat = new THREE.MeshStandardMaterial({
        color: fallbackColor,
        roughness: 0.86,
        metalness: 0.0,
        roughnessMap,
        side: THREE.BackSide,
        transparent: isSinglePageMode,
        opacity: 1,
      });

      const frontMesh = new THREE.Mesh(frontGeom, frontMat);
      frontMesh.castShadow = true;
      frontMesh.receiveShadow = true;

      const backMesh = new THREE.Mesh(backGeom, backMat);
      backMesh.castShadow = true;
      backMesh.receiveShadow = true;

      const leafGroup = new THREE.Group();
      leafGroup.add(frontMesh);
      leafGroup.add(backMesh);
      bookGroup.add(leafGroup);

      const isInitiallyTurned = i < spreadRef.current;
      const leaf: LeafVisual = {
        group: leafGroup,
        frontMesh,
        backMesh,
        frontGeom,
        backGeom,
        frontMat,
        backMat,
        baseFrontPos: new Float32Array((frontGeom.attributes.position.array as Float32Array)),
        baseBackPos: new Float32Array((backGeom.attributes.position.array as Float32Array)),
        currentP: isInitiallyTurned ? 1 : 0,
        targetP: isInitiallyTurned ? 1 : 0,
        lastRenderedP: -1,
      };
      deformLeaf(leaf, leaf.currentP, i, totalLeaves, pageW, pageH);
      leaf.lastRenderedP = leaf.currentP;
      leaves.push(leaf);
    }
    leavesRef.current = leaves;

    // Render all magazine pages to high-res CanvasTextures asynchronously
    const createdTextures: THREE.CanvasTexture[] = [];
    (async () => {
      const coverBg = magazine.pages[0]?.backgroundColor || '#111113';

      if (isSinglePageMode) {
        // Mobile Single-Page E-Book Mode: 2.0x Retina CanvasTexture + LinearFilter (no blurry mipmap drop) for razor-sharp Chinese text
        const renderTasks = magazine.pages.map((page, idx) => {
          const isCoverOrBack = page.kind === 'cover' || page.kind === 'back-cover';
          return renderPageToCanvas(page, {
            aspectRatio: magazine.aspectRatio,
            scale: 2.0,
            pageNumber: idx + 1,
            spineSide: isCoverOrBack ? 'none' : 'left',
            includePaperTexture: page.paperTexture,
          }).then((canvas) => ({ idx, canvas, page }));
        });

        const results = await Promise.all(renderTasks);
        if (disposed) return;

        for (const { idx, canvas, page } of results) {
          const leaf = leaves[idx];
          if (!leaf) continue;

          const tex = new THREE.CanvasTexture(canvas);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.generateMipmaps = false;
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
          tex.needsUpdate = true;
          createdTextures.push(tex);

          leaf.frontMat.color.setHex(0xffffff);
          leaf.frontMat.map = tex;
          leaf.frontMat.needsUpdate = true;

          // Subtle matching paper back during curl transition
          leaf.backMat.color.set(
            page.kind === 'cover' || page.kind === 'back-cover' ? coverBg : page.backgroundColor
          );
          leaf.backMat.needsUpdate = true;
        }

        setIsLoadingTextures(false);
        return;
      }

      // Desktop Spread Mode: Cover = Leaf 0 Front, Back Cover = Final Leaf Back
      const hasExplicitBackCover =
        magazine.pages.length >= 2 &&
        magazine.pages[magazine.pages.length - 1].kind === 'back-cover';

      const slotPages: (Magazine['pages'][number] | null)[] = new Array(totalLeaves * 2).fill(null);
      if (hasExplicitBackCover) {
        const innerCount = magazine.pages.length - 1;
        for (let i = 0; i < innerCount; i++) {
          slotPages[i] = magazine.pages[i];
        }
        slotPages[totalLeaves * 2 - 1] = magazine.pages[magazine.pages.length - 1];
      } else {
        for (let i = 0; i < magazine.pages.length; i++) {
          slotPages[i] = magazine.pages[i];
        }
      }

      const renderTasks = slotPages.map((page, slotIdx) => {
        if (!page) return Promise.resolve({ slotIdx, canvas: null as HTMLCanvasElement | null });
        const isFront = slotIdx % 2 === 0;
        const isCoverOrBack = page.kind === 'cover' || page.kind === 'back-cover';
        return renderPageToCanvas(page, {
          aspectRatio: magazine.aspectRatio,
          scale: 1.65,
          pageNumber: slotIdx + 1,
          spineSide: isCoverOrBack ? 'none' : isFront ? 'left' : 'right',
          includePaperTexture: page.paperTexture,
        }).then((canvas) => ({ slotIdx, canvas }));
      });

      const results = await Promise.all(renderTasks);
      if (disposed) return;

      for (const { slotIdx, canvas } of results) {
        const leafIdx = Math.floor(slotIdx / 2);
        const isFront = slotIdx % 2 === 0;
        const leaf = leaves[leafIdx];
        if (!leaf) continue;

        const mat = isFront ? leaf.frontMat : leaf.backMat;
        if (!canvas) {
          const isFinalBack = slotIdx === totalLeaves * 2 - 1;
          mat.color.set(isFinalBack ? coverBg : paperStyle.bg);
          mat.needsUpdate = true;
          continue;
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
        tex.needsUpdate = true;
        createdTextures.push(tex);

        mat.color.setHex(0xffffff);
        mat.map = tex;
        mat.needsUpdate = true;
      }

      setIsLoadingTextures(false);
    })();

    // Pointer / Mouse Parallax & Interactive Page Drag
    const mouseTarget = { x: 0, y: 0 };
    const mouseCurrent = { x: 0, y: 0 };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      mouseTarget.x = nx;
      mouseTarget.y = ny;

      const drag = dragStateRef.current;
      if (!drag.active || (drag.pointerId >= 0 && e.pointerId !== drag.pointerId)) return;

      const now = performance.now();
      const dtMs = Math.max(1, now - drag.lastTime);
      drag.velocityX = (e.clientX - drag.lastX) / dtMs; // px/ms
      drag.lastX = e.clientX;
      drag.lastTime = now;

      const dx = e.clientX - drag.startX;
      drag.dragDelta = dx;
      const curSpread = spreadRef.current;

      // Dynamically determine swipe direction from actual finger motion (so mobile users can swipe anywhere!)
      if (!drag.direction && Math.abs(dx) > 6) {
        if (dx < 0 && curSpread < maxStep) {
          drag.direction = 'next';
          drag.leafIdx = curSpread;
        } else if (dx > 0 && curSpread > 0) {
          drag.direction = 'prev';
          drag.leafIdx = curSpread - 1;
        }
      }

      if (drag.leafIdx >= 0 && drag.direction) {
        const dragSpan = isSinglePageRef.current
          ? Math.max(150, rect.width * 0.62)
          : Math.max(180, rect.width * 0.36);
        const leaf = leaves[drag.leafIdx];
        if (leaf) {
          if (drag.direction === 'next') {
            leaf.targetP = Math.max(0, Math.min(1, -dx / dragSpan));
          } else if (drag.direction === 'prev') {
            leaf.targetP = Math.max(0, Math.min(1, 1 - dx / dragSpan));
          }
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / rect.width;
      const now = performance.now();

      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // ignore if pointer capture is unavailable
      }

      dragStateRef.current = {
        active: true,
        pointerId: e.pointerId,
        startX: e.clientX,
        startTime: now,
        startRelX: relX,
        leafIdx: -1,
        direction: null,
        dragDelta: 0,
        lastX: e.clientX,
        lastTime: now,
        velocityX: 0,
      };
    };

    const finishDrag = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag.active || (drag.pointerId >= 0 && e.pointerId !== drag.pointerId)) return;

      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }

      const rect = renderer.domElement.getBoundingClientRect();
      const isTap = Math.abs(drag.dragDelta) < 12 && performance.now() - drag.startTime < 350;
      const swipeThreshold = Math.min(55, rect.width * 0.16);
      const fastFlick = Math.abs(drag.velocityX) > 0.35;

      if (isTap) {
        if (drag.startRelX >= 0.5) {
          setSpreadIndex((prev) => {
            const next = Math.min(maxStep, prev + 1);
            if (next !== prev) haptic('light');
            return next;
          });
        } else {
          setSpreadIndex((prev) => {
            const next = Math.max(0, prev - 1);
            if (next !== prev) haptic('light');
            return next;
          });
        }
      } else if (drag.direction === 'next') {
        if (drag.dragDelta < -swipeThreshold || (fastFlick && drag.velocityX < -0.35)) {
          setSpreadIndex((prev) => {
            const next = Math.min(maxStep, prev + 1);
            if (next !== prev) haptic('light');
            return next;
          });
        }
      } else if (drag.direction === 'prev') {
        if (drag.dragDelta > swipeThreshold || (fastFlick && drag.velocityX > 0.35)) {
          setSpreadIndex((prev) => {
            const next = Math.max(0, prev - 1);
            if (next !== prev) haptic('light');
            return next;
          });
        }
      }

      dragStateRef.current = {
        active: false,
        pointerId: -1,
        startX: 0,
        startTime: 0,
        startRelX: 0.5,
        leafIdx: -1,
        direction: null,
        dragDelta: 0,
        lastX: 0,
        lastTime: 0,
        velocityX: 0,
      };
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointerup', finishDrag);
    domEl.addEventListener('pointercancel', finishDrag);
    window.addEventListener('pointerup', finishDrag);

    // Resize observer
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    // Animation loop
    let animId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const curSpread = spreadRef.current;
      const drag = dragStateRef.current;

      // Update leaf targets & smooth spring-like interpolation
      for (let i = 0; i < leaves.length; i++) {
        const leaf = leaves[i];
        if (!(drag.active && drag.leafIdx === i)) {
          leaf.targetP = i < curSpread ? 1 : 0;
        }
        const speed = drag.active && drag.leafIdx === i ? 16 : 7.5;
        const factor = 1 - Math.exp(-speed * dt);
        leaf.currentP += (leaf.targetP - leaf.currentP) * factor;

        if (Math.abs(leaf.currentP - leaf.targetP) < 0.0005) {
          leaf.currentP = leaf.targetP;
        }

        if (Math.abs(leaf.currentP - leaf.lastRenderedP) > 0.0004) {
          deformLeaf(leaf, leaf.currentP, i, totalLeaves, pageW, pageH);
          leaf.lastRenderedP = leaf.currentP;
        }

        // In single-page mobile mode, smoothly fade out turned pages once they curl past 90deg
        // so only the active single page commands the portrait viewport cleanly
        if (isSinglePageRef.current) {
          const fade =
            leaf.currentP <= 0.55
              ? 1
              : Math.max(0, 1 - (leaf.currentP - 0.55) / 0.35);
          leaf.frontMat.opacity = fade;
          leaf.backMat.opacity = fade;
          leaf.group.visible = fade > 0.01;
        }
      }

      // Smoothly center the book:
      // Mobile single-page always centers the active single page;
      // Desktop centers closed cover, open spread, or closed back cover
      let targetBookX = 0;
      if (isSinglePageRef.current) {
        targetBookX = -pageW * 0.5;
      } else if (curSpread === 0) {
        targetBookX = -pageW * 0.5;
      } else if (curSpread === totalLeaves) {
        targetBookX = pageW * 0.5;
      } else {
        targetBookX = 0;
      }

      bookGroup.position.x += (targetBookX - bookGroup.position.x) * (1 - Math.exp(-6.5 * dt));

      // Lift book slightly in mobile mode so it floats cleanly above the bottom dock with generous breathing room
      const targetBookY = isSinglePageRef.current ? 0.34 : 0;
      bookGroup.position.y += (targetBookY - bookGroup.position.y) * (1 - Math.exp(-6.5 * dt));

      // Subtle Apple-gallery mouse parallax
      mouseCurrent.x += (mouseTarget.x - mouseCurrent.x) * (1 - Math.exp(-5 * dt));
      mouseCurrent.y += (mouseTarget.y - mouseCurrent.y) * (1 - Math.exp(-5 * dt));

      bookGroup.rotation.y = mouseCurrent.x * (isSinglePageRef.current ? 0.05 : 0.095);
      bookGroup.rotation.x = -0.05 - mouseCurrent.y * (isSinglePageRef.current ? 0.03 : 0.055);

      // Camera zoom: in mobile single-page mode, give balanced gallery margins (~78% width) so it never feels cramped
      let baseZ = curSpread === 0 || curSpread === totalLeaves ? 5.65 : 6.75;
      if (isSinglePageRef.current) {
        const vFovRad = (camera.fov * Math.PI) / 180;
        const tanHalfV = Math.tan(vFovRad / 2);
        const fitH = (pageH * 0.65) / tanHalfV;
        const fitW = (pageW * 0.63) / (tanHalfV * Math.max(0.35, camera.aspect));
        baseZ = Math.max(fitH, fitW);
      }
      const targetZ = isZoomedRef.current ? baseZ * 0.8 : baseZ;
      camera.position.z += (targetZ - camera.position.z) * (1 - Math.exp(-5.5 * dt));

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      domEl.removeEventListener('pointermove', onPointerMove);
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('pointerup', finishDrag);
      domEl.removeEventListener('pointercancel', finishDrag);
      window.removeEventListener('pointerup', finishDrag);

      createdTextures.forEach((t) => t.dispose());
      roughnessMap.dispose();
      leaves.forEach((l) => {
        l.frontGeom.dispose();
        l.backGeom.dispose();
        l.frontMat.dispose();
        l.backMat.dispose();
      });
      deskGeom.dispose();
      deskMat.dispose();
      renderer.dispose();
    };
  }, [magazine, totalLeaves, maxStep, isSinglePageMode]);

  const editablePageIdx = isSinglePageMode
    ? Math.min(magazine.pages.length - 1, spreadIndex)
    : spreadIndex === 0
      ? 0
      : Math.min(magazine.pages.length - 1, spreadIndex * 2 - 1);

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#DFE2E7] via-[#E8EAEE] to-[#D4D7DD] select-none">
      {/* Architectural gallery spatial lighting & depth vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 72% 58% at 50% 42%, rgba(255,255,255,0.62) 0%, rgba(226,229,235,0.18) 54%, rgba(168,174,184,0.38) 100%)',
        }}
      />
      {/* Subtle studio horizon depth shadow */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[34%]"
        style={{
          background:
            'linear-gradient(to top, rgba(140,146,158,0.22) 0%, rgba(160,166,178,0.06) 55%, transparent 100%)',
        }}
      />

      {/* Three.js WebGL Stage */}
      <div
        ref={containerRef}
        className="relative w-full h-full touch-none cursor-grab active:cursor-grabbing"
      />

      {/* Subtle loading pill */}
      {isLoadingTextures && (
        <div className="absolute top-6 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-white/80 backdrop-blur-xl border border-black/5 shadow-sm text-xs text-[#6E6E73] flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 animate-pulse text-[#0071E3]" />
          正在渲染纸张材质...
        </div>
      )}

      {/* Floating Apple-style minimal bottom dock (auto-switches from dots to compact counter when > 7 pages so buttons never overflow) */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 max-w-[calc(100vw-24px)] flex items-center gap-1 rounded-full bg-white/88 backdrop-blur-2xl border border-black/[0.06] shadow-[0_12px_36px_rgba(0,0,0,0.1)] whitespace-nowrap shrink-0 ${
          deviceMode === 'mobile' ? 'bottom-[74px] px-2.5 py-2' : 'bottom-7 px-2.5 py-1.5'
        }`}
      >
        <button
          onClick={goPrev}
          disabled={spreadIndex === 0}
          className={`rounded-full text-[#1D1D1F] hover:bg-black/[0.05] disabled:opacity-25 disabled:pointer-events-none shrink-0 transition ${
            deviceMode === 'mobile' ? 'p-2' : 'p-2'
          }`}
          title="上一页"
        >
          <ChevronLeft
            className={`shrink-0 ${deviceMode === 'mobile' ? 'w-5 h-5 stroke-[2.2]' : 'w-4 h-4 stroke-[2]'}`}
          />
        </button>

        {maxStep + 1 <= 6 ? (
          <div className="px-1.5 flex items-center gap-1.5 shrink-0">
            {Array.from({ length: maxStep + 1 }).map((_, idx) => (
              <button
                key={idx}
                onClick={() => {
                  haptic('tick');
                  setSpreadIndex(idx);
                }}
                className={`rounded-full shrink-0 transition-all duration-300 ${
                  deviceMode === 'mobile' ? 'h-2' : 'h-1.5'
                } ${
                  idx === spreadIndex
                    ? deviceMode === 'mobile'
                      ? 'w-5 bg-[#1D1D1F]'
                      : 'w-5 bg-[#1D1D1F]'
                    : deviceMode === 'mobile'
                      ? 'w-2 bg-black/15 hover:bg-black/30'
                      : 'w-1.5 bg-black/15 hover:bg-black/30'
                }`}
              />
            ))}
          </div>
        ) : (
          <div className="px-2 text-[12.5px] font-semibold text-[#1D1D1F] tabular-nums whitespace-nowrap shrink-0">
            {spreadIndex + 1} <span className="text-[#86868B] font-normal">/ {maxStep + 1}</span>
          </div>
        )}

        <button
          onClick={goNext}
          disabled={spreadIndex >= maxStep}
          className={`rounded-full text-[#1D1D1F] hover:bg-black/[0.05] disabled:opacity-25 disabled:pointer-events-none shrink-0 transition ${
            deviceMode === 'mobile' ? 'p-2' : 'p-2'
          }`}
          title="下一页"
        >
          <ChevronRight
            className={`shrink-0 ${deviceMode === 'mobile' ? 'w-5 h-5 stroke-[2.2]' : 'w-4 h-4 stroke-[2]'}`}
          />
        </button>

        <div className="w-px h-4 bg-black/10 mx-1 shrink-0" />

        <button
          onClick={() => setSpreadIndex(0)}
          className={`rounded-full text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-black/[0.05] shrink-0 transition ${
            deviceMode === 'mobile' ? 'p-2.5' : 'p-2'
          }`}
          title="合上封面"
        >
          <RotateCcw
            className={`shrink-0 ${deviceMode === 'mobile' ? 'w-4 h-4 stroke-[2.2]' : 'w-3.5 h-3.5 stroke-[2]'}`}
          />
        </button>

        <button
          onClick={() => setIsZoomed((z) => !z)}
          className={`rounded-full text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-black/[0.05] shrink-0 transition ${
            deviceMode === 'mobile' ? 'p-2.5' : 'p-2'
          }`}
          title={isZoomed ? '缩小' : '放大'}
        >
          {isZoomed ? (
            <Minimize2
              className={`shrink-0 ${deviceMode === 'mobile' ? 'w-4 h-4 stroke-[2.2]' : 'w-3.5 h-3.5 stroke-[2]'}`}
            />
          ) : (
            <Maximize2
              className={`shrink-0 ${deviceMode === 'mobile' ? 'w-4 h-4 stroke-[2.2]' : 'w-3.5 h-3.5 stroke-[2]'}`}
            />
          )}
        </button>

        <button
          onClick={() => onEditPage(editablePageIdx)}
          className={`ml-0.5 flex items-center gap-1.5 rounded-full bg-[#1D1D1F] text-white font-semibold whitespace-nowrap shrink-0 hover:bg-[#333336] transition ${
            deviceMode === 'mobile' ? 'px-4 py-2 text-[13.5px]' : 'px-3.5 py-1.5 text-[12px]'
          }`}
        >
          <Edit3
            className={`shrink-0 ${deviceMode === 'mobile' ? 'w-4 h-4 stroke-[2.2]' : 'w-3.5 h-3.5 stroke-[2]'}`}
          />
          <span>编辑</span>
        </button>
      </div>
    </div>
  );
};
