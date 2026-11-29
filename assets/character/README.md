# Hero character: Bokator fighter

The hero for the planned Khmer typing game (a Guitar Hero + Fruit Ninja hybrid). Generated, rigged and animated with the Tripo 3D API on 2026-11-29. **The game does not use it yet.**

**Plan:** render these animations to 2D sprite sheets for the web game, so phones never load a 3D runtime or these 8 MB GLBs. `assets/` sits outside the Firebase `public/` directory, so none of these files are deployed.

## Prompt

> Stylized game character, young Cambodian Bokator fighter, standing in T-pose, full body, symmetrical. Red-and-white checkered krama scarf tied as a waist belt and wrapped on the head, thin blue and red silk cords tied on both upper arms and forehead, loose dark indigo knee-length pants, bare chest and bare feet, slim athletic build, friendly face. Two short curved blades in a sheath on the back, small Khmer two-string lute on the back. Clean stylized look, bold simple shapes, hand-painted textures, low-poly game-ready.

Negative prompt: `Japanese ninja outfit, katana, samurai armour, Muay Thai shorts, realistic photo, gore`

## Tasks (Tripo API v3, `https://openapi.tripo3d.ai/v3`)

| Step | Endpoint | Settings | Task ID | Credits |
|---|---|---|---|---|
| Model | `POST /generation/text-to-model` | `model: v3.5-20261108`, `texture_quality: detailed`, `face_limit: 20000`, PBR | `504d523b-35b9-421d-b6c3-97e5502a4548` | 50 |
| Pre-rig check | `POST /animations/rig-check` | returned `riggable: true`, `rig_type: biped` | `67370042-f875-4cfa-a934-918cf8a40cb2` | 0 |
| Rig | `POST /animations/rig` | `model: v1.0-20240301`, biped, `spec: tripo`, GLB | `76028fd5-3881-402c-afe0-a4e02f67f94a` | 25 |
| Retarget ×8 | `POST /animations/retarget` | `animate_in_place: true`, baked, GLB | see below | 10 each |

Total: 155 credits. The `/v2/openapi/task` endpoint does not exist on this host; the v3 paths above are the ones that work. The `t_pose` field was silently dropped (the model came out in T-pose from the prompt alone).

Rig v1.0 was chosen over v2.5 because v2.5 has only 11 biped presets and no victory animation.

## Files

All GLBs share one mesh: **19,046 triangles, 12,028 vertices, 1 material**, with three **4096×4096** textures (1 PNG + 2 JPEG: base colour, normal, metal/roughness). The rig has 41 joints.

| File | Preset | Clip length | Size | Retarget task ID |
|---|---|---|---|---|
| `bokator_base.glb` | (unrigged) | – | 7.5 MB | `504d523b-35b9-421d-b6c3-97e5502a4548` |
| `bokator_rigged.glb` | (rig, no clip) | – | 7.6 MB | `76028fd5-3881-402c-afe0-a4e02f67f94a` |
| `bokator_anim_idle.glb` | `preset:idle` | 15.37 s | 7.8 MB | `75ed5927-331d-432c-a23f-3861aeaf6586` |
| `bokator_anim_run.glb` | `preset:run` (dash) | 1.27 s | 7.6 MB | `7bededba-251c-436a-9d07-6a6c3edccfe8` |
| `bokator_anim_slash.glb` | `preset:slash` (attack) | 6.60 s | 7.7 MB | `9094c900-7d12-4bc2-a798-703c6ea5afbd` |
| `bokator_anim_front_kick_01.glb` | `preset:front_kick_01` (attack) | 2.53 s | 7.6 MB | `d57b7b0a-5a49-4328-8113-7e9c78abf8f4` |
| `bokator_anim_jump.glb` | `preset:jump` | 2.23 s | 7.6 MB | `e8d4128e-4aa7-4673-bbd8-31b7867d682d` |
| `bokator_anim_hit_to_body_01.glb` | `preset:hit_to_body_01` (stumble) | 1.30 s | 7.6 MB | `1a3e7eb6-c6aa-4a2e-a769-dc9e4957a56b` |
| `bokator_anim_hurt.glb` | `preset:hurt` (knock-down) | 13.87 s | 7.8 MB | `62accf6e-c011-45d3-8cb2-04fb18486802` |
| `bokator_anim_victory_celebration.glb` | `preset:victory_celebration` | 5.70 s | 7.7 MB | `ce88669c-2090-445f-bcc4-2053cadf8e3d` |

Every animated GLB carries the full mesh and textures again, so the eight clips repeat ~60 MB of the same data. For sprite rendering that does not matter; if a 3D build is ever wanted, merge the clips onto one rig.

## Previews

`previews/` holds `base_front/side/back/three_quarter.png`, `rigged_front.png`, `tripo_concept.jpg` (Tripo's intermediate text-to-image), and `anim_<preset>_1..5.png` (frames at 10/30/50/70/90% of each clip, three-quarter view). They were rendered with headless Chromium + three.js 0.170 (SwiftShader) using `tools/character/render.js` and `render.html`; `tools/character/glbinfo.py` produced the mesh/texture/clip stats. The scripts expect a server root containing `tools/` (with `three` installed under `tools/node_modules`) and the GLBs in `tripo/dl/`; adjust the paths to rerun.

The model faces **+X**, not +Z, so a viewer's default camera shows its side.

## Review: what works and what doesn't

**Reads as Khmer Bokator, not ninja or Muay Thai: mostly yes.** The red-and-white checkered krama wrapped on the head and tied as a waist sash with a hanging tail, the blue/red cords on both upper arms, bare chest and feet, and loose indigo pants all come through clearly. Nothing looks like a ninja suit or Muay Thai shorts. It also added a krama sash across the chest, which was not asked for but fits.

Problems:
- **No lute.** The "two-string lute" came out as a dark sword-like hilt with a cross-guard sticking up over the left shoulder. It reads as a second weapon, not a *tro*.
- **One curved blade, not two.** The right-shoulder item is a single machete-like curved blade; with the "lute" this looks like crossed swords on the back, which leans more generic-warrior than intended.
- **No forehead cord.** The head has a small red tuft/knot on the krama instead.
- **Pants are royal blue**, not dark indigo.
- **Back props deform badly.** The blade and the "lute" are skinned to the spine/shoulders, so in big poses they bend like rubber: in `anim_front_kick_01_3.png` the curved blade folds into a ribbon behind the back. The blue front flap of the waistband also juts out stiffly in that pose. Removing the back props (in Blender, or regenerating without them and drawing them as separate sprites) would make every animation cleaner.
- **`hurt` is a knock-down**, not a stumble: he sits on the ground for most of a 13.9 s clip. Use `hit_to_body_01` (1.3 s) for in-game hits; keep `hurt` only for a game-over moment.
- **`slash` is weak**: an empty-handed swipe with the weapons still on the back; `front_kick_01` is the stronger attack.
- **`jump` barely leaves the ground** because the clips were exported in place (`animate_in_place: true`); the sprite renderer would have to add vertical offset.
- `idle` is long (15.4 s) for a sprite loop; pick a 1–2 s slice.
- Hands look clean at preview resolution (no fused or broken fingers seen), and the krama tail stays attached (no flying scarf geometry). The scarf does not have its own bones, so it moves rigidly with the hips.
- 19k triangles and 4K textures are not "low-poly"; that's fine for offline sprite rendering but too heavy for a mobile 3D runtime.
