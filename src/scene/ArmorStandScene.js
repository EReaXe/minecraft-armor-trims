import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  createWoodTextures,
  createStoneBaseTextures,
  createPedestalTexture,
  createEnchantGlintTexture,
  createArmorBoxMaterials,
} from '../textures/pixelArtGenerator.js';
import {
  createDefaultSkinCanvas,
  fetchVanillaDefaultSkin,
  buildPlayerSkinMaterials,
} from '../textures/skinLoader.js';
import { loadVanillaArmorSlotMaterials } from '../textures/mcAssetsApi.js';
import {
  buildExtrudedWeaponGroup,
  buildShieldGroup,
  buildBackAccessoryGroup,
} from '../textures/accessoryBuilder.js';
import { ENVIRONMENTS, POSES } from '../data/minecraftData.js';

const PX = 1 / 16; // 16 MC pixels = 1 world unit

export class ArmorStandScene {
  constructor(container) {
    this.container = container;
    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();

    this.glintEnabled = false;
    this.autoRotate = false;
    this.modelMode = 'stand'; // 'stand' | 'player'
    this.skinSlim = false;
    this.skinOverlayVisible = true;
    this.currentSkinSource = createDefaultSkinCanvas('steve');
    this.standOnlyMeshes = [];
    this.playerOverlayMeshes = [];
    this.currentPose = POSES.classic;
    this.targetPose = POSES.classic;

    this.armorMeshes = {
      helmet: [],
      chestplate: [],
      leggings: [],
      boots: [],
    };
    this.glintOverlays = [];
    this.hitboxes = [];
    this.highlightBoxes = {};
    this.activeHighlightSlot = null;

    // Bounce animation timers per slot
    this.slotBounce = {
      helmet: 0,
      chestplate: 0,
      leggings: 0,
      boots: 0,
    };
    this.slotRequestToken = {
      helmet: 0,
      chestplate: 0,
      leggings: 0,
      boots: 0,
    };
    this.weaponRequestToken = 0;
    this.backRequestToken = 0;
    this.shieldRequestToken = 0;
    this.cameraAnimTarget = null;

    // Burst particles on equip / trim
    this.burstParticles = [];

    this._initRenderer();
    this._initSceneAndLights();
    this._buildPedestal();
    this._buildArmorStand();
    this._buildHitboxesAndHighlights();
    this._buildAmbientParticles();
    this._bindResize();
    this._animate();

    // Preload official Mojang vanilla Steve skin so Player mode shows the real in-game Steve
    const initialFallback = this.currentSkinSource;
    fetchVanillaDefaultSkin('steve').then((img) => {
      if (this.currentSkinSource === initialFallback && img && img !== initialFallback) {
        this.currentSkinSource = img;
        this._rebuildPlayerModel();
      }
    });
  }

  _initRenderer() {
    this.isMobile = window.innerWidth <= 900;
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isMobile,
      alpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false, // Zero-copy swapchain (captureScreenshot renders synchronously before readback)
    });
    this.renderer.setPixelRatio(this.isMobile ? 1 : Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    // Disable real-time 2nd-pass shadow maps on mobile GPUs (e.g. PowerVR GE8320) for 2x+ FPS
    this.renderer.shadowMap.enabled = !this.isMobile;
    if (!this.isMobile) {
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.14;
    } else {
      // Mobile Lite Mode: skip filmic tone-mapping fragment math on entry-level mobile GPUs
      this.renderer.toneMapping = THREE.NoToneMapping;
    }
    this.container.appendChild(this.renderer.domElement);
  }

  _initSceneAndLights() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#1b151a', 0.085);

    this.camera = new THREE.PerspectiveCamera(
      36,
      this.container.clientWidth / Math.max(1, this.container.clientHeight),
      0.1,
      50
    );
    this.camera.position.set(2.15, 1.56, 3.85);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.98, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.enablePan = false;
    this.controls.minDistance = 1.65;
    this.controls.maxDistance = 6.2;
    this.controls.minPolarAngle = 0.18;
    this.controls.maxPolarAngle = Math.PI * 0.56;
    this.controls.autoRotate = false;
    this.controls.autoRotateSpeed = 1.8;
    this.controls.addEventListener('start', () => {
      this.cameraAnimTarget = null;
    });
    this.controls.update();

    this.ambientLight = new THREE.AmbientLight('#a896b0', 0.9);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight('#ffcf96', 2.0);
    this.keyLight.position.set(3.2, 5.2, 3.6);
    this.keyLight.castShadow = !this.isMobile;
    if (!this.isMobile) {
      this.keyLight.shadow.mapSize.set(512, 512);
    }
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 15;
    const d = 2.4;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#56c2ff', 1.25);
    this.rimLight.position.set(-3.4, 2.8, -3.2);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.PointLight('#ff7b3b', 0.9, 8);
    this.fillLight.position.set(-2.0, 0.9, 2.2);
    this.scene.add(this.fillLight);

    this.glintTexture = createEnchantGlintTexture();
  }

  _buildPedestal() {
    this.pedestalGroup = new THREE.Group();
    this.scene.add(this.pedestalGroup);

    const pedestalTex = createPedestalTexture();
    const pedMat = new THREE.MeshStandardMaterial({
      map: pedestalTex,
      roughness: 0.85,
      metalness: 0.15,
    });

    // Chiseled deepslate plinth below the smooth stone baseplate
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(22 * PX, 2.5 * PX, 22 * PX), pedMat);
    plinth.position.set(0, -1.25 * PX, 0);
    plinth.receiveShadow = true;
    this.pedestalGroup.add(plinth);

    const lowerStep = new THREE.Mesh(new THREE.BoxGeometry(28 * PX, 2 * PX, 28 * PX), pedMat);
    lowerStep.position.set(0, -3.5 * PX, 0);
    lowerStep.receiveShadow = true;
    this.pedestalGroup.add(lowerStep);

    // Subtle glowing forge rune ring around the plinth
    const ringGeo = new THREE.RingGeometry(0.92, 0.98, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#ff9642',
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    });
    this.pedestalRing = new THREE.Mesh(ringGeo, ringMat);
    this.pedestalRing.rotation.x = -Math.PI / 2;
    this.pedestalRing.position.y = -0.005;
    this.pedestalGroup.add(this.pedestalRing);

    // Shadow-catching floor plane
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(7, 36),
      new THREE.ShadowMaterial({ opacity: 0.35 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -4.5 * PX;
    floor.receiveShadow = true;
    this.pedestalGroup.add(floor);
  }

  _buildArmorStand() {
    this.standRoot = new THREE.Group();
    this.scene.add(this.standRoot);

    const woodTex = createWoodTextures();
    const stoneTex = createStoneBaseTextures();

    const postMat = new THREE.MeshStandardMaterial({ map: woodTex.post, roughness: 0.86, metalness: 0.04 });
    const barMat = new THREE.MeshStandardMaterial({ map: woodTex.bar, roughness: 0.86, metalness: 0.04 });
    const capMat = new THREE.MeshStandardMaterial({ map: woodTex.cap, roughness: 0.86, metalness: 0.04 });

    const woodPostMats = [postMat, postMat, capMat, capMat, postMat, postMat];
    const woodBarMats = [capMat, capMat, barMat, barMat, barMat, barMat];

    const stoneTopMat = new THREE.MeshStandardMaterial({ map: stoneTex.top, roughness: 0.78, metalness: 0.08 });
    const stoneSideMat = new THREE.MeshStandardMaterial({ map: stoneTex.side, roughness: 0.82, metalness: 0.08 });
    const baseMats = [stoneSideMat, stoneSideMat, stoneTopMat, stoneSideMat, stoneSideMat, stoneSideMat];

    const makeBox = (w, h, d, mats) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w * PX, h * PX, d * PX), mats);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    // 1. Smooth Stone Baseplate (12 x 1 x 12)
    const baseplate = makeBox(12, 1, 12, baseMats);
    baseplate.position.set(0, 0.5 * PX, 0);
    this.standRoot.add(baseplate);
    this.standOnlyMeshes.push(baseplate);

    // 2. Articulated Pivots (Minecraft hierarchy)
    this.bodyPivot = new THREE.Group();
    this.bodyPivot.position.set(0, 12 * PX, 0);
    this.standRoot.add(this.bodyPivot);

    // Waist block (8 x 2 x 2)
    const waist = makeBox(8, 2, 2, woodBarMats);
    waist.position.set(0, 1 * PX, 0);
    this.bodyPivot.add(waist);
    this.standOnlyMeshes.push(waist);

    // Two Torso vertical struts (2 x 7 x 2) with authentic center gap
    const leftStrut = makeBox(2, 7, 2, woodPostMats);
    leftStrut.position.set(-2 * PX, 5.5 * PX, 0);
    this.bodyPivot.add(leftStrut);
    this.standOnlyMeshes.push(leftStrut);

    const rightStrut = makeBox(2, 7, 2, woodPostMats);
    rightStrut.position.set(2 * PX, 5.5 * PX, 0);
    this.bodyPivot.add(rightStrut);
    this.standOnlyMeshes.push(rightStrut);

    // Shoulder crossbar (12 x 2 x 2)
    const shoulders = makeBox(12, 2, 2, woodBarMats);
    shoulders.position.set(0, 10 * PX, 0);
    this.bodyPivot.add(shoulders);
    this.standOnlyMeshes.push(shoulders);

    // Head Pivot (at y = 23 relative to ground => y = 11 relative to bodyPivot)
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0, 11 * PX, 0);
    this.bodyPivot.add(this.headPivot);

    const headStick = makeBox(2, 7, 2, woodPostMats);
    headStick.position.set(0, 3.5 * PX, 0);
    this.headPivot.add(headStick);
    this.standOnlyMeshes.push(headStick);

    // Left & Right Arm Pivots (at shoulders x = ±6, y = 10 relative to bodyPivot)
    this.leftArmPivot = new THREE.Group();
    this.leftArmPivot.position.set(6 * PX, 10 * PX, 0);
    this.bodyPivot.add(this.leftArmPivot);

    const leftArmStick = makeBox(2, 12, 2, woodPostMats);
    leftArmStick.position.set(0, -5 * PX, 0);
    this.leftArmPivot.add(leftArmStick);
    this.standOnlyMeshes.push(leftArmStick);

    this.rightArmPivot = new THREE.Group();
    this.rightArmPivot.position.set(-6 * PX, 10 * PX, 0);
    this.bodyPivot.add(this.rightArmPivot);

    const rightArmStick = makeBox(2, 12, 2, woodPostMats);
    rightArmStick.position.set(0, -5 * PX, 0);
    this.rightArmPivot.add(rightArmStick);
    this.standOnlyMeshes.push(rightArmStick);

    // Left & Right Leg Pivots (at hip y = 12 relative to ground)
    this.leftLegPivot = new THREE.Group();
    this.leftLegPivot.position.set(2 * PX, 12 * PX, 0);
    this.standRoot.add(this.leftLegPivot);

    const leftLegStick = makeBox(2, 11, 2, woodPostMats);
    leftLegStick.position.set(0, -5.5 * PX, 0);
    this.leftLegPivot.add(leftLegStick);
    this.standOnlyMeshes.push(leftLegStick);

    this.rightLegPivot = new THREE.Group();
    this.rightLegPivot.position.set(-2 * PX, 12 * PX, 0);
    this.standRoot.add(this.rightLegPivot);

    const rightLegStick = makeBox(2, 11, 2, woodPostMats);
    rightLegStick.position.set(0, -5.5 * PX, 0);
    this.rightLegPivot.add(rightLegStick);
    this.standOnlyMeshes.push(rightLegStick);

    // Dedicated Player Skin Holders attached to the same articulated pivots
    this.playerHolders = {
      head: new THREE.Group(),
      body: new THREE.Group(),
      leftArm: new THREE.Group(),
      rightArm: new THREE.Group(),
      leftLeg: new THREE.Group(),
      rightLeg: new THREE.Group(),
    };
    this.headPivot.add(this.playerHolders.head);
    this.bodyPivot.add(this.playerHolders.body);
    this.leftArmPivot.add(this.playerHolders.leftArm);
    this.rightArmPivot.add(this.playerHolders.rightArm);
    this.leftLegPivot.add(this.playerHolders.leftLeg);
    this.rightLegPivot.add(this.playerHolders.rightLeg);

    this._rebuildPlayerModel();
    this._applyModelModeVisibility();

    // Dedicated Armor Holder Groups attached to each articulated joint!
    this.armorHolders = {
      helmet: new THREE.Group(),
      chestplateTorso: new THREE.Group(),
      chestplateLeftArm: new THREE.Group(),
      chestplateRightArm: new THREE.Group(),
      leggingsWaist: new THREE.Group(),
      leggingsLeftLeg: new THREE.Group(),
      leggingsRightLeg: new THREE.Group(),
      bootsLeft: new THREE.Group(),
      bootsRight: new THREE.Group(),
    };

    // Cached bounce holder map & slot list (zero per-frame GC allocations in _animate)
    this.bounceSlots = ['helmet', 'chestplate', 'leggings', 'boots'];
    this.bounceHolders = {
      helmet: [this.armorHolders.helmet],
      chestplate: [
        this.armorHolders.chestplateTorso,
        this.armorHolders.chestplateLeftArm,
        this.armorHolders.chestplateRightArm,
      ],
      leggings: [
        this.armorHolders.leggingsWaist,
        this.armorHolders.leggingsLeftLeg,
        this.armorHolders.leggingsRightLeg,
      ],
      boots: [this.armorHolders.bootsLeft, this.armorHolders.bootsRight],
    };

    this.headPivot.add(this.armorHolders.helmet);
    this.bodyPivot.add(this.armorHolders.chestplateTorso);
    this.leftArmPivot.add(this.armorHolders.chestplateLeftArm);
    this.rightArmPivot.add(this.armorHolders.chestplateRightArm);
    this.bodyPivot.add(this.armorHolders.leggingsWaist);
    this.leftLegPivot.add(this.armorHolders.leggingsLeftLeg);
    this.rightLegPivot.add(this.armorHolders.leggingsRightLeg);
    this.leftLegPivot.add(this.armorHolders.bootsLeft);
    this.rightLegPivot.add(this.armorHolders.bootsRight);

    // Back Accessory (Elytra / Capes) + Mainhand Weapon + Offhand Shield Holders
    this.backHolder = new THREE.Group();
    this.backHolder.position.set(0, 11.4 * PX, -2.85 * PX);
    this.bodyPivot.add(this.backHolder);

    this.rightHandHolder = new THREE.Group();
    this.rightHandHolder.position.set(0, -9.2 * PX, 1.55 * PX);
    this.rightArmPivot.add(this.rightHandHolder);

    // Positioned cleanly outside armored sleeves with back handle gripping forearm
    this.leftHandHolder = new THREE.Group();
    this.leftHandHolder.position.set(2.55 * PX, -8.3 * PX, 3.2 * PX);
    this.leftHandHolder.rotation.set(0, 0.32, 0);
    this.leftArmPivot.add(this.leftHandHolder);
  }

  _buildHitboxesAndHighlights() {
    const zones = [
      { slot: 'helmet', size: [10.4, 10.2, 10.4], pos: [0, 27.2, 0] },
      { slot: 'chestplate', size: [17.2, 12.6, 6.4], pos: [0, 18.2, 0] },
      { slot: 'leggings', size: [10.2, 8.2, 5.8], pos: [0, 9.6, 0] },
      { slot: 'boots', size: [10.8, 5.8, 6.2], pos: [0, 3.6, 0] },
    ];

    zones.forEach((z) => {
      const geo = new THREE.BoxGeometry(z.size[0] * PX, z.size[1] * PX, z.size[2] * PX);

      // Invisible raycast hitbox
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitMesh = new THREE.Mesh(geo, hitMat);
      hitMesh.position.set(z.pos[0] * PX, z.pos[1] * PX, z.pos[2] * PX);
      hitMesh.userData.armorSlot = z.slot;
      this.standRoot.add(hitMesh);
      this.hitboxes.push(hitMesh);

      // Visual glowing highlight cage when dragging over this zone
      const group = new THREE.Group();
      group.position.copy(hitMesh.position);
      group.visible = false;

      const fillMat = new THREE.MeshBasicMaterial({
        color: '#3ee3dc',
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      });
      const fillMesh = new THREE.Mesh(geo, fillMat);
      group.add(fillMesh);

      const edges = new THREE.EdgesGeometry(geo);
      const lineMat = new THREE.LineBasicMaterial({
        color: '#8cfcf2',
        transparent: true,
        opacity: 0.95,
      });
      const wire = new THREE.LineSegments(edges, lineMat);
      group.add(wire);

      this.standRoot.add(group);
      this.highlightBoxes[z.slot] = { group, fillMat, lineMat };
    });
  }

  _buildAmbientParticles() {
    const count = this.isMobile ? 16 : 48;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.7 + Math.random() * 2.4;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = Math.random() * 2.8;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
      speeds[i] = 0.12 + Math.random() * 0.25;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#ff9642',
      size: 0.045,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.ambientParticles = new THREE.Points(geo, mat);
    this.ambientParticleSpeeds = speeds;
    this.ambientParticles.visible = !this.isMobile; // Mobile Lite Mode: skip 3D particle buffer updates
    this.scene.add(this.ambientParticles);
  }

  // Spawn celebratory sparkle burst at the target armor slot!
  spawnSlotBurst(slot, colorHex = '#8cfcf2') {
    if (this.isMobile) return; // Mobile Lite Mode: skip 3D burst cubes
    const yMap = { helmet: 27, chestplate: 18, leggings: 9.5, boots: 3.5 };
    const originY = (yMap[slot] || 16) * PX;
    const count = 18;
    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 1,
    });
    const geo = new THREE.BoxGeometry(0.042, 0.042, 0.042);

    const items = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat.clone());
      const angle = Math.random() * Math.PI * 2;
      const spread = 0.16 + Math.random() * 0.2;
      m.position.set(
        Math.cos(angle) * spread,
        originY + (Math.random() - 0.5) * 0.35,
        Math.sin(angle) * spread
      );
      group.add(m);
      items.push({
        mesh: m,
        vx: Math.cos(angle) * (0.55 + Math.random() * 0.8),
        vy: 0.35 + Math.random() * 0.9,
        vz: Math.sin(angle) * (0.55 + Math.random() * 0.8),
      });
    }

    this.scene.add(group);
    this.burstParticles.push({ group, items, age: 0, maxAge: 0.65 });
  }

  _clearHolder(holder) {
    const disposeMat = (m) => {
      if (m.map && m.map !== this.glintTexture) m.map.dispose();
      if (m.alphaMap) m.alphaMap.dispose();
      m.dispose();
    };
    while (holder.children.length > 0) {
      const child = holder.children[0];
      holder.remove(child);
      // Recursively dispose nested weapon/trident/elytra/shield geometries & materials (prevents VRAM leak)
      child.traverse((node) => {
        if (node.geometry) node.geometry.dispose();
        if (Array.isArray(node.material)) {
          node.material.forEach(disposeMat);
        } else if (node.material) {
          disposeMat(node.material);
        }
      });
    }
  }

  _createGlintMaterialsForArmor(armorMaterials) {
    const mats = Array.isArray(armorMaterials) ? armorMaterials : [armorMaterials];
    return mats.map((m) => {
      if (!m || m.opacity === 0 || !m.map || !m.map.image) {
        return new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
      }
      // Build exact pixel-accurate alpha mask from the armor face canvas so glint ONLY shines on armor pixels
      const src = m.map.image;
      const w = src.width || 16;
      const h = src.height || 16;
      const maskCanvas = document.createElement('canvas');
      maskCanvas.width = w;
      maskCanvas.height = h;
      const mCtx = maskCanvas.getContext('2d');
      mCtx.imageSmoothingEnabled = false;
      mCtx.drawImage(src, 0, 0, w, h);
      const imgData = mCtx.getImageData(0, 0, w, h);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = d[i + 3] > 10 ? 255 : 0;
        d[i] = v;
        d[i + 1] = v;
        d[i + 2] = v;
        d[i + 3] = 255;
      }
      mCtx.putImageData(imgData, 0, 0);

      const alphaTex = new THREE.CanvasTexture(maskCanvas);
      alphaTex.magFilter = THREE.NearestFilter;
      alphaTex.minFilter = THREE.NearestFilter;
      alphaTex.generateMipmaps = false;
      alphaTex.needsUpdate = true;

      return new THREE.MeshBasicMaterial({
        map: this.glintTexture,
        alphaMap: alphaTex,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
    });
  }

  _attachArmorMesh(holder, w, h, d, posY, materials, slotName) {
    const geo = new THREE.BoxGeometry(w * PX, h * PX, d * PX);
    const mesh = new THREE.Mesh(geo, materials);
    mesh.position.set(0, posY * PX, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    holder.add(mesh);
    this.armorMeshes[slotName].push(mesh);

    // Pixel-masked enchantment glint shell (strictly matches armor pixels, never bare arms/face)
    const glintGeo = new THREE.BoxGeometry((w + 0.14) * PX, (h + 0.14) * PX, (d + 0.14) * PX);
    const glintMats = this._createGlintMaterialsForArmor(materials);
    const glintMesh = new THREE.Mesh(glintGeo, glintMats);
    glintMesh.position.set(0, posY * PX, 0);
    glintMesh.visible = this.glintEnabled;
    glintMesh.userData.isGlint = true;
    holder.add(glintMesh);
    this.glintOverlays.push(glintMesh);
  }

  _rebuildGlintList() {
    this.glintOverlays = [];
    const collect = (root) => {
      if (!root) return;
      root.traverse((child) => {
        if (child.userData && child.userData.isGlint) {
          this.glintOverlays.push(child);
        }
      });
    };
    Object.values(this.armorHolders).forEach(collect);
    collect(this.backHolder);
  }

  _clearSlotHolders(slot) {
    this.armorMeshes[slot] = [];
    if (slot === 'helmet') {
      this._clearHolder(this.armorHolders.helmet);
    } else if (slot === 'chestplate') {
      this._clearHolder(this.armorHolders.chestplateTorso);
      this._clearHolder(this.armorHolders.chestplateLeftArm);
      this._clearHolder(this.armorHolders.chestplateRightArm);
    } else if (slot === 'leggings') {
      this._clearHolder(this.armorHolders.leggingsWaist);
      this._clearHolder(this.armorHolders.leggingsLeftLeg);
      this._clearHolder(this.armorHolders.leggingsRightLeg);
    } else if (slot === 'boots') {
      this._clearHolder(this.armorHolders.bootsLeft);
      this._clearHolder(this.armorHolders.bootsRight);
    }
  }

  _applyProceduralSlot(slot, pieceConfig) {
    this._clearSlotHolders(slot);
    const opts = { trim: pieceConfig.trim, dye: pieceConfig.dye };
    if (slot === 'helmet') {
      const mats = createArmorBoxMaterials('helmet', pieceConfig.material, opts);
      this._attachArmorMesh(this.armorHolders.helmet, 9.1, 9.1, 9.1, 4.3, mats, 'helmet');
    } else if (slot === 'chestplate') {
      const torsoMats = createArmorBoxMaterials('chestplate_torso', pieceConfig.material, opts);
      const armMats = createArmorBoxMaterials('chestplate_arm', pieceConfig.material, opts);
      this._attachArmorMesh(this.armorHolders.chestplateTorso, 9.0, 12.2, 5.2, 5.8, torsoMats, 'chestplate');
      this._attachArmorMesh(this.armorHolders.chestplateLeftArm, 4.9, 10.6, 4.9, -4.1, armMats, 'chestplate');
      this._attachArmorMesh(this.armorHolders.chestplateRightArm, 4.9, 10.6, 4.9, -4.1, armMats, 'chestplate');
    } else if (slot === 'leggings') {
      const waistMats = createArmorBoxMaterials('leggings_waist', pieceConfig.material, opts);
      const legMats = createArmorBoxMaterials('leggings_leg', pieceConfig.material, opts);
      this._attachArmorMesh(this.armorHolders.leggingsWaist, 8.6, 3.2, 4.8, 0.8, waistMats, 'leggings');
      this._attachArmorMesh(this.armorHolders.leggingsLeftLeg, 4.5, 8.8, 4.5, -4.4, legMats, 'leggings');
      this._attachArmorMesh(this.armorHolders.leggingsRightLeg, 4.5, 8.8, 4.5, -4.4, legMats, 'leggings');
    } else if (slot === 'boots') {
      const bootMats = createArmorBoxMaterials('boots', pieceConfig.material, opts);
      this._attachArmorMesh(this.armorHolders.bootsLeft, 5.05, 5.6, 5.05, -8.2, bootMats, 'boots');
      this._attachArmorMesh(this.armorHolders.bootsRight, 5.05, 5.6, 5.05, -8.2, bootMats, 'boots');
    }
    this._rebuildGlintList();
    this._updateBackHolderDepth();
  }

  // Update a single armor slot using official 2026 vanilla textures (with instant procedural fallback)
  setArmorSlot(slot, pieceConfig, animate = true) {
    const token = ++this.slotRequestToken[slot];

    if (!pieceConfig) {
      this._clearSlotHolders(slot);
      this._rebuildGlintList();
      this._updateBackHolderDepth();
      return;
    }

    if (animate) {
      this.slotBounce[slot] = 1.0;
    }

    loadVanillaArmorSlotMaterials(slot, pieceConfig.material, {
      trim: pieceConfig.trim,
      dye: pieceConfig.dye,
    })
      .then((vanilla) => {
        if (this.slotRequestToken[slot] !== token) return;
        this._clearSlotHolders(slot);

        if (slot === 'helmet') {
          this._attachArmorMesh(this.armorHolders.helmet, 9.1, 9.1, 9.1, 4.3, vanilla.helmet, 'helmet');
        } else if (slot === 'chestplate') {
          this._attachArmorMesh(this.armorHolders.chestplateTorso, 9.0, 12.2, 5.2, 5.9, vanilla.torso, 'chestplate');
          this._attachArmorMesh(
            this.armorHolders.chestplateLeftArm,
            4.9, 12.2, 4.9, -4.0,
            vanilla.leftArm,
            'chestplate',
            { w: 5.08, h: 10.2, d: 5.08, y: -3.2 }
          );
          this._attachArmorMesh(
            this.armorHolders.chestplateRightArm,
            4.9, 12.2, 4.9, -4.0,
            vanilla.rightArm,
            'chestplate',
            { w: 5.08, h: 10.2, d: 5.08, y: -3.2 }
          );
        } else if (slot === 'leggings') {
          this._attachArmorMesh(
            this.armorHolders.leggingsWaist,
            8.6, 12.1, 4.7, 5.9,
            vanilla.waist,
            'leggings',
            { w: 8.78, h: 3.4, d: 4.88, y: 1.4 }
          );
          this._attachArmorMesh(
            this.armorHolders.leggingsLeftLeg,
            4.55, 12.0, 4.55, -6.0,
            vanilla.leftLeg,
            'leggings',
            { w: 4.72, h: 8.6, d: 4.72, y: -4.4 }
          );
          this._attachArmorMesh(
            this.armorHolders.leggingsRightLeg,
            4.55, 12.0, 4.55, -6.0,
            vanilla.rightLeg,
            'leggings',
            { w: 4.72, h: 8.6, d: 4.72, y: -4.4 }
          );
        } else if (slot === 'boots') {
          this._attachArmorMesh(
            this.armorHolders.bootsLeft,
            5.05, 12.2, 5.05, -5.9,
            vanilla.leftBoot,
            'boots',
            { w: 5.22, h: 5.6, d: 5.22, y: -8.6 }
          );
          this._attachArmorMesh(
            this.armorHolders.bootsRight,
            5.05, 12.2, 5.05, -5.9,
            vanilla.rightBoot,
            'boots',
            { w: 5.22, h: 5.6, d: 5.22, y: -8.6 }
          );
        }
        this._rebuildGlintList();
        this._updateBackHolderDepth();
      })
      .catch(() => {
        if (this.slotRequestToken[slot] !== token) return;
        this._applyProceduralSlot(slot, pieceConfig);
      });
  }

  setGlint(enabled) {
    this.glintEnabled = enabled;
    this.glintOverlays.forEach((mesh) => {
      mesh.visible = enabled;
    });
  }

  _rebuildPlayerModel() {
    Object.values(this.playerHolders).forEach((h) => this._clearHolder(h));
    this.playerOverlayMeshes = [];

    const { base, overlay } = buildPlayerSkinMaterials(this.currentSkinSource, this.skinSlim);
    const armW = this.skinSlim ? 3 : 4;
    const leftArmX = this.skinSlim ? -0.5 * PX : 0;
    const rightArmX = this.skinSlim ? 0.5 * PX : 0;

    const addPart = (holder, w, h, d, x, y, baseMats, overlayMats, inflate = 0.48) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w * PX, h * PX, d * PX), baseMats);
      m.position.set(x, y * PX, 0);
      m.castShadow = true;
      m.receiveShadow = true;
      holder.add(m);

      if (overlayMats) {
        const om = new THREE.Mesh(
          new THREE.BoxGeometry((w + inflate) * PX, (h + inflate) * PX, (d + inflate) * PX),
          overlayMats
        );
        om.position.set(x, y * PX, 0);
        om.visible = this.skinOverlayVisible;
        holder.add(om);
        this.playerOverlayMeshes.push(om);
      }
    };

    // Align player body cleanly inside the armor boxes (zero Z-fighting)
    addPart(this.playerHolders.head, 8, 8, 8, 0, 4.3, base.head, overlay.head, 0.55);
    addPart(this.playerHolders.body, 8, 12, 4, 0, 6.0, base.body, overlay.body, 0.45);
    addPart(this.playerHolders.leftArm, armW, 12, 4, leftArmX, -4.0, base.leftArm, overlay.leftArm, 0.42);
    addPart(this.playerHolders.rightArm, armW, 12, 4, rightArmX, -4.0, base.rightArm, overlay.rightArm, 0.42);
    addPart(this.playerHolders.leftLeg, 4, 12, 4, 0, -6.0, base.leftLeg, overlay.leftLeg, 0.42);
    addPart(this.playerHolders.rightLeg, 4, 12, 4, 0, -6.0, base.rightLeg, overlay.rightLeg, 0.42);
  }

  _updateBackHolderDepth() {
    if (!this.backHolder) return;
    const hasChest = this.armorHolders.chestplateTorso.children.length > 0;
    if (hasChest) {
      this.backHolder.position.z = -2.85 * PX;
    } else if (this.modelMode === 'player') {
      this.backHolder.position.z = -2.25 * PX;
    } else {
      this.backHolder.position.z = -1.35 * PX;
    }
  }

  _applyModelModeVisibility() {
    const isPlayer = this.modelMode === 'player';
    this.standOnlyMeshes.forEach((m) => {
      m.visible = !isPlayer;
    });
    Object.values(this.playerHolders).forEach((h) => {
      h.visible = isPlayer;
    });
    this._updateBackHolderDepth();
  }

  setModelMode(mode) {
    this.modelMode = mode === 'player' ? 'player' : 'stand';
    this._applyModelModeVisibility();
  }

  setPlayerSkin(skinSource, options = {}) {
    if (skinSource) this.currentSkinSource = skinSource;
    if (typeof options.slim === 'boolean') this.skinSlim = options.slim;
    if (typeof options.showOverlay === 'boolean') this.skinOverlayVisible = options.showOverlay;
    this._rebuildPlayerModel();
    this._applyModelModeVisibility();
  }

  setSkinOverlayVisible(visible) {
    this.skinOverlayVisible = visible;
    this.playerOverlayMeshes.forEach((m) => {
      m.visible = visible;
    });
  }

  _disposeGroupChildren(group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        const disposeM = (m) => {
          if (m.map && m.map !== this.glintTexture) m.map.dispose();
          if (m.alphaMap) m.alphaMap.dispose();
          m.dispose();
        };
        if (Array.isArray(obj.material)) obj.material.forEach(disposeM);
        else if (obj.material) disposeM(obj.material);
      });
    }
  }

  setBackAccessory(capeId, elytraEnabled = false, playerCape = null) {
    const token = ++this.backRequestToken;
    this._disposeGroupChildren(this.backHolder);
    this._rebuildGlintList();
    if (!elytraEnabled && (!capeId || capeId === 'none')) return;
    buildBackAccessoryGroup(capeId, elytraEnabled, playerCape)
      .then((acc) => {
        if (this.backRequestToken !== token) return;
        this._disposeGroupChildren(this.backHolder);

        // Attach pixel-masked enchantment glint strictly to Elytra wings (never plain Capes!)
        if (elytraEnabled) {
          const wings = [];
          acc.traverse((obj) => {
            if (obj.isMesh && obj.geometry && obj.material) wings.push(obj);
          });
          wings.forEach((wing) => {
            const p = wing.geometry.parameters;
            if (!p) return;
            const gGeo = new THREE.BoxGeometry(p.width + 0.14 * PX, p.height + 0.14 * PX, p.depth + 0.14 * PX);
            const gMats = this._createGlintMaterialsForArmor(wing.material);
            const gMesh = new THREE.Mesh(gGeo, gMats);
            gMesh.position.copy(wing.position);
            gMesh.rotation.copy(wing.rotation);
            gMesh.scale.copy(wing.scale);
            gMesh.visible = this.glintEnabled;
            gMesh.userData.isGlint = true;
            wing.parent.add(gMesh);
          });
        }

        this.backHolder.add(acc);
        this._rebuildGlintList();
        this._updateBackHolderDepth();
      })
      .catch(() => {});
  }

  setMainhandWeapon(weaponId) {
    const token = ++this.weaponRequestToken;
    this._disposeGroupChildren(this.rightHandHolder);
    if (!weaponId || weaponId === 'none') return;
    buildExtrudedWeaponGroup(weaponId)
      .then((group) => {
        if (this.weaponRequestToken !== token) return;
        this._disposeGroupChildren(this.rightHandHolder);
        this.rightHandHolder.add(group);
      })
      .catch(() => {});
  }

  setOffhandShield(shieldId) {
    const token = ++this.shieldRequestToken;
    this._disposeGroupChildren(this.leftHandHolder);
    if (!shieldId || shieldId === 'none') return;
    buildShieldGroup(shieldId)
      .then((shield) => {
        if (this.shieldRequestToken !== token) return;
        this._disposeGroupChildren(this.leftHandHolder);
        this.leftHandHolder.add(shield);
      })
      .catch(() => {});
  }

  setAutoRotate(enabled) {
    this.autoRotate = enabled;
    this.controls.autoRotate = enabled;
  }

  setPose(poseId) {
    this.targetPose = POSES[poseId] || POSES.classic;
  }

  setEnvironment(envId) {
    const env = ENVIRONMENTS[envId] || ENVIRONMENTS.village;
    this.scene.fog.color.set(env.fogColor);
    this.ambientLight.color.set(env.ambientColor);
    this.ambientLight.intensity = env.ambientIntensity;
    this.keyLight.color.set(env.keyColor);
    this.keyLight.intensity = env.keyIntensity;
    this.rimLight.color.set(env.rimColor);
    this.rimLight.intensity = env.rimIntensity;
    this.fillLight.color.set(env.fillColor);
    this.fillLight.intensity = env.fillIntensity;
    this.ambientParticles.material.color.set(env.particleColor);
    this.pedestalRing.material.color.set(env.particleColor);
  }

  resetCamera() {
    this.cameraAnimTarget = new THREE.Vector3(2.15, 1.56, 3.85);
    this.controls.target.set(0, 0.98, 0);
  }

  setCameraPreset(view = 'front') {
    const map = {
      front: new THREE.Vector3(0, 1.38, 4.15),
      side: new THREE.Vector3(4.15, 1.38, 0),
      back: new THREE.Vector3(0, 1.38, -4.15),
    };
    this.cameraAnimTarget = map[view] || map.front;
    this.controls.target.set(0, 0.98, 0);
  }

  // Raycast pointer screen coordinates against the 4 armor zones
  raycastArmorSlot(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return { insideViewport: false, slot: null };
    }

    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);

    const hits = this.raycaster.intersectObjects(this.hitboxes, false);
    if (hits.length > 0) {
      return { insideViewport: true, slot: hits[0].object.userData.armorSlot };
    }
    return { insideViewport: true, slot: null };
  }

  setHighlightSlot(slot, colorHex = '#3ee3dc') {
    this.activeHighlightSlot = slot;
    Object.entries(this.highlightBoxes).forEach(([key, box]) => {
      const show = key === slot;
      box.group.visible = show;
      if (show) {
        box.fillMat.color.set(colorHex);
        box.lineMat.color.set(colorHex);
      }
    });
  }

  captureScreenshot({ transparent = false, envId = 'forge', forCard = false } = {}) {
    const prevSize = new THREE.Vector2();
    this.renderer.getSize(prevSize);
    const prevPixelRatio = this.renderer.getPixelRatio();
    const prevAspect = this.camera.aspect;
    const prevCamPos = this.camera.position.clone();
    const prevAmbient = this.ambientLight.intensity;
    const prevKey = this.keyLight.intensity;

    // For Showcase Card / Transparent export: render a dedicated wide 1000x1000 square frame
    // with slightly wider framing so long weapons (sword tips, trident, shield, elytra) NEVER clip!
    if (forCard || transparent) {
      this.renderer.setPixelRatio(1);
      const capSize = forCard ? (this.isMobile ? 1100 : 1400) : (this.isMobile ? 900 : 1100);
      this.renderer.setSize(capSize, capSize, false);
      this.camera.aspect = 1;
      this.camera.updateProjectionMatrix();

      // Lock consistent ideal portrait distance along the user's current viewing angle
      // so zooming in/out on screen never makes the Showcase Card character too small or clipped!
      const offset = this.camera.position.clone().sub(this.controls.target);
      if (forCard) {
        offset.setLength(4.55);
        this.camera.position.copy(this.controls.target).add(offset);
      } else if (offset.length() < 4.2) {
        offset.setLength(4.2);
        this.camera.position.copy(this.controls.target).add(offset);
      }
      this.camera.lookAt(this.controls.target);

      // Gentle clarity boost for dark atmospheres so the character pops vividly on cards
      if (forCard) {
        this.ambientLight.intensity = prevAmbient * 1.28;
        this.keyLight.intensity = prevKey * 1.18;
      }
    }

    const restore = () => {
      if (forCard || transparent) {
        this.renderer.setPixelRatio(prevPixelRatio);
        this.renderer.setSize(prevSize.x, prevSize.y, false);
        this.camera.aspect = prevAspect;
        this.camera.position.copy(prevCamPos);
        this.camera.updateProjectionMatrix();
        this.ambientLight.intensity = prevAmbient;
        this.keyLight.intensity = prevKey;
        this.controls.update();
      }
    };

    if (transparent) {
      const prevPed = this.pedestalGroup.visible;
      const prevPart = this.ambientParticles.visible;
      this.pedestalGroup.visible = false;
      this.ambientParticles.visible = false;
      this.renderer.render(this.scene, this.camera);
      const dataUrl = this.renderer.domElement.toDataURL('image/png');
      this.pedestalGroup.visible = prevPed;
      this.ambientParticles.visible = prevPart;
      restore();
      this.renderer.render(this.scene, this.camera);
      return dataUrl;
    }

    this.renderer.render(this.scene, this.camera);
    const glCanvas = this.renderer.domElement;
    const out = document.createElement('canvas');
    out.width = glCanvas.width;
    out.height = glCanvas.height;
    const ctx = out.getContext('2d');
    const env = ENVIRONMENTS[envId] || ENVIRONMENTS.village;
    const grad = ctx.createRadialGradient(
      out.width * 0.5,
      out.height * 0.42,
      out.width * 0.05,
      out.width * 0.5,
      out.height * 0.45,
      out.width * 0.72
    );
    grad.addColorStop(0, env.bgBottom);
    grad.addColorStop(1, env.bgTop);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(glCanvas, 0, 0);
    restore();
    this.renderer.render(this.scene, this.camera);
    return out.toDataURL('image/png');
  }

  _bindResize() {
    const onResize = () => {
      const w = this.container.clientWidth;
      const h = Math.max(1, this.container.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    if (window.ResizeObserver) {
      this.resizeObserver = new ResizeObserver(onResize);
      this.resizeObserver.observe(this.container);
    }
  }

  _animate(now = 0) {
    requestAnimationFrame((t) => this._animate(t));
    if (document.hidden) return;
    // Mobile Lite Mode: cap 3D loop to smooth 30 FPS to cut GPU & battery load in half
    if (this.isMobile) {
      if (this._lastMobileFrame && now - this._lastMobileFrame < 32) return;
      this._lastMobileFrame = now;
    }
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    if (this.cameraAnimTarget) {
      this.camera.position.lerp(this.cameraAnimTarget, Math.min(1, dt * 8.5));
      if (this.camera.position.distanceTo(this.cameraAnimTarget) < 0.015) {
        this.camera.position.copy(this.cameraAnimTarget);
        this.cameraAnimTarget = null;
      }
    }

    this.controls.update();

    // Smooth pose interpolation + subtle living breathing & cape/elytra breeze sway
    const breathY = Math.sin(elapsed * 1.9) * 0.08 * PX;
    const armBreath = Math.sin(elapsed * 1.9) * 0.018;
    this.bodyPivot.position.y = 12 * PX + breathY;
    if (this.backHolder) {
      this.backHolder.rotation.x = Math.sin(elapsed * 2.15) * 0.032 + 0.015;
    }

    const lerpJoint = (pivot, target, extraZ = 0) => {
      pivot.rotation.x = THREE.MathUtils.lerp(pivot.rotation.x, target[0], dt * 8);
      pivot.rotation.y = THREE.MathUtils.lerp(pivot.rotation.y, target[1], dt * 8);
      pivot.rotation.z = THREE.MathUtils.lerp(pivot.rotation.z, target[2] + extraZ, dt * 8);
    };
    lerpJoint(this.headPivot, this.targetPose.head);
    lerpJoint(this.bodyPivot, this.targetPose.body);
    lerpJoint(this.leftArmPivot, this.targetPose.leftArm, armBreath);
    lerpJoint(this.rightArmPivot, this.targetPose.rightArm, -armBreath);
    lerpJoint(this.leftLegPivot, this.targetPose.leftLeg);
    lerpJoint(this.rightLegPivot, this.targetPose.rightLeg);

    // Equip/trim elastic pop animation (zero per-frame allocations)
    for (let i = 0; i < this.bounceSlots.length; i++) {
      const slot = this.bounceSlots[i];
      const holders = this.bounceHolders[slot];
      if (this.slotBounce[slot] > 0.001) {
        this.slotBounce[slot] = Math.max(0, this.slotBounce[slot] - dt * 3.6);
        const t = this.slotBounce[slot];
        const s = 1 + Math.sin(t * Math.PI) * 0.12;
        for (let j = 0; j < holders.length; j++) holders[j].scale.set(s, s, s);
      } else {
        for (let j = 0; j < holders.length; j++) {
          if (holders[j].scale.x !== 1) holders[j].scale.set(1, 1, 1);
        }
      }
    }

    // Enchantment glint UV scroll
    if (this.glintEnabled) {
      this.glintTexture.offset.x = (elapsed * 0.24) % 1;
      this.glintTexture.offset.y = (elapsed * 0.18) % 1;
    }

    // Pulse highlight wireframe if dragging
    if (this.activeHighlightSlot && this.highlightBoxes[this.activeHighlightSlot]) {
      const box = this.highlightBoxes[this.activeHighlightSlot];
      box.fillMat.opacity = 0.12 + Math.sin(elapsed * 7) * 0.05;
    }

    // Floating forge embers / dust (desktop only — skipped in Mobile Lite Mode)
    if (!this.isMobile && this.ambientParticles.visible) {
      const posAttr = this.ambientParticles.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) + this.ambientParticleSpeeds[i] * dt;
        if (y > 2.9) y = 0.05;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
      this.ambientParticles.rotation.y = elapsed * 0.04;
    }

    // Pedestal subtle pulse
    this.pedestalRing.material.opacity = 0.22 + Math.sin(elapsed * 2.2) * 0.08;

    // Update burst particles
    for (let i = this.burstParticles.length - 1; i >= 0; i--) {
      const burst = this.burstParticles[i];
      burst.age += dt;
      const ratio = burst.age / burst.maxAge;
      if (ratio >= 1) {
        this.scene.remove(burst.group);
        burst.items.forEach((it) => {
          it.mesh.geometry.dispose();
          it.mesh.material.dispose();
        });
        this.burstParticles.splice(i, 1);
      } else {
        burst.items.forEach((it) => {
          it.mesh.position.x += it.vx * dt;
          it.mesh.position.y += it.vy * dt;
          it.mesh.position.z += it.vz * dt;
          it.vy -= 1.6 * dt;
          it.mesh.rotation.x += dt * 5;
          it.mesh.rotation.y += dt * 4;
          it.mesh.material.opacity = 1 - ratio;
          const sc = 1 - ratio * 0.5;
          it.mesh.scale.set(sc, sc, sc);
        });
      }
    }

    this.renderer.render(this.scene, this.camera);
  }
}
