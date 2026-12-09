const menu = document.querySelector("#menu");
const modeSelection = document.querySelector("#mode-selection");
const gameView = document.querySelector("#game");
const canvas = document.querySelector("#game-canvas");
const playButton = document.querySelector("#play-button");
const mobileButton = document.querySelector("#mobile-button");
const computerButton = document.querySelector("#computer-button");
const selectionBackButton = document.querySelector("#selection-back-button");
const backButton = document.querySelector("#back-button");
const controlHint = document.querySelector("#control-hint");
const lookHint = document.querySelector("#look-hint");
const joystickBase = document.querySelector("#joystick-base");
const joystickKnob = document.querySelector("#joystick-knob");

const MAP_RADIUS = 21;
const WALK_RADIUS = 18;
const PLAYER_HEIGHT = 1.75;
const WALK_SPEED = 5.2;
const JOYSTICK_RADIUS = 42;
const WALL_TEXTURE_URL =
  "https://assets.babylonjs.com/textures/stoneso.png";
const FLOOR_TEXTURE_URL =
  "https://assets.babylonjs.com/environments/rockyGround.jpg";

const keys = new Set();
const obstacles = [];
const joystickInput = { x: 0, y: 0 };
const stoneMaterials = [];

let engine;
let scene;
let camera;
let currentMode = null;
let animationStarted = false;
let randomSeed = 83;
let previousLookPosition = { x: 0, y: 0 };
let lookPointerId = null;
let joystickPointerId = null;

function random() {
  randomSeed = (randomSeed * 16807) % 2147483647;
  return (randomSeed - 1) / 2147483646;
}

function createStoneMaterials() {
  const stoneTexture = new BABYLON.Texture(
    WALL_TEXTURE_URL,
    scene,
    false,
    false,
    BABYLON.Texture.TRILINEAR_SAMPLINGMODE,
    undefined,
    (message, error) => {
      console.warn("A textura de pedra não pôde ser carregada.", message, error);
    },
  );
  stoneTexture.uScale = 2.5;
  stoneTexture.vScale = 2.5;

  const tints = [
    new BABYLON.Color3(0.68, 0.68, 0.62),
    new BABYLON.Color3(0.54, 0.56, 0.52),
    new BABYLON.Color3(0.76, 0.73, 0.64),
    new BABYLON.Color3(0.46, 0.49, 0.46),
    new BABYLON.Color3(0.62, 0.63, 0.57),
  ];

  for (let index = 0; index < tints.length; index += 1) {
    const material = new BABYLON.StandardMaterial(
      `stone-material-${index}`,
      scene,
    );
    material.diffuseTexture = stoneTexture;
    material.diffuseColor = tints[index];
    material.specularColor = new BABYLON.Color3(0.12, 0.12, 0.1);
    material.specularPower = 32;
    material.maxSimultaneousLights = 10;
    stoneMaterials.push(material);
  }

  const groundTexture = new BABYLON.Texture(
    FLOOR_TEXTURE_URL,
    scene,
    false,
    false,
    BABYLON.Texture.TRILINEAR_SAMPLINGMODE,
    undefined,
    (message) => {
      console.warn("A textura do piso não pôde ser carregada.", message);
    },
  );
  groundTexture.uScale = 12;
  groundTexture.vScale = 12;

  const groundMaterial = new BABYLON.StandardMaterial("ground-material", scene);
  groundMaterial.diffuseTexture = groundTexture;
  groundMaterial.diffuseColor = new BABYLON.Color3(0.55, 0.57, 0.52);
  groundMaterial.specularColor = BABYLON.Color3.Black();
  groundMaterial.maxSimultaneousLights = 10;

  const mossMaterial = new BABYLON.StandardMaterial("moss-material", scene);
  mossMaterial.diffuseColor = new BABYLON.Color3(0.2, 0.28, 0.19);
  mossMaterial.specularColor = BABYLON.Color3.Black();
  mossMaterial.maxSimultaneousLights = 10;

  const ironMaterial = new BABYLON.StandardMaterial("iron-material", scene);
  ironMaterial.diffuseColor = new BABYLON.Color3(0.13, 0.15, 0.14);
  ironMaterial.specularColor = new BABYLON.Color3(0.42, 0.42, 0.36);
  ironMaterial.alpha = 1;
  ironMaterial.maxSimultaneousLights = 10;

  return { groundMaterial, mossMaterial, ironMaterial };
}

function addBox(
  name,
  position,
  size,
  material,
  rotationY = 0,
  rotationZ = 0,
) {
  const mesh = BABYLON.MeshBuilder.CreateBox(
    name,
    { width: size.x, height: size.y, depth: size.z },
    scene,
  );
  mesh.position.copyFrom(position);
  mesh.rotation.y = rotationY;
  mesh.rotation.z = rotationZ;
  mesh.material = material;
  mesh.receiveShadows = true;
  return mesh;
}

function addCylinder(
  name,
  x,
  y,
  z,
  radiusTop,
  radiusBottom,
  height,
  material,
  tessellation = 10,
) {
  const mesh = BABYLON.MeshBuilder.CreateCylinder(
    name,
    {
      diameterTop: radiusTop * 2,
      diameterBottom: radiusBottom * 2,
      height,
      tessellation,
    },
    scene,
  );
  mesh.position.set(x, y, z);
  mesh.material = material;
  mesh.receiveShadows = true;
  return mesh;
}

function addPointLight(name, x, y, z, color, intensity, range) {
  const light = new BABYLON.PointLight(
    name,
    new BABYLON.Vector3(x, y, z),
    scene,
  );
  light.diffuse = color;
  light.specular = color;
  light.intensity = intensity;
  light.range = range;
  return light;
}

function createGround(materials) {
  const base = BABYLON.MeshBuilder.CreateCylinder(
    "arena-foundation",
    {
      diameterTop: MAP_RADIUS * 2,
      diameterBottom: MAP_RADIUS * 2 + 1.2,
      height: 1.1,
      tessellation: 80,
    },
    scene,
  );
  base.position.y = -0.6;
  base.material = stoneMaterials[3];

  const floor = BABYLON.MeshBuilder.CreateDisc(
    "arena-floor",
    { radius: MAP_RADIUS - 0.25, tessellation: 80 },
    scene,
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.03;
  floor.material = materials.groundMaterial;

  for (let index = 0; index < 64; index += 1) {
    const angle = random() * Math.PI * 2;
    const radius = 5 + random() * 13;
    const moss = BABYLON.MeshBuilder.CreateSphere(
      `moss-patch-${index}`,
      { diameter: 1, segments: 5 },
      scene,
    );
    const size = 0.35 + random() * 0.8;
    moss.position.set(
      Math.cos(angle) * radius,
      0.13,
      Math.sin(angle) * radius,
    );
    moss.scaling.set(size, 0.06, size * 0.8);
    moss.material = materials.mossMaterial;
  }
}

function createOuterWall() {
  const rows = 9;
  const count = 72;

  for (let row = 0; row < rows; row += 1) {
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2;
      const distanceFromGate = Math.abs(Math.atan2(
        Math.sin(angle - Math.PI),
        Math.cos(angle - Math.PI),
      ));

      if (distanceFromGate < 0.17) continue;

      const width = 1.2 + random() * 0.65;
      const height = row === rows - 1
        ? 1.7 + random() * 0.3
        : 0.9 + random() * 0.5;
      const radius = 19.55 + random() * 0.45;
      const y = 0.45 + row * 1.02 + (random() - 0.5) * 0.18;
      const material = stoneMaterials[
        Math.floor(random() * stoneMaterials.length)
      ];

      addBox(
        `wall-block-${row}-${index}`,
        new BABYLON.Vector3(
          Math.sin(angle) * radius,
          y,
          Math.cos(angle) * radius,
        ),
        new BABYLON.Vector3(width, height, 1.35 + random() * 0.4),
        material,
        angle,
        (random() - 0.5) * 0.1,
      );
    }
  }

  for (let index = 0; index < 72; index += 1) {
    const angle = random() * Math.PI * 2;
    const radius = 19.5 + random() * 0.75;
    const height = 0.5 + random() * 1.8;
    const rock = BABYLON.MeshBuilder.CreateSphere(
      `wall-rubble-${index}`,
      { diameter: 1, segments: 2 },
      scene,
    );
    rock.position.set(
      Math.sin(angle) * radius,
      height * 0.45,
      Math.cos(angle) * radius,
    );
    rock.scaling.set(0.9 + random() * 0.9, height, 0.7 + random() * 0.8);
    rock.rotation.set(random(), random(), random());
    rock.material = stoneMaterials[Math.floor(random() * stoneMaterials.length)];
  }
}

function createGate(materials) {
  const gateZ = -19.25;
  const frameMaterial = stoneMaterials[2];

  for (const side of [-1, 1]) {
    const x = side * 3.35;
    addBox(
      `gate-pillar-${side}`,
      new BABYLON.Vector3(x, 3.25, gateZ),
      new BABYLON.Vector3(1.45, 6.7, 1.8),
      frameMaterial,
    );
    addBox(
      `gate-capital-${side}`,
      new BABYLON.Vector3(x, 6.65, gateZ),
      new BABYLON.Vector3(1.8, 0.55, 2),
      stoneMaterials[0],
    );
    obstacles.push({ x, z: gateZ, radius: 1.0 });
  }

  for (let index = 0; index <= 14; index += 1) {
    const angle = (index / 14) * Math.PI;
    const x = Math.cos(angle) * 3.35;
    const y = 6.15 + Math.sin(angle) * 2.2;
    addBox(
      `gate-arch-block-${index}`,
      new BABYLON.Vector3(x, y, gateZ),
      new BABYLON.Vector3(1.05, 0.9, 1.6),
      stoneMaterials[(index + 1) % stoneMaterials.length],
      0,
      angle - Math.PI / 2,
    );
  }

  for (let index = 0; index < 17; index += 1) {
    const x = -2.6 + index * 0.325;
    addCylinder(
      `gate-iron-bar-${index}`,
      x,
      3.05,
      gateZ + 0.4,
      0.065,
      0.065,
      6.1,
      materials.ironMaterial,
      8,
    );
  }

  for (const y of [0.8, 2.4, 4, 5.6]) {
    addBox(
      `gate-crossbar-${y}`,
      new BABYLON.Vector3(0, y, gateZ + 0.4),
      new BABYLON.Vector3(5.7, 0.12, 0.13),
      materials.ironMaterial,
    );
  }

  addPointLight(
    "gate-lantern-light",
    0,
    6,
    -16.3,
    new BABYLON.Color3(1, 0.7, 0.34),
    7,
    20,
  );
}

function createBrokenColumn(x, z, height, name) {
  const radius = 0.78;
  const material = stoneMaterials[Math.floor(random() * stoneMaterials.length)];

  addCylinder(
    `${name}-base`,
    x,
    0.32,
    z,
    radius + 0.35,
    radius + 0.42,
    0.64,
    material,
    10,
  );
  addCylinder(
    `${name}-plinth`,
    x,
    0.72,
    z,
    radius + 0.1,
    radius + 0.2,
    0.24,
    stoneMaterials[1],
    10,
  );
  addCylinder(
    `${name}-shaft`,
    x,
    0.84 + height / 2,
    z,
    radius * 0.78,
    radius,
    height,
    material,
    10,
  );
  addCylinder(
    `${name}-capital`,
    x,
    0.96 + height,
    z,
    radius + 0.34,
    radius + 0.22,
    0.42,
    stoneMaterials[0],
    10,
  );

  obstacles.push({ x, z, radius: 1.35 });
}

function createBrokenArch(x, z, rotation = 0, name = "ruined-arch") {
  for (const side of [-1, 1]) {
    const localX = side * 2.15;
    const postX = x + localX * Math.cos(rotation);
    const postZ = z - localX * Math.sin(rotation);
    const post = addBox(
      `${name}-post-${side}`,
      new BABYLON.Vector3(postX, 2.6, postZ),
      new BABYLON.Vector3(1.05, 5.2, 1.1),
      stoneMaterials[3],
      rotation,
    );
    obstacles.push({ x: postX, z: postZ, radius: 0.85 });

    if (side < 0) {
      post.rotation.z = -0.08;
    }
  }

  for (let index = 0; index < 6; index += 1) {
    const t = index / 5;
    const localX = -2.0 + t * 4;
    const y = 5.0 + Math.sin(t * Math.PI) * 1.1;
    const block = addBox(
      `${name}-arch-block-${index}`,
      new BABYLON.Vector3(
        x + localX * Math.cos(rotation),
        y,
        z - localX * Math.sin(rotation),
      ),
      new BABYLON.Vector3(0.95, 0.8, 1.1),
      stoneMaterials[(index + 2) % stoneMaterials.length],
      rotation,
      (random() - 0.5) * 0.08,
    );

    if (index === 2 || index === 3) {
      block.position.y -= 1.0;
    }
  }
}

function createAltar(materials) {
  addCylinder("altar-foot", 0, 0.32, 0, 2.35, 2.55, 0.64, stoneMaterials[3], 12);
  addCylinder("altar-base", 0, 0.8, 0, 1.95, 2.25, 0.32, stoneMaterials[1], 12);
  addCylinder("altar-bowl", 0, 1.12, 0, 1.55, 1.95, 0.34, stoneMaterials[2], 12);
  addCylinder("altar-top", 0, 1.36, 0, 1.35, 1.55, 0.18, materials.mossMaterial, 12);

  const relic = BABYLON.MeshBuilder.CreateBox(
    "green-relic",
    { width: 1.0, height: 0.28, depth: 1.0 },
    scene,
  );
  relic.position.set(0, 1.62, 0);
  relic.rotation.y = Math.PI / 4;
  const relicMaterial = new BABYLON.StandardMaterial("relic-material", scene);
  relicMaterial.diffuseColor = new BABYLON.Color3(0.35, 0.5, 0.18);
  relicMaterial.emissiveColor = new BABYLON.Color3(0.12, 0.22, 0.04);
  relic.material = relicMaterial;

  addPointLight(
    "relic-glow",
    0,
    2.1,
    0,
    new BABYLON.Color3(0.55, 0.85, 0.28),
    2.5,
    9,
  );
  obstacles.push({ x: 0, z: 0, radius: 2.8 });
}

function createRoof() {
  const roofProfile = [
    new BABYLON.Vector3(20.3, 0, 0),
    new BABYLON.Vector3(19.9, 0.35, 0),
    new BABYLON.Vector3(18.6, 1.4, 0),
    new BABYLON.Vector3(16.2, 3.0, 0),
    new BABYLON.Vector3(13.2, 4.8, 0),
    new BABYLON.Vector3(9.4, 6.5, 0),
    new BABYLON.Vector3(5.3, 8.0, 0),
    new BABYLON.Vector3(1.0, 9.1, 0),
  ];

  const roof = BABYLON.MeshBuilder.CreateLathe(
    "stone-vault-ceiling",
    {
      shape: roofProfile,
      tessellation: 80,
      sideOrientation: BABYLON.Mesh.DOUBLESIDE,
    },
    scene,
  );
  roof.position.y = 8.5;

  const roofMaterial = new BABYLON.StandardMaterial("roof-material", scene);
  roofMaterial.diffuseTexture = stoneMaterials[3].diffuseTexture;
  roofMaterial.diffuseColor = new BABYLON.Color3(0.5, 0.51, 0.46);
  roofMaterial.specularColor = new BABYLON.Color3(0.08, 0.08, 0.07);
  roofMaterial.backFaceCulling = false;
  roofMaterial.twoSidedLighting = true;
  roofMaterial.maxSimultaneousLights = 10;
  roof.material = roofMaterial;

  const supportRing = BABYLON.MeshBuilder.CreateTorus(
    "ceiling-support-ring",
    { diameter: 39.4, thickness: 0.62, tessellation: 80 },
    scene,
  );
  supportRing.position.y = 8.75;
  supportRing.material = stoneMaterials[1];

  const apex = new BABYLON.Vector3(0, 17.6, 0);
  const up = BABYLON.Vector3.Up();

  for (let index = 0; index < 16; index += 1) {
    const angle = (index / 16) * Math.PI * 2;
    const end = new BABYLON.Vector3(
      Math.sin(angle) * 18.5,
      9,
      Math.cos(angle) * 18.5,
    );
    const direction = end.subtract(apex);
    const length = direction.length();
    direction.normalize();

    const rib = BABYLON.MeshBuilder.CreateCylinder(
      "vault-rib-" + index,
      { height: length, diameter: 0.48, tessellation: 8 },
      scene,
    );
    rib.position.copyFrom(apex.add(end).scale(0.5));

    const axis = BABYLON.Vector3.Cross(up, direction).normalize();
    const angleFromUp = Math.acos(
      BABYLON.Vector3.Dot(up, direction),
    );
    rib.rotationQuaternion = BABYLON.Quaternion.RotationAxis(
      axis,
      angleFromUp,
    );
    rib.material = stoneMaterials[2];
  }
}

function createTorches() {
  const torchColumns = [
    { x: 8, z: -6, height: 5.2 },
    { x: -8, z: -8, height: 4.4 },
    { x: 12, z: 1, height: 5.7 },
    { x: -13, z: 3, height: 4.8 },
    { x: 8, z: 13, height: 4.2 },
    { x: -8, z: 13, height: 5.5 },
  ];

  torchColumns.forEach(({ x, z, height }, index) => {
    const inward = new BABYLON.Vector3(-x, 0, -z).normalize();
    const mountHeight = height * 0.72;
    const bracketDistance = 1.25;
    const bracket = addCylinder(
      `torch-bracket-${index}`,
      x + inward.x * bracketDistance,
      mountHeight,
      z + inward.z * bracketDistance,
      0.09,
      0.09,
      1.3,
      stoneMaterials[4],
      8,
    );
    const bracketRotation = new BABYLON.Quaternion();
    BABYLON.Quaternion.FromUnitVectorsToRef(
      BABYLON.Vector3.Up(),
      inward,
      bracketRotation,
    );
    bracket.rotationQuaternion = bracketRotation;

    const flame = BABYLON.MeshBuilder.CreateSphere(
      `torch-flame-${index}`,
      { diameter: 0.5, segments: 8 },
      scene,
    );
    flame.position.set(
      x + inward.x * (bracketDistance + 0.65),
      mountHeight + 0.48,
      z + inward.z * (bracketDistance + 0.65),
    );
    const flameMaterial = new BABYLON.StandardMaterial(
      `torch-flame-material-${index}`,
      scene,
    );
    flameMaterial.emissiveColor = new BABYLON.Color3(1, 0.42, 0.1);
    flameMaterial.diffuseColor = new BABYLON.Color3(0.9, 0.33, 0.08);
    flame.material = flameMaterial;

    addPointLight(
      `torch-light-${index}`,
      flame.position.x,
      flame.position.y,
      flame.position.z,
      new BABYLON.Color3(1, 0.55, 0.23),
      4.5,
      19,
    );
  });
}


function configureImportedRoot(root, name, position, scale, rotation = null) {
  root.name = name;
  root.position.copyFrom(position);
  if (typeof scale === "number") {
    root.scaling.setAll(scale);
  } else {
    root.scaling.copyFrom(scale);
  }
  root.rotationQuaternion = null;
  root.rotation.copyFrom(
    rotation ?? BABYLON.Vector3.Zero(),
  );
  root.isPickable = false;

  for (const mesh of root.getChildMeshes()) {
    mesh.isPickable = false;
    mesh.checkCollisions = false;
  }

  return root;
}

function applyTextureToModel(root, texture, excludedMaterials = []) {
  const excluded = new Set(excludedMaterials);
  const meshes = [root, ...root.getChildMeshes()];

  for (const mesh of meshes) {
    const material = mesh.material;
    if (!material || excluded.has(material.name)) continue;

    if (material instanceof BABYLON.PBRMaterial) {
      material.albedoTexture = texture;
    } else if ("diffuseTexture" in material) {
      material.diffuseTexture = texture;
    }
  }
}

async function importGLB(fileName) {
  const result = await BABYLON.SceneLoader.ImportMeshAsync(
    "",
    "./3D/",
    fileName,
    scene,
  );
  const root = result.meshes.find((mesh) => !mesh.parent)
    ?? result.meshes[0];

  if (!root) {
    throw new Error(`O arquivo ${fileName} nao contem malhas carregaveis.`);
  }

  return root;
}

function placeModelInstances(
  root,
  baseName,
  positions,
  scale,
  rotationY = 0,
  obstacleRadius = 0,
) {
  positions.forEach((position, index) => {
    const instance = index === 0
      ? root
      : root.clone(`${baseName}-${index + 1}`, null, false);

    if (!instance) {
      console.warn(`Nao foi possivel duplicar o modelo ${baseName}.`);
      return;
    }

    configureImportedRoot(
      instance,
      `${baseName}-${index + 1}`,
      position,
      scale,
      new BABYLON.Vector3(0, rotationY, 0),
    );

    if (obstacleRadius > 0) {
      obstacles.push({
        x: position.x,
        z: position.z,
        radius: obstacleRadius,
      });
    }
  });
}

async function loadGLBSceneAssets(materials) {
  const wallTexture = stoneMaterials[0].diffuseTexture;
  const floorTexture = materials.groundMaterial.diffuseTexture;

  const gatePromise = importGLB("portao.glb")
    .then((gate) => {
      configureImportedRoot(
        gate,
        "imported-gate",
        new BABYLON.Vector3(0, 8.05, -19.25),
        new BABYLON.Vector3(7.8, 3, 8.8),
        new BABYLON.Vector3(-Math.PI / 2, 0, 0),
      );

      for (const mesh of [...scene.meshes]) {
        if (
          mesh.name.startsWith("gate-iron-bar-") ||
          mesh.name.startsWith("gate-crossbar-")
        ) {
          mesh.dispose();
        }
      }
      obstacles.push({ x: 0, z: -19.25, radius: 2.7 });
      console.info("Modelo 3D carregado: portao.glb");
    })
    .catch((error) => {
      console.error("Nao foi possivel carregar portao.glb.", error);
    });

  try {
    const path = await importGLB("chao.gbl.glb");
    applyTextureToModel(path, floorTexture);
    const floorPositions = [];
    const tileScale = 1.5;
    const tileWidth = 1.9844 * tileScale;
    const tileDepth = 3.9117 * tileScale;
    const floorRadius = MAP_RADIUS - 1;
    const rowCount = Math.ceil(floorRadius / tileDepth);
    const columnCount = Math.ceil(floorRadius / tileWidth);

    for (let row = -rowCount; row <= rowCount; row += 1) {
      const z = row * tileDepth;

      for (let columnIndex = -columnCount; columnIndex <= columnCount; columnIndex += 1) {
        const x = columnIndex * tileWidth;
        if (Math.hypot(x, z) > floorRadius + 1.1) continue;

        floorPositions.push(new BABYLON.Vector3(x, 0.02, z));
      }
    }

    placeModelInstances(
      path,
      "stone-floor",
      floorPositions,
      tileScale,
      0,
    );
    scene.getMeshByName("arena-floor")?.dispose();
    console.info(
      `Piso carregado em ${floorPositions.length} pecas: chao.gbl.glb`,
    );
  } catch (error) {
    console.error("Nao foi possivel carregar chao.gbl.glb.", error);
  }

  try {
    const column = await importGLB("coluna.glb");
    applyTextureToModel(column, wallTexture);
    const columnPositions = [
      new BABYLON.Vector3(8, 0, -6),
      new BABYLON.Vector3(-8, 0, -8),
      new BABYLON.Vector3(12, 0, 1),
      new BABYLON.Vector3(-13, 0, 3),
      new BABYLON.Vector3(8, 0, 13),
      new BABYLON.Vector3(-8, 0, 13),
    ];
    const proceduralColumnNames = [
      "column-north-east",
      "column-north-west",
      "column-east",
      "column-west",
      "column-south-east",
      "column-south-west",
    ];

    for (const columnName of proceduralColumnNames) {
      for (const part of ["base", "plinth", "shaft", "capital"]) {
        scene.getMeshByName(`${columnName}-${part}`)?.dispose();
      }
    }

    placeModelInstances(
      column,
      "stone-column",
      columnPositions,
      1,
      0,
    );
    console.info("Modelo coluna.glb substituiu as seis colunas procedurais.");
  } catch (error) {
    console.error("Nao foi possivel carregar coluna.glb.", error);
  }

  const rockAssets = [
    {
      fileName: "pedra.glb",
      name: "rock",
      scale: 2,
      positions: [
        new BABYLON.Vector3(-15, 0.04, 8),
        new BABYLON.Vector3(15, 0.04, 8),
        new BABYLON.Vector3(-14, 0.04, -7),
        new BABYLON.Vector3(14, 0.04, -7),
      ],
      excludedMaterials: [],
    },
    {
      fileName: "pedra_com_musgo.glb",
      name: "moss-rock",
      scale: 1.8,
      positions: [
        new BABYLON.Vector3(-15, 0.04, 1),
        new BABYLON.Vector3(15, 0.04, 3),
        new BABYLON.Vector3(-6, 0.04, 15),
        new BABYLON.Vector3(7, 0.04, 16),
      ],
      excludedMaterials: ["Green"],
    },
    {
      fileName: "pedra_com_musgo02.glb",
      name: "moss-rock-variant",
      scale: 2,
      positions: [
        new BABYLON.Vector3(-14, 0.04, -14),
        new BABYLON.Vector3(14, 0.04, -14),
        new BABYLON.Vector3(-14, 0.04, 13),
        new BABYLON.Vector3(14, 0.04, 13),
      ],
      excludedMaterials: ["Green"],
    },
  ];

  for (const asset of rockAssets) {
    try {
      const root = await importGLB(asset.fileName);
      applyTextureToModel(root, wallTexture, asset.excludedMaterials);
      placeModelInstances(
        root,
        asset.name,
        asset.positions,
        asset.scale,
        0,
        0.85 * asset.scale,
      );
      console.info(`Modelo 3D carregado: ${asset.fileName}`);
    } catch (error) {
      console.error(`Nao foi possivel carregar ${asset.fileName}.`, error);
    }
  }

  await gatePromise;
}

function createScene() {
  randomSeed = 83;
  obstacles.length = 0;

  engine = new BABYLON.Engine(
    canvas,
    true,
    { preserveDrawingBuffer: false, stencil: true },
    true,
  );
  scene = new BABYLON.Scene(engine);
  scene.clearColor = new BABYLON.Color4(0.055, 0.065, 0.06, 1);
  scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
  scene.fogColor = new BABYLON.Color3(0.055, 0.065, 0.06);
  scene.fogDensity = 0.006;

  camera = new BABYLON.UniversalCamera(
    "first-person-camera",
    new BABYLON.Vector3(0, PLAYER_HEIGHT, 14.2),
    scene,
  );
  camera.rotation.y = Math.PI;
  camera.minZ = 0.1;
  camera.maxZ = 120;
  camera.fov = 1.12;
  camera.inertia = 0;

  const lights = createStoneMaterials();

  const ambientLight = new BABYLON.HemisphericLight(
    "ambient-light",
    new BABYLON.Vector3(0, 1, 0),
    scene,
  );
  ambientLight.intensity = 0.58;
  ambientLight.diffuse = new BABYLON.Color3(0.72, 0.78, 0.9);
  ambientLight.groundColor = new BABYLON.Color3(0.18, 0.2, 0.17);

  const moonlight = new BABYLON.DirectionalLight(
    "roof-light",
    new BABYLON.Vector3(-0.35, -1, 0.25),
    scene,
  );
  moonlight.position.set(-8, 18, 6);
  moonlight.intensity = 0.85;
  moonlight.diffuse = new BABYLON.Color3(0.7, 0.76, 0.92);

  createGround(lights);
  createOuterWall();
  createGate(lights);
  createAltar(lights);
  createBrokenColumn(8, -6, 5.2, "column-north-east");
  createBrokenColumn(-8, -8, 4.4, "column-north-west");
  createBrokenColumn(12, 1, 5.7, "column-east");
  createBrokenColumn(-13, 3, 4.8, "column-west");
  createBrokenColumn(8, 13, 4.2, "column-south-east");
  createBrokenColumn(-8, 13, 5.5, "column-south-west");
  createBrokenArch(-10.5, -11.5, -0.15, "western-ruined-arch");
  createBrokenArch(11, 10.8, Math.PI / 2, "eastern-ruined-arch");
  createRoof();
  createTorches();
  loadGLBSceneAssets(lights);

  const floorGlow = new BABYLON.PointLight(
    "floor-fill-light",
    new BABYLON.Vector3(0, 7, 4),
    scene,
  );
  floorGlow.diffuse = new BABYLON.Color3(0.43, 0.52, 0.74);
  floorGlow.intensity = 2.5;
  floorGlow.range = 22;
}

function showModeSelection() {
  menu.classList.add("hidden");
  modeSelection.classList.remove("hidden");
}

function startRenderLoop() {
  if (animationStarted) return;
  animationStarted = true;

  engine.runRenderLoop(() => {
    if (!currentMode || !scene) return;

    const delta = Math.min(engine.getDeltaTime() / 1000, 0.05);
    updateMovement(delta);
    scene.render();
  });
}

function startGame(mode) {
  currentMode = mode;
  menu.classList.add("hidden");
  modeSelection.classList.add("hidden");
  gameView.classList.remove("hidden");
  gameView.classList.toggle("mobile-mode", mode === "mobile");

  if (mode === "mobile") {
    controlHint.textContent =
      "Use o controle para andar e arraste a tela para olhar.";
    lookHint.textContent = "Arraste a cena para olhar ao redor";
    lookHint.classList.remove("hidden");
  } else {
    controlHint.textContent =
      "WASD para andar · Mouse para olhar · Esc para liberar";
    lookHint.textContent = "Clique na cena para controlar a câmera";
    lookHint.classList.remove("hidden");
  }

  if (!engine) {
    createScene();
    engine.resize();
    startRenderLoop();
  }

  if (mode === "computer") {
    canvas.requestPointerLock?.();
  }
}

function updateMovement(delta) {
  if (currentMode === "computer" && document.pointerLockElement !== canvas) {
    return;
  }

  const forward = currentMode === "mobile"
    ? -joystickInput.y
    : Number(keys.has("KeyW")) - Number(keys.has("KeyS"));
  const sideways = currentMode === "mobile"
    ? joystickInput.x
    : Number(keys.has("KeyD")) - Number(keys.has("KeyA"));

  if (forward === 0 && sideways === 0) return;

  const magnitude = Math.hypot(forward, sideways);
  const directionScale = currentMode === "mobile" ? 1 : 1 / magnitude;
  const yaw = camera.rotation.y;
  const forwardX = Math.sin(yaw);
  const forwardZ = Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);
  const distance = WALK_SPEED * delta;

  const nextX = camera.position.x
    + (forwardX * forward + rightX * sideways)
    * directionScale
    * distance;
  const nextZ = camera.position.z
    + (forwardZ * forward + rightZ * sideways)
    * directionScale
    * distance;

  if (!canMoveTo(nextX, nextZ)) return;

  camera.position.x = nextX;
  camera.position.z = nextZ;
  camera.position.y = PLAYER_HEIGHT;
}

function canMoveTo(x, z) {
  if (Math.hypot(x, z) > WALK_RADIUS) return false;

  return !obstacles.some((obstacle) => {
    return Math.hypot(x - obstacle.x, z - obstacle.z) < obstacle.radius;
  });
}

function updateJoystick(event) {
  const bounds = joystickBase.getBoundingClientRect();
  const centerX = bounds.left + bounds.width / 2;
  const centerY = bounds.top + bounds.height / 2;
  const offsetX = event.clientX - centerX;
  const offsetY = event.clientY - centerY;
  const distance = Math.hypot(offsetX, offsetY);
  const scale = distance > JOYSTICK_RADIUS
    ? JOYSTICK_RADIUS / distance
    : 1;
  const x = offsetX * scale;
  const y = offsetY * scale;

  joystickInput.x = x / JOYSTICK_RADIUS;
  joystickInput.y = y / JOYSTICK_RADIUS;
  joystickKnob.style.transform = `translate(${x}px, ${y}px)`;
}

function resetJoystick() {
  joystickPointerId = null;
  joystickInput.x = 0;
  joystickInput.y = 0;
  joystickKnob.style.transform = "translate(0, 0)";
}

function returnToMenu() {
  if (document.pointerLockElement === canvas) {
    document.exitPointerLock();
  }

  keys.clear();
  resetJoystick();
  currentMode = null;
  gameView.classList.add("hidden");
  gameView.classList.remove("mobile-mode");
  modeSelection.classList.add("hidden");
  menu.classList.remove("hidden");
}

function finishLooking(event) {
  if (event.pointerId === lookPointerId) {
    lookPointerId = null;
  }
}

function handleCanvasPointerDown(event) {
  if (currentMode !== "mobile" || event.pointerType !== "touch") return;

  lookPointerId = event.pointerId;
  previousLookPosition = { x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
  event.preventDefault();
}

function handleCanvasPointerMove(event) {
  if (event.pointerId !== lookPointerId || currentMode !== "mobile") return;

  const movementX = event.clientX - previousLookPosition.x;
  const movementY = event.clientY - previousLookPosition.y;
  previousLookPosition = { x: event.clientX, y: event.clientY };

  camera.rotation.y += movementX * 0.0035;
  camera.rotation.x = BABYLON.Scalar.Clamp(
    camera.rotation.x + movementY * 0.0035,
    -Math.PI / 2,
    Math.PI / 2,
  );
}

playButton.addEventListener("click", showModeSelection);
mobileButton.addEventListener("click", () => startGame("mobile"));
computerButton.addEventListener("click", () => startGame("computer"));
selectionBackButton.addEventListener("click", () => {
  modeSelection.classList.add("hidden");
  menu.classList.remove("hidden");
});
backButton.addEventListener("click", returnToMenu);

canvas.addEventListener("click", () => {
  if (currentMode === "computer" && document.pointerLockElement !== canvas) {
    canvas.requestPointerLock?.();
  }
});
canvas.addEventListener("pointerdown", handleCanvasPointerDown);
canvas.addEventListener("pointermove", handleCanvasPointerMove);
canvas.addEventListener("pointerup", finishLooking);
canvas.addEventListener("pointercancel", finishLooking);

joystickBase.addEventListener("pointerdown", (event) => {
  if (currentMode !== "mobile") return;

  joystickPointerId = event.pointerId;
  joystickBase.setPointerCapture(event.pointerId);
  updateJoystick(event);
  event.preventDefault();
});
joystickBase.addEventListener("pointermove", (event) => {
  if (event.pointerId === joystickPointerId) {
    updateJoystick(event);
  }
});
joystickBase.addEventListener("pointerup", (event) => {
  if (event.pointerId === joystickPointerId) {
    resetJoystick();
  }
});
joystickBase.addEventListener("pointercancel", resetJoystick);

document.addEventListener("pointerlockchange", () => {
  if (currentMode !== "computer") return;

  if (document.pointerLockElement === canvas) {
    lookHint.classList.add("hidden");
  } else {
    lookHint.classList.remove("hidden");
  }
});
document.addEventListener("mousemove", (event) => {
  if (document.pointerLockElement !== canvas || currentMode !== "computer") {
    return;
  }

  camera.rotation.y += event.movementX * 0.002;
  camera.rotation.x = BABYLON.Scalar.Clamp(
    camera.rotation.x + event.movementY * 0.002,
    -Math.PI / 2,
    Math.PI / 2,
  );
});

window.addEventListener("keydown", (event) => {
  keys.add(event.code);
});
window.addEventListener("keyup", (event) => {
  keys.delete(event.code);
});
window.addEventListener("blur", () => {
  keys.clear();
  resetJoystick();
});
window.addEventListener("resize", () => {
  engine?.resize();
});


