import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FlipHorizontal, ZoomIn, ZoomOut } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';
import { Product3DStage } from './Product3DStage';

/**
 * Clean Editorial Product Showcase & 3D Viewer.
 * - When a real `.glb` / `.gltf` 3D model (`model3dUrl`) is attached, renders a clean
 *   Three.js PBR viewer (`RoomEnvironment` + soft contact shadow + OrbitControls, no heavy pedestal).
 * - Otherwise renders the 100% lossless native cutout floating over the storefront backdrop
 *   with GPU pointer-tilt, specular sheen, zoom toggle (1x / 1.4x), and optional Front/Back flip.
 */
export function Product3DViewer({
  imageUrl,
  backImageUrl = '',
  model3dUrl = '',
  accentColor = '#8B0E1A',
  spinning = true,
  interactive = true,
  className = '',
  onSnapshot = null,
}) {
  const containerRef = useRef(null);
  const onSnapshotRef = useRef(onSnapshot);
  onSnapshotRef.current = onSnapshot;
  const [hasModelError, setHasModelError] = useState(false);
  const [loadingModel, setLoadingModel] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [showBack, setShowBack] = useState(false);

  const resolvedFront = resolveMediaUrl(imageUrl);
  const resolvedBack = resolveMediaUrl(backImageUrl);
  const activeCutoutUrl = showBack && resolvedBack ? resolvedBack : resolvedFront;
  const resolvedModel = resolveMediaUrl(model3dUrl);
  const useGlbMode = Boolean(resolvedModel && !hasModelError);

  useEffect(() => {
    setHasModelError(false);
  }, [resolvedModel]);

  useEffect(() => {
    setShowBack(false);
    setZoomed(false);
  }, [imageUrl, backImageUrl]);

  useEffect(() => {
    if (!useGlbMode) {
      setLoadingModel(false);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let animId = 0;

    const width = container.clientWidth || 440;
    const height = container.clientHeight || 440;

    const scene = new THREE.Scene();

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: Boolean(onSnapshotRef.current),
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 100);
    camera.position.set(0, 0.2, 4.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enableZoom = interactive;
    controls.enablePan = false;
    controls.autoRotate = spinning;
    controls.autoRotateSpeed = 2.6;
    controls.minDistance = 2.4;
    controls.maxDistance = 8;

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(2.8, 3.8, 4.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xfef3c7, 0.75);
    fillLight.position.set(-3.2, 1.5, 2.8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(new THREE.Color(accentColor || '#FACC15'), 1.15);
    rimLight.position.set(0.2, 2.2, -3.6);
    scene.add(rimLight);

    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 6),
      new THREE.ShadowMaterial({ opacity: 0.26 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.25;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const fitAndAddModel = (object) => {
      const box = new THREE.Box3().setFromObject(object);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const scale = 2.35 / maxDim;

      object.position.sub(center);
      object.scale.setScalar(scale);

      object.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          if (child.material?.map) {
            child.material.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
          }
        }
      });

      const scaledBox = new THREE.Box3().setFromObject(object);
      shadowPlane.position.y = scaledBox.min.y - 0.12;
      rootGroup.add(object);
    };

    setLoadingModel(true);
    const gltfLoader = new GLTFLoader();
    gltfLoader.setCrossOrigin('anonymous');
    gltfLoader.load(
      resolvedModel,
      (gltf) => {
        if (disposed) return;
        fitAndAddModel(gltf.scene);
        setLoadingModel(false);
        if (onSnapshotRef.current) {
          renderer.render(scene, camera);
          requestAnimationFrame(() => {
            if (disposed || !onSnapshotRef.current) return;
            renderer.domElement.toBlob((blob) => {
              if (blob && !disposed && onSnapshotRef.current) {
                onSnapshotRef.current(blob);
              }
            }, 'image/png');
          });
        }
      },
      undefined,
      () => {
        if (disposed) return;
        setHasModelError(true);
        setLoadingModel(false);
      }
    );

    const handleResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 440;
      const h = container.clientHeight || 440;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    const animate = () => {
      if (disposed) return;
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      rootGroup.position.y = Math.sin(t * 1.8) * 0.04;
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      controls.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [useGlbMode, resolvedModel, accentColor, spinning, interactive]);

  if (useGlbMode) {
    return (
      <div
        className={`relative w-full h-full flex items-center justify-center select-none ${className}`}
      >
        <div
          ref={containerRef}
          className={`w-full h-full ${interactive ? 'cursor-grab active:cursor-grabbing' : ''}`}
        />
        {loadingModel && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="rounded-full bg-black/60 backdrop-blur-md px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white border border-white/20">
              Loading 3D Mesh...
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative w-full h-full flex items-center justify-center select-none group ${className}`}
    >
      <Product3DStage
        maxTilt={interactive ? 15 : 8}
        elevateZ={38}
        spinning={false}
        glare={interactive}
        className="w-full h-full flex items-center justify-center"
      >
        <div
          className={`relative flex items-center justify-center w-full h-full transition-transform duration-500 ease-out ${
            zoomed ? 'scale-[1.38]' : 'scale-100'
          }`}
        >
          <div
            className={`relative flex items-center justify-center ${
              spinning ? 'animate-float-product' : ''
            }`}
          >
            {activeCutoutUrl && (
              <img
                src={activeCutoutUrl}
                alt={showBack ? 'Product back view' : 'Product showcase'}
                draggable={false}
                className="max-h-full max-w-full object-contain drop-shadow-[0_30px_42px_rgba(0,0,0,0.45)] transition-all duration-300"
              />
            )}
          </div>
        </div>
      </Product3DStage>

      {interactive && (
        <div className="absolute bottom-3 left-3 z-20 flex items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setZoomed((z) => !z);
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider backdrop-blur-md border transition cursor-pointer ${
              zoomed
                ? 'bg-[#FACC15] text-[#141210] border-[#FACC15]'
                : 'bg-black/45 text-white border-white/20 hover:bg-black/65'
            }`}
            title={zoomed ? 'Reset zoom (1x)' : 'Zoom in (1.4x)'}
          >
            {zoomed ? <ZoomOut className="h-3 w-3" /> : <ZoomIn className="h-3 w-3" />}
            {zoomed ? '1.4×' : '1×'}
          </button>

          {resolvedBack && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowBack((b) => !b);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider backdrop-blur-md border transition cursor-pointer ${
                showBack
                  ? 'bg-[#FACC15] text-[#141210] border-[#FACC15]'
                  : 'bg-black/45 text-white border-white/20 hover:bg-black/65'
              }`}
            >
              <FlipHorizontal className="h-3 w-3" />
              {showBack ? 'Show Front' : 'View Back'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default Product3DViewer;
