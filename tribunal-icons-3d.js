// Fase 24 — Ícones 3D no Tribunal (motor Three.js, só visual).
// Uma cena pequena no topo do Tribunal com três símbolos flutuando com
// profundidade real: balança da justiça, martelo e livro de leis, feitos
// só com geometria do Three.js (caixas, cilindros, toro). NÃO é jogo:
// não há disputa, pontos, personagens nem vozes. Se o Three.js não
// carregar ou o WebGL não estiver disponível, o Tribunal mostra os
// ícones estáticos que já estão no HTML — nunca fica em branco.
// O Three.js só é baixado quando o Tribunal abre (lazy), a cena é leve
// (um canvas, geometria low-poly, pixel ratio limitado) e pausa quando o
// Tribunal não está visível ou a aba fica oculta. Respeita
// prefers-reduced-motion: sem rotação nem flutuação, só a pose estática.
const TRIBUNAL_3D_CDN_URL = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js";
const TRIBUNAL_3D_STORAGE_KEY = "tribunal3d";
const TRIBUNAL_3D_SPIN_DURATION_MS = 600;
const TRIBUNAL_3D_MAX_PIXEL_RATIO = 1.75;
const TRIBUNAL_3D_ROTATION_SPEED = 0.35;

// Definições puras dos três ícones: só dados (formas, tamanhos, posições
// e cores). O código da cena lê estes dados e monta as malhas; nada aqui
// depende do Three.js, então dá para testar sem ele.
function tribunal3dIconDefinitions() {
  return [
    {
      id: "balanca",
      label: "Balança da justiça",
      position: [-1.9, 0.1, 0],
      phase: 0,
      parts: [
        { shape: "cylinder", size: [0.05, 0.05, 1.1], position: [0, 0, 0], color: "#b08d3e" },
        { shape: "box", size: [1.3, 0.06, 0.06], position: [0, 0.5, 0], color: "#b08d3e" },
        { shape: "cylinder", size: [0.015, 0.015, 0.45], position: [-0.6, 0.26, 0], color: "#8a6d2f" },
        { shape: "cylinder", size: [0.015, 0.015, 0.45], position: [0.6, 0.26, 0], color: "#8a6d2f" },
        { shape: "cylinder", size: [0.32, 0.2, 0.06], position: [-0.6, 0, 0], color: "#c9a227" },
        { shape: "cylinder", size: [0.32, 0.2, 0.06], position: [0.6, 0, 0], color: "#c9a227" },
        { shape: "box", size: [0.5, 0.06, 0.3], position: [0, -0.58, 0], color: "#6b4f1d" }
      ]
    },
    {
      id: "martelo",
      label: "Martelo do juiz",
      position: [0, 0.1, 0],
      phase: 2.1,
      parts: [
        { shape: "cylinder", size: [0.05, 0.06, 1.0], position: [0, -0.25, 0], rotation: [0, 0, 0.5], color: "#7a4a21" },
        { shape: "box", size: [0.62, 0.24, 0.24], position: [0.22, 0.42, 0], rotation: [0, 0, 0.5], color: "#5d3a1a" },
        { shape: "cylinder", size: [0.13, 0.13, 0.1], position: [-0.02, 0.55, 0], rotation: [0, 0, 0.5], color: "#c9a227" },
        { shape: "cylinder", size: [0.13, 0.13, 0.1], position: [0.46, 0.29, 0], rotation: [0, 0, 0.5], color: "#c9a227" }
      ]
    },
    {
      id: "livro",
      label: "Livro de leis",
      position: [1.9, 0.1, 0],
      phase: 4.2,
      parts: [
        { shape: "box", size: [0.95, 0.12, 0.7], position: [0, -0.08, 0], color: "#274b63" },
        { shape: "box", size: [0.85, 0.08, 0.6], position: [0, 0.02, 0], color: "#f2ead8" },
        { shape: "box", size: [0.95, 0.12, 0.7], position: [0, 0.1, 0], color: "#274b63" },
        { shape: "cylinder", size: [0.07, 0.07, 0.7], position: [-0.48, 0.01, 0], rotation: [Math.PI / 2, 0, 0], color: "#c9a227" }
      ]
    }
  ];
}

// Ângulo de rotação contínua em um instante (radianos, 0 a 2π).
function tribunal3dRotationAt(elapsedMs, speedPerSecond) {
  if (!Number.isFinite(elapsedMs) || !Number.isFinite(speedPerSecond)) return 0;
  const fullTurn = Math.PI * 2;
  const angle = ((elapsedMs / 1000) * speedPerSecond) % fullTurn;
  return angle < 0 ? angle + fullTurn : angle;
}

// Deslocamento vertical da flutuação em um instante.
function tribunal3dFloatOffset(elapsedMs, amplitude, phase) {
  if (!Number.isFinite(elapsedMs) || !Number.isFinite(amplitude)) return 0;
  return amplitude * Math.sin((elapsedMs / 1000) * 1.1 + (phase || 0));
}

// Decide se o 3D pode ligar: precisa do Three.js carregado, de WebGL e
// da preferência do usuário ligada. Qualquer falha cai para os ícones
// estáticos — nunca tela em branco.
function tribunal3dShouldUse3d(state) {
  if (!state || typeof state !== "object") return false;
  return state.threeLoaded === true && state.webglAvailable === true && state.preferenceOn !== false;
}

// Decide se a animação pode rodar neste instante.
function tribunal3dShouldAnimate(state) {
  if (!state || typeof state !== "object") return false;
  if (state.prefersReducedMotion === true) return false;
  if (state.tabVisible === false) return false;
  if (state.tribunalVisible === false) return false;
  return true;
}

// Parallax do arrastar: o gesto vira uma inclinação pequena da cena.
function tribunal3dParallaxFromDrag(deltaX, deltaY) {
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value)) || 0;
  return {
    rotationY: clamp((deltaX || 0) * 0.004, -0.6, 0.6),
    rotationX: clamp(-(deltaY || 0) * 0.004, -0.4, 0.4)
  };
}

// Progresso do giro curto ao tocar em um ícone (0 a 1, com easing).
function tribunal3dSpinProgress(elapsedMs, durationMs) {
  const duration = durationMs > 0 ? durationMs : TRIBUNAL_3D_SPIN_DURATION_MS;
  const raw = Math.min(1, Math.max(0, (elapsedMs || 0) / duration));
  return 1 - Math.pow(1 - raw, 3);
}

// Ângulo do giro curto a partir do progresso (0 a 2π).
function tribunal3dSpinAngle(progress) {
  return (progress || 0) * Math.PI * 2;
}

// Preferência salva: qualquer valor diferente de "off" liga o 3D.
function tribunal3dPreferenceFromStored(storedValue) {
  return storedValue !== "off";
}

// Inverte a preferência do botão liga/desliga.
function tribunal3dTogglePreference(currentOn) {
  return currentOn !== true;
}

// --- Código fino da cena: só renderização e entrada; toda a decisão
// vive nas funções puras acima. Nada aqui roda sem o THREE global.

let tribunal3dState = null;
let tribunal3dThreePromise = null;

function tribunal3dLoadThree() {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.THREE) return Promise.resolve(true);
  if (tribunal3dThreePromise) return tribunal3dThreePromise;
  tribunal3dThreePromise = new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = TRIBUNAL_3D_CDN_URL;
    script.async = true;
    script.onload = () => resolve(Boolean(window.THREE));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
  return tribunal3dThreePromise;
}

function tribunal3dWebglAvailable() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl") || canvas.getContext("experimental-webgl"));
  } catch (error) {
    return false;
  }
}

function tribunal3dReadPreference() {
  try {
    return tribunal3dPreferenceFromStored(window.localStorage.getItem(TRIBUNAL_3D_STORAGE_KEY));
  } catch (error) {
    return true;
  }
}

function tribunal3dSavePreference(on) {
  try {
    window.localStorage.setItem(TRIBUNAL_3D_STORAGE_KEY, on ? "on" : "off");
  } catch (error) {
    /* Preferência do 3D é opcional; o Tribunal segue sem ela. */
  }
}

function tribunal3dContainer() {
  return typeof document === "undefined" ? null : document.getElementById("tribunal-icons-3d");
}

function tribunal3dShowFallback() {
  const container = tribunal3dContainer();
  if (!container) return;
  container.classList.add("tribunal-icons-3d-fallback-on");
  container.classList.remove("tribunal-icons-3d-on");
  const fallback = document.getElementById("tribunal-icons-3d-fallback");
  if (fallback) fallback.hidden = false;
  const canvas = container.querySelector("canvas");
  if (canvas) canvas.remove();
}

function tribunal3dBuildPart(THREE, part) {
  const material = new THREE.MeshStandardMaterial({ color: part.color, roughness: 0.6, metalness: 0.25 });
  let geometry = null;
  if (part.shape === "box") geometry = new THREE.BoxGeometry(part.size[0], part.size[1], part.size[2]);
  else if (part.shape === "cylinder") geometry = new THREE.CylinderGeometry(part.size[0], part.size[1], part.size[2], 20);
  else if (part.shape === "torus") geometry = new THREE.TorusGeometry(part.size[0], part.size[1], 10, 28);
  else if (part.shape === "sphere") geometry = new THREE.SphereGeometry(part.size[0], 16, 12);
  if (!geometry) return null;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(part.position[0], part.position[1], part.position[2]);
  if (part.rotation) mesh.rotation.set(part.rotation[0], part.rotation[1], part.rotation[2]);
  return mesh;
}

function tribunal3dBuildScene(container) {
  const THREE = window.THREE;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, TRIBUNAL_3D_MAX_PIXEL_RATIO));
  renderer.setSize(container.clientWidth || 320, 140);
  renderer.domElement.setAttribute("aria-hidden", "true");
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, (container.clientWidth || 320) / 140, 0.1, 50);
  camera.position.set(0, 0.4, 7.5);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.AmbientLight(0xffffff, 0.75));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.1);
  keyLight.position.set(3, 5, 4);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0xffe9b8, 0.4);
  fillLight.position.set(-4, 1, 2);
  scene.add(fillLight);
  const group = new THREE.Group();
  scene.add(group);
  const icons = tribunal3dIconDefinitions().map((definition) => {
    const iconGroup = new THREE.Group();
    iconGroup.position.set(definition.position[0], definition.position[1], definition.position[2]);
    for (const part of definition.parts) {
      const mesh = tribunal3dBuildPart(THREE, part);
      if (mesh) iconGroup.add(mesh);
    }
    group.add(iconGroup);
    return { id: definition.id, group: iconGroup, baseY: definition.position[1], phase: definition.phase, spinStartedAt: null };
  });
  return { renderer, scene, camera, group, icons, running: false, rafId: null, parallax: { x: 0, y: 0 }, drag: null, startAt: Date.now() };
}

function tribunal3dRenderFrame(state) {
  const now = Date.now();
  const elapsed = now - state.startAt;
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const icon of state.icons) {
    if (reducedMotion) {
      icon.group.rotation.y = 0.35;
      icon.group.position.y = icon.baseY;
      continue;
    }
    let spinAngle = 0;
    if (icon.spinStartedAt !== null) {
      const progress = tribunal3dSpinProgress(now - icon.spinStartedAt, TRIBUNAL_3D_SPIN_DURATION_MS);
      spinAngle = tribunal3dSpinAngle(progress);
      if (progress >= 1) icon.spinStartedAt = null;
    }
    icon.group.rotation.y = tribunal3dRotationAt(elapsed, TRIBUNAL_3D_ROTATION_SPEED) + spinAngle;
    icon.group.position.y = icon.baseY + tribunal3dFloatOffset(elapsed, 0.12, icon.phase);
  }
  state.group.rotation.y += (state.parallax.y - state.group.rotation.y) * 0.12;
  state.group.rotation.x += (state.parallax.x - state.group.rotation.x) * 0.12;
  state.renderer.render(state.scene, state.camera);
}

function tribunal3dLoop(state) {
  if (!state.running) return;
  const animateState = {
    prefersReducedMotion: Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches),
    tabVisible: document.visibilityState !== "hidden",
    tribunalVisible: Boolean(document.querySelector(".main-content.tribunal-view"))
  };
  // Tribunal fora de vista ou aba oculta: para o loop de vez (sem
  // reagendar); abrir o Tribunal de novo ou voltar à aba o religa.
  if (!animateState.tabVisible || !animateState.tribunalVisible) {
    state.running = false;
    state.rafId = null;
    return;
  }
  if (tribunal3dShouldAnimate(animateState)) tribunal3dRenderFrame(state);
  state.rafId = window.requestAnimationFrame(() => tribunal3dLoop(state));
}

function tribunal3dStartLoop(state) {
  if (state.running) return;
  state.running = true;
  state.startAt = Date.now();
  tribunal3dLoop(state);
}

function tribunal3dStopLoop(state) {
  state.running = false;
  if (state.rafId !== null) window.cancelAnimationFrame(state.rafId);
  state.rafId = null;
}

function tribunal3dWireInput(state) {
  const canvas = state.renderer.domElement;
  canvas.style.touchAction = "pan-y";
  canvas.addEventListener("pointerdown", (event) => {
    state.drag = { startX: event.clientX, startY: event.clientY, moved: 0, at: Date.now() };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!state.drag) return;
    const deltaX = event.clientX - state.drag.startX;
    const deltaY = event.clientY - state.drag.startY;
    state.drag.moved = Math.max(state.drag.moved, Math.abs(deltaX) + Math.abs(deltaY));
    state.parallax = tribunal3dParallaxFromDrag(deltaX, deltaY);
  });
  const endDrag = (event) => {
    if (!state.drag) return;
    const wasTap = state.drag.moved < 8 && Date.now() - state.drag.at < 400;
    state.drag = null;
    state.parallax = { x: 0, y: 0 };
    if (!wasTap) return;
    const rect = canvas.getBoundingClientRect();
    const pointer = new window.THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
    const raycaster = new window.THREE.Raycaster();
    raycaster.setFromCamera(pointer, state.camera);
    const hit = raycaster.intersectObjects(state.icons.map((icon) => icon.group), true)[0];
    if (!hit) return;
    const icon = state.icons.find((candidate) => candidate.group === hit.object || candidate.group.children.includes(hit.object) || hit.object.parent === candidate.group);
    const target = icon || state.icons[0];
    target.spinStartedAt = Date.now();
    if (typeof playFeedbackSound === "function") playFeedbackSound("tap");
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", () => { state.drag = null; state.parallax = { x: 0, y: 0 }; });
}

function tribunal3dUpdateToggle(on) {
  const button = document.getElementById("tribunal-icons-3d-toggle");
  if (!button) return;
  button.setAttribute("aria-pressed", String(on));
  button.textContent = on ? "Ícones 3D: ligados" : "Ícones 3D: desligados";
}

function tribunal3dDestroy() {
  if (!tribunal3dState) return;
  tribunal3dStopLoop(tribunal3dState);
  try { tribunal3dState.renderer.dispose(); } catch (error) { /* Descarte é opcional. */ }
  tribunal3dState = null;
  tribunal3dShowFallback();
}

// Ponto de entrada: chamado quando o Tribunal abre. Baixa o Three.js
// só na primeira abertura; se qualquer passo falhar, os ícones
// estáticos continuam no lugar.
function tribunal3dEnsureStarted() {
  const container = tribunal3dContainer();
  if (!container) return Promise.resolve(false);
  if (tribunal3dState) {
    const reducedMotion = Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (reducedMotion) tribunal3dRenderFrame(tribunal3dState);
    else tribunal3dStartLoop(tribunal3dState);
    return Promise.resolve(true);
  }
  const preferenceOn = tribunal3dReadPreference();
  tribunal3dUpdateToggle(preferenceOn);
  if (!preferenceOn) {
    tribunal3dShowFallback();
    return Promise.resolve(false);
  }
  return tribunal3dLoadThree().then((loaded) => {
    const use3d = tribunal3dShouldUse3d({ threeLoaded: loaded, webglAvailable: tribunal3dWebglAvailable(), preferenceOn });
    if (!use3d) {
      tribunal3dShowFallback();
      return false;
    }
    try {
      tribunal3dState = tribunal3dBuildScene(container);
    } catch (error) {
      tribunal3dState = null;
      tribunal3dShowFallback();
      return false;
    }
    container.classList.add("tribunal-icons-3d-on");
    container.classList.remove("tribunal-icons-3d-fallback-on");
    const fallback = document.getElementById("tribunal-icons-3d-fallback");
    if (fallback) fallback.hidden = true;
    tribunal3dWireInput(tribunal3dState);
    const reducedMotion = Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (reducedMotion) tribunal3dRenderFrame(tribunal3dState);
    else tribunal3dStartLoop(tribunal3dState);
    return true;
  });
}

// Pausa o loop quando o Tribunal sai de vista (outra seção ou aba oculta).
function tribunal3dPause() {
  if (!tribunal3dState) return;
  tribunal3dStopLoop(tribunal3dState);
}

function tribunal3dWireToggle() {
  const button = document.getElementById("tribunal-icons-3d-toggle");
  if (!button) return;
  button.addEventListener("click", () => {
    const next = tribunal3dTogglePreference(tribunal3dReadPreference());
    tribunal3dSavePreference(next);
    tribunal3dUpdateToggle(next);
    if (next) tribunal3dEnsureStarted();
    else tribunal3dDestroy();
  });
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (!tribunal3dState) return;
    if (document.visibilityState === "hidden") tribunal3dStopLoop(tribunal3dState);
    else if (document.querySelector(".main-content.tribunal-view")) tribunal3dStartLoop(tribunal3dState);
  });
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", tribunal3dWireToggle);
  } else {
    tribunal3dWireToggle();
  }
}
