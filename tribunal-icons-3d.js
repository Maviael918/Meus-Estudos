// Fase 24/25 — Ícones 3D no Tribunal (motor Three.js, só visual).
// Uma cena pequena no topo do Tribunal com três símbolos flutuando com
// profundidade real: balança da justiça, martelo e livro de leis, feitos
// só com geometria do Three.js (caixas, cilindros, toro). NÃO é jogo:
// não há disputa, pontos, personagens nem vozes. Se o Three.js não
// carregar ou o WebGL não estiver disponível, o Tribunal mostra os
// ícones estáticos que já estão no HTML — nunca fica em branco.
// O Three.js é um arquivo local do site (three.min.js) e só é baixado
// quando o Tribunal abre (lazy); o CDN fica como reserva se o arquivo
// local falhar. A cena é leve (um canvas, geometria low-poly, pixel
// ratio limitado) e pausa quando o Tribunal não está visível ou a aba
// fica oculta. Respeita prefers-reduced-motion: sem rotação nem
// flutuação, só a pose estática.
// A cena reage aos dados reais do tribunal: a balança inclina para o
// lado do último relato (resistiu = pende para a lei; cedeu = pende
// para a tentação), o martelo bate com tremor de câmera ao ser tocado,
// o livro abre um pouco ao ser tocado, e há poeira flutuando e uma
// órbita lenta de câmera. Nada aqui é decoração aleatória.
// Causa raiz da Fase 24 (corrigida aqui): o canvas era anexado DEPOIS
// dos ícones estáticos e do botão dentro de um container de altura
// fixa com overflow:hidden — e o display:flex do fallback anulava o
// atributo hidden, então a cena rodava invisível, cortada para fora
// da caixa. Agora o canvas e o fallback são position:absolute (um
// cobre o outro) e o botão ficou fora do container.
const TRIBUNAL_3D_LOCAL_URL = "./three.min.js";
const TRIBUNAL_3D_CDN_URL = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js";
const TRIBUNAL_3D_STORAGE_KEY = "tribunal3d";
const TRIBUNAL_3D_SPIN_DURATION_MS = 600;
const TRIBUNAL_3D_MAX_PIXEL_RATIO = 1.75;
const TRIBUNAL_3D_ROTATION_SPEED = 0.35;
const TRIBUNAL_3D_SCENE_HEIGHT = 170;
const TRIBUNAL_3D_CAMERA_FOV = 40;
const TRIBUNAL_3D_CAMERA_DISTANCE = 8.4;
const TRIBUNAL_3D_TILT_MAX = 0.22;
const TRIBUNAL_3D_STRIKE_DURATION_MS = 500;
const TRIBUNAL_3D_BOOK_OPEN_DURATION_MS = 900;
const TRIBUNAL_3D_DUST_COUNT = 70;
const TRIBUNAL_3D_RETRY_DELAY_MS = 900;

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

// --- Dados reais: a cena reage ao último relato do tribunal. ---

// Último desfecho entre os relatos pós-situação do diário
// ("resisti" | "cedi" | "meio-termo" | ""). Desempate pela data e,
// em seguida, pela criação. Sem relato, volta "" (equilíbrio).
function tribunal3dLatestOutcome(diary) {
  if (!Array.isArray(diary)) return "";
  let latest = null;
  for (const entry of diary) {
    if (!entry || entry.kind !== "relato") continue;
    if (!["resisti", "cedi", "meio-termo"].includes(entry.outcome)) continue;
    const when = String(entry.createdAt || entry.date || "");
    if (!latest || when >= latest.when) latest = { outcome: entry.outcome, when };
  }
  return latest ? latest.outcome : "";
}

// Para onde a balança inclina com o último desfecho. Resistir pende
// para a lei (lado esquerdo para baixo, ângulo negativo); ceder pende
// para a tentação (ângulo positivo); meio-termo fica quase em
// equilíbrio; sem relato, equilíbrio total.
function tribunal3dTiltFromOutcome(outcome) {
  if (outcome === "resisti") return { tilt: -TRIBUNAL_3D_TILT_MAX, label: "A balança pendeu para a lei — você resistiu no último relato." };
  if (outcome === "cedi") return { tilt: TRIBUNAL_3D_TILT_MAX, label: "A balança pendeu para a tentação no último relato — da próxima, a lei pesa mais." };
  if (outcome === "meio-termo") return { tilt: TRIBUNAL_3D_TILT_MAX / 2, label: "A balança ficou no meio-termo no último relato." };
  return { tilt: 0, label: "A balança está em equilíbrio — nenhum relato ainda." };
}

// Ângulo da batida do martelo (radianos, negativo = para baixo).
// Desce rápido até ~30% do tempo e volta devagar até o fim.
function tribunal3dStrikeAngle(progress) {
  const p = Math.min(1, Math.max(0, progress || 0));
  if (p <= 0) return 0;
  if (p < 0.3) return -0.85 * (p / 0.3);
  return -0.85 * (1 - (p - 0.3) / 0.7);
}

// Ângulo de abertura da capa do livro (radianos). Abre e fecha num
// único gesto: 0 no início e no fim, máximo no meio.
function tribunal3dBookOpenAngle(progress) {
  const p = Math.min(1, Math.max(0, progress || 0));
  return 0.55 * Math.sin(Math.PI * p);
}

// Órbita lenta da câmera (radianos, vai e volta devagar).
function tribunal3dCameraOrbitAt(elapsedMs) {
  if (!Number.isFinite(elapsedMs)) return 0;
  return 0.16 * Math.sin(elapsedMs / 9000);
}

// Tremor de câmera da batida do martelo: forte no impacto e some
// até o fim do gesto.
function tribunal3dCameraShakeOffset(progress, strength) {
  const p = Math.min(1, Math.max(0, progress || 0));
  const amp = (Number.isFinite(strength) ? strength : 0.12) * (1 - p);
  return { x: amp * Math.sin(p * Math.PI * 6), y: amp * Math.cos(p * Math.PI * 5) };
}

// Poeira flutuando na cena: posições determinísticas (mesma semente,
// mesmos pontos), para a cena não mudar a cada abertura.
function tribunal3dDustPositions(count, seed) {
  const total = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  let s = (Number.isFinite(seed) ? seed : 7) >>> 0 || 7;
  const next = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const out = [];
  for (let i = 0; i < total; i++) {
    out.push({ x: (next() - 0.5) * 7, y: (next() - 0.5) * 2.4, z: (next() - 0.5) * 1.6, speed: 0.05 + next() * 0.12 });
  }
  return out;
}

// Altura de um grão de poeira num instante: sobe devagar e recomeça
// embaixo quando sai do topo (dentro de -1.2 a 1.2).
function tribunal3dDustY(baseY, elapsedMs, speed) {
  if (!Number.isFinite(elapsedMs) || !Number.isFinite(speed)) return baseY;
  const range = 2.4;
  let y = baseY + (elapsedMs / 1000) * speed;
  y = ((y + range / 2) % range + range) % range - range / 2;
  return y;
}

// A cena cabe na largura do celular? Metade da largura visível na
// distância da câmera precisa cobrir os ícones mais uma margem.
function tribunal3dSceneFitsWidth(containerWidth, iconSpread, fovDegrees, distance) {
  if (!Number.isFinite(containerWidth) || containerWidth <= 0) return false;
  const aspect = containerWidth / TRIBUNAL_3D_SCENE_HEIGHT;
  const halfHeight = Math.tan(((fovDegrees || TRIBUNAL_3D_CAMERA_FOV) * Math.PI) / 360) * (distance || TRIBUNAL_3D_CAMERA_DISTANCE);
  const halfWidth = halfHeight * aspect;
  return halfWidth >= (iconSpread || 0) / 2 + 0.8;
}

// Ordem das fontes do Three.js: primeiro o arquivo local do site,
// depois o CDN como reserva.
function tribunal3dLoadSources() {
  return [TRIBUNAL_3D_LOCAL_URL, TRIBUNAL_3D_CDN_URL];
}

// --- Código fino da cena: só renderização e entrada; toda a decisão
// vive nas funções puras acima. Nada aqui roda sem o THREE global.

let tribunal3dState = null;
let tribunal3dThreePromise = null;
let tribunal3dOutcome = "";
let tribunal3dRetryCount = 0;

function tribunal3dLoadScriptOnce(src) {
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve(Boolean(window.THREE));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

// Carrega o Three.js: tenta o arquivo local e, se falhar, o CDN.
// Se tudo falhar, libera o cache da promessa para uma nova tentativa
// depois (na Fase 24 a falha ficava guardada a sessão inteira).
function tribunal3dLoadThree() {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.THREE) return Promise.resolve(true);
  if (tribunal3dThreePromise) return tribunal3dThreePromise;
  const sources = tribunal3dLoadSources();
  const tryNext = (index) => {
    if (index >= sources.length) return Promise.resolve(false);
    return tribunal3dLoadScriptOnce(sources[index]).then((loaded) => {
      if (loaded) return true;
      return tryNext(index + 1);
    });
  };
  tribunal3dThreePromise = tryNext(0);
  tribunal3dThreePromise.then((loaded) => {
    if (!loaded) tribunal3dThreePromise = null;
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

// Linha de estado visível sob a cena: diz se o 3D está ativo ou por
// que os ícones estáticos estão no lugar (nada falha em silêncio).
function tribunal3dSetStatus(mode) {
  const status = typeof document === "undefined" ? null : document.getElementById("tribunal-icons-3d-status");
  if (!status) return;
  if (mode === "3d") status.textContent = "3D ativo — toque na balança, no martelo ou no livro para ver cada um reagir.";
  else if (mode === "off") status.textContent = "Ícones 3D desligados — mostrando os ícones estáticos.";
  else status.textContent = "Ícones estáticos — o 3D não carregou neste aparelho.";
}

// Recebe o último desfecho do tribunal (chamado pelo app ao renderizar
// o Tribunal) e inclina a balança de acordo, na hora, se a cena já
// existe; senão, fica guardado para quando a cena for criada.
function tribunal3dSetOutcome(outcome) {
  tribunal3dOutcome = ["resisti", "cedi", "meio-termo"].includes(outcome) ? outcome : "";
  if (tribunal3dState) tribunal3dState.tiltTarget = tribunal3dTiltFromOutcome(tribunal3dOutcome).tilt;
  const label = typeof document === "undefined" ? null : document.getElementById("tribunal-icons-3d-tilt");
  if (label) label.textContent = tribunal3dTiltFromOutcome(tribunal3dOutcome).label;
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
  tribunal3dSetStatus("static");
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
  const width = container.clientWidth || 320;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, TRIBUNAL_3D_MAX_PIXEL_RATIO));
  renderer.setSize(width, TRIBUNAL_3D_SCENE_HEIGHT);
  renderer.domElement.setAttribute("aria-hidden", "true");
  // O canvas é absoluto e cobre o container: na Fase 24 ele era
  // anexado no fluxo, depois dos ícones estáticos, e ficava cortado
  // para fora da caixa de altura fixa.
  renderer.domElement.style.position = "absolute";
  renderer.domElement.style.inset = "0";
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(TRIBUNAL_3D_CAMERA_FOV, width / TRIBUNAL_3D_SCENE_HEIGHT, 0.1, 50);
  camera.position.set(0, 0.4, TRIBUNAL_3D_CAMERA_DISTANCE);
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
    let beam = null;
    let coverPivot = null;
    if (definition.id === "balanca") {
      // A travessa e os pratos ficam num grupo próprio para inclinar;
      // a base fica parada.
      beam = new THREE.Group();
      iconGroup.add(beam);
    }
    if (definition.id === "livro") {
      // A capa de cima gira na lombada para o livro abrir um pouco.
      coverPivot = new THREE.Group();
      coverPivot.position.set(-0.48, 0.01, 0);
      iconGroup.add(coverPivot);
    }
    for (const part of definition.parts) {
      const mesh = tribunal3dBuildPart(THREE, part);
      if (!mesh) continue;
      if (definition.id === "balanca" && part.position[1] >= 0) {
        beam.add(mesh);
      } else if (definition.id === "livro" && part.position[1] >= 0.1 && part.shape === "box") {
        // Capa de cima: gira na lombada, não no próprio centro.
        mesh.position.set(part.position[0] + 0.48, part.position[1] - 0.01, part.position[2]);
        coverPivot.add(mesh);
      } else {
        iconGroup.add(mesh);
      }
    }
    group.add(iconGroup);
    return { id: definition.id, group: iconGroup, baseY: definition.position[1], phase: definition.phase, spinStartedAt: null, strikeStartedAt: null, bookOpenStartedAt: null, beam, coverPivot };
  });
  // Poeira dourada flutuando na cena.
  const dustBase = tribunal3dDustPositions(TRIBUNAL_3D_DUST_COUNT, 7);
  const dustGeometry = new THREE.BufferGeometry();
  const dustArray = new Float32Array(dustBase.length * 3);
  dustBase.forEach((point, index) => {
    dustArray[index * 3] = point.x;
    dustArray[index * 3 + 1] = point.y;
    dustArray[index * 3 + 2] = point.z;
  });
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustArray, 3));
  const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({ color: 0xc9a227, size: 0.045, transparent: true, opacity: 0.7 }));
  scene.add(dust);
  return { renderer, scene, camera, group, icons, dust, dustBase, running: false, rafId: null, parallax: { x: 0, y: 0 }, drag: null, startAt: Date.now(), tiltTarget: tribunal3dTiltFromOutcome(tribunal3dOutcome).tilt, tiltCurrent: 0 };
}

function tribunal3dRenderFrame(state) {
  const now = Date.now();
  const elapsed = now - state.startAt;
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // A balança inclina devagar até o ângulo do último relato.
  state.tiltCurrent += (state.tiltTarget - state.tiltCurrent) * 0.08;
  let shakeX = 0;
  let shakeY = 0;
  for (const icon of state.icons) {
    if (reducedMotion) {
      icon.group.rotation.y = 0.35;
      icon.group.position.y = icon.baseY;
      if (icon.beam) icon.beam.rotation.z = state.tiltCurrent;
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
    if (icon.beam) icon.beam.rotation.z = state.tiltCurrent;
    if (icon.id === "martelo" && icon.strikeStartedAt !== null) {
      const progress = Math.min(1, Math.max(0, (now - icon.strikeStartedAt) / TRIBUNAL_3D_STRIKE_DURATION_MS));
      icon.group.rotation.z = tribunal3dStrikeAngle(progress);
      const shake = tribunal3dCameraShakeOffset(progress, 0.12);
      shakeX = shake.x;
      shakeY = shake.y;
      if (progress >= 1) {
        icon.strikeStartedAt = null;
        icon.group.rotation.z = 0;
      }
    }
    if (icon.id === "livro" && icon.coverPivot && icon.bookOpenStartedAt !== null) {
      const progress = Math.min(1, Math.max(0, (now - icon.bookOpenStartedAt) / TRIBUNAL_3D_BOOK_OPEN_DURATION_MS));
      icon.coverPivot.rotation.z = -tribunal3dBookOpenAngle(progress);
      if (progress >= 1) {
        icon.bookOpenStartedAt = null;
        icon.coverPivot.rotation.z = 0;
      }
    }
  }
  // Poeira subindo devagar.
  if (!reducedMotion && state.dust) {
    const positions = state.dust.geometry.attributes.position.array;
    state.dustBase.forEach((point, index) => {
      positions[index * 3 + 1] = tribunal3dDustY(point.y, elapsed, point.speed);
    });
    state.dust.geometry.attributes.position.needsUpdate = true;
  }
  state.group.rotation.y += (state.parallax.y - state.group.rotation.y) * 0.12;
  state.group.rotation.x += (state.parallax.x - state.group.rotation.x) * 0.12;
  if (!reducedMotion) {
    const orbit = tribunal3dCameraOrbitAt(elapsed);
    state.camera.position.x = Math.sin(orbit) * 0.9 + shakeX;
    state.camera.position.y = 0.4 + shakeY;
    state.camera.lookAt(0, 0, 0);
  }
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
    // Cada ícone reage do seu jeito: o martelo bate com tremor, o
    // livro abre um pouco, a balança gira.
    if (target.id === "martelo") target.strikeStartedAt = Date.now();
    if (target.id === "livro") target.bookOpenStartedAt = Date.now();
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
// estáticos continuam no lugar. Depois de montar a cena, confere se
// o canvas está mesmo dentro do container e tenta de novo uma vez
// se não estiver (a falha da Fase 24 era silenciosa).
function tribunal3dEnsureStarted() {
  const container = tribunal3dContainer();
  if (!container) return Promise.resolve(false);
  if (tribunal3dState) {
    const reducedMotion = Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (reducedMotion) tribunal3dRenderFrame(tribunal3dState);
    else tribunal3dStartLoop(tribunal3dState);
    tribunal3dSetStatus("3d");
    return Promise.resolve(true);
  }
  const preferenceOn = tribunal3dReadPreference();
  tribunal3dUpdateToggle(preferenceOn);
  if (!preferenceOn) {
    tribunal3dShowFallback();
    tribunal3dSetStatus("off");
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
    // O canvas precisa estar dentro do container e visível: sem ele,
    // a cena rodaria invisível como na Fase 24.
    if (!container.querySelector("canvas")) {
      tribunal3dState = null;
      tribunal3dShowFallback();
      if (tribunal3dRetryCount < 1) {
        tribunal3dRetryCount += 1;
        setTimeout(() => { tribunal3dRetryCount = 0; tribunal3dEnsureStarted(); }, TRIBUNAL_3D_RETRY_DELAY_MS);
      }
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
    tribunal3dSetStatus("3d");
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
