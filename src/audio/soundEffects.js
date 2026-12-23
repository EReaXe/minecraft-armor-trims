const S1214 = 'https://assets.mcasset.cloud/1.21.4/assets/minecraft/sounds';
const S1219 = 'https://assets.mcasset.cloud/1.21.9/assets/minecraft/sounds';

const ARMOR_SOUNDS = {
  iron: { url: `${S1214}/item/armor/equip_iron1.ogg`, vol: 0.72, rate: 1.0 },
  gold: { url: `${S1214}/item/armor/equip_gold1.ogg`, vol: 0.72, rate: 1.0 },
  diamond: { url: `${S1214}/item/armor/equip_diamond1.ogg`, vol: 0.72, rate: 1.0 },
  netherite: { url: `${S1214}/item/armor/equip_netherite1.ogg`, vol: 0.78, rate: 1.0 },
  copper: { url: `${S1219}/item/armor/equip_copper1.ogg`, vol: 0.75, rate: 1.0 },
  leather: { url: `${S1214}/item/armor/equip_leather1.ogg`, vol: 0.78, rate: 1.0 },
  chainmail: { url: `${S1214}/item/armor/equip_chain1.ogg`, vol: 0.72, rate: 1.0 },
  turtle: { url: `${S1214}/item/armor/equip_generic1.ogg`, vol: 0.75, rate: 0.94 },
};

// Minerals share the same sound family with matching armor materials!
const MINERAL_SOUNDS = {
  iron: { url: `${S1214}/item/armor/equip_iron1.ogg`, vol: 0.58, rate: 1.12 },
  gold: { url: `${S1214}/item/armor/equip_gold1.ogg`, vol: 0.58, rate: 1.12 },
  diamond: { url: `${S1214}/item/armor/equip_diamond1.ogg`, vol: 0.58, rate: 1.12 },
  netherite: { url: `${S1214}/item/armor/equip_netherite1.ogg`, vol: 0.65, rate: 1.08 },
  copper: { url: `${S1219}/item/armor/equip_copper1.ogg`, vol: 0.62, rate: 1.1 },
  amethyst: { url: `${S1214}/block/amethyst/shimmer.ogg`, vol: 0.72, rate: 1.0 },
  emerald: { url: `${S1214}/random/orb.ogg`, vol: 0.48, rate: 1.16 },
  quartz: { url: `${S1214}/block/amethyst/place1.ogg`, vol: 0.6, rate: 1.24 },
  lapis: { url: `${S1214}/block/deepslate/place1.ogg`, vol: 0.62, rate: 1.18 },
  redstone: { url: `${S1214}/block/nether_ore/break1.ogg`, vol: 0.52, rate: 1.24 },
  resin: { url: `${S1214}/block/honeyblock/slide1.ogg`, vol: 0.55, rate: 1.32 },
};

// 18 unique real Minecraft sounds — each matched to the trim's in-game origin structure/mob!
const TRIM_SOUNDS = {
  silence: { url: `${S1214}/mob/warden/heartbeat_1.ogg`, vol: 0.78, rate: 1.0 },
  ward: { url: `${S1214}/block/sculk_sensor/sculk_clicking1.ogg`, vol: 0.7, rate: 1.0 },
  eye: { url: `${S1214}/block/end_portal/eyeplace1.ogg`, vol: 0.68, rate: 1.0 },
  spire: { url: `${S1214}/mob/endermen/portal.ogg`, vol: 0.56, rate: 1.1 },
  rib: { url: `${S1214}/mob/wither_skeleton/step1.ogg`, vol: 0.75, rate: 1.0 },
  snout: { url: `${S1214}/mob/piglin/idle1.ogg`, vol: 0.6, rate: 1.0 },
  tide: { url: `${S1214}/block/conduit/short1.ogg`, vol: 0.66, rate: 1.05 },
  coast: { url: `${S1214}/liquid/splash.ogg`, vol: 0.48, rate: 1.15 },
  dune: { url: `${S1214}/item/brush/brushing_sand1.ogg`, vol: 0.72, rate: 1.0 },
  sentry: { url: `${S1214}/item/crossbow/loading_end.ogg`, vol: 0.66, rate: 1.0 },
  vex: { url: `${S1214}/mob/vex/idle1.ogg`, vol: 0.55, rate: 1.0 },
  wild: { url: `${S1214}/block/bamboo/place1.ogg`, vol: 0.72, rate: 1.05 },
  flow: { url: `${S1214}/mob/breeze/idle_air1.ogg`, vol: 0.68, rate: 1.05 },
  bolt: { url: `${S1214}/block/vault/open_shutter.ogg`, vol: 0.65, rate: 1.05 },
  wayfinder: { url: `${S1214}/item/brush/brushing_gravel1.ogg`, vol: 0.72, rate: 1.0 },
  raiser: { url: `${S1214}/block/decorated_pot/insert1.ogg`, vol: 0.72, rate: 1.0 },
  shaper: { url: `${S1214}/ui/stonecutter/cut1.ogg`, vol: 0.52, rate: 1.05 },
  host: { url: `${S1214}/block/bell/bell_use01.ogg`, vol: 0.54, rate: 1.08 },
};

const ACTION_SOUNDS = {
  trimSelectFallback: { url: `${S1214}/block/lodestone/place1.ogg`, vol: 0.62, rate: 1.08 },
  trimApply: { url: `${S1214}/block/smithing_table/smithing_table1.ogg`, vol: 0.78, rate: 1.0 },
  unequip: { url: `${S1214}/entity/armorstand/hit1.ogg`, vol: 0.65, rate: 1.0 },
  click: { url: `${S1214}/random/click.ogg`, vol: 0.42, rate: 1.0 },
  enchant: { url: `${S1214}/block/amethyst/shimmer.ogg`, vol: 0.58, rate: 1.18 },
  dye: { url: `${S1214}/item/armor/equip_leather1.ogg`, vol: 0.6, rate: 1.15 },
};

// 7 unique, unmistakable real Minecraft sounds — one for each biome theme!
const BIOME_SOUNDS = {
  village: { url: `${S1214}/block/bell/bell_use01.ogg`, vol: 0.56, rate: 1.0 },
  snow: { url: `${S1214}/step/snow1.ogg`, vol: 0.72, rate: 0.96 },
  ocean: { url: `${S1214}/block/conduit/activate.ogg`, vol: 0.52, rate: 1.05 },
  lush: { url: `${S1214}/block/amethyst/shimmer.ogg`, vol: 0.72, rate: 0.84 },
  deepdark: { url: `${S1214}/block/sculk_sensor/sculk_clicking1.ogg`, vol: 0.76, rate: 0.88 },
  nether: { url: `${S1214}/block/respawn_anchor/charge1.ogg`, vol: 0.56, rate: 1.0 },
  end: { url: `${S1214}/mob/endermen/portal.ogg`, vol: 0.54, rate: 0.92 },
};

class SoundEngine {
  constructor() {
    this.enabled = true;
    this.cache = new Map();
    this.activeBiomeAudio = null;
  }

  _playSpec(spec, jitter = 0.05) {
    if (!this.enabled || !spec || !spec.url) return;
    try {
      let base = this.cache.get(spec.url);
      if (!base) {
        base = new Audio(spec.url);
        base.preload = 'auto';
        this.cache.set(spec.url, base);
      }
      const inst = base.cloneNode(true);
      inst.volume = Math.max(0, Math.min(1, spec.vol ?? 0.65));
      const rate = (spec.rate ?? 1.0) + (Math.random() * 2 - 1) * jitter;
      inst.preservesPitch = false;
      inst.playbackRate = Math.max(0.5, Math.min(2.0, rate));
      inst.play().catch(() => {});
    } catch {
      // Ignore autoplay restrictions before first user gesture
    }
  }

  playEquip(material = 'iron') {
    const spec = ARMOR_SOUNDS[material] || ARMOR_SOUNDS.iron;
    this._playSpec(spec, 0.05);
  }

  playMineralSelect(mineralId = 'amethyst') {
    const spec = MINERAL_SOUNDS[mineralId] || MINERAL_SOUNDS.amethyst;
    this._playSpec(spec, 0.04);
  }

  playTrimSelect(patternId = null) {
    const spec = (patternId && TRIM_SOUNDS[patternId]) || ACTION_SOUNDS.trimSelectFallback;
    this._playSpec(spec, 0.04);
  }

  playTrimApply() {
    this._playSpec(ACTION_SOUNDS.trimApply, 0.03);
  }

  playUnequip() {
    this._playSpec(ACTION_SOUNDS.unequip, 0.06);
  }

  playEnchant() {
    this._playSpec(ACTION_SOUNDS.enchant, 0.04);
  }

  playDye() {
    this._playSpec(ACTION_SOUNDS.dye, 0.05);
  }

  playClick() {
    this._playSpec(ACTION_SOUNDS.click, 0.02);
  }

  playBiome(envId = 'village') {
    const spec = BIOME_SOUNDS[envId] || BIOME_SOUNDS.village;
    if (!this.enabled || !spec || !spec.url) return;
    try {
      // Stop any currently playing biome sound so rapid theme switching always plays the new sound cleanly!
      if (this.activeBiomeAudio) {
        this.activeBiomeAudio.pause();
        this.activeBiomeAudio.currentTime = 0;
      }
      let audio = this.cache.get(spec.url);
      if (!audio) {
        audio = new Audio(spec.url);
        audio.preload = 'auto';
        this.cache.set(spec.url, audio);
      }
      audio.pause();
      audio.currentTime = 0;
      audio.volume = Math.max(0, Math.min(1, spec.vol ?? 0.65));
      audio.preservesPitch = false;
      audio.playbackRate = spec.rate ?? 1.0;
      this.activeBiomeAudio = audio;
      audio.play().catch(() => {});
    } catch {
      // Ignore autoplay restrictions
    }
  }
}

export const soundEngine = new SoundEngine();
