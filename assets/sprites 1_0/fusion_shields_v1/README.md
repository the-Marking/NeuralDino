# Fusion Shields — 16 pixel-art shields (32×32)

Game-ready set of 16 shields in a classic 2D MMO style: a buckler, a kite shield, a heater, a tower shield, a viking round shield, a scutum, a spiked targe, a hexagon shield, a skull shield, a crystal shield, a dragon scale shield, a fire shield, a mirror shield, a leaf shield, a turtle shell and a legendary sun aegis. Each one has its own
silhouette. You get inventory icons, in-world/held sprites, a 6-frame shine animation for every item,
sprite atlases with JSON, item data and the editable Aseprite source. Same layout and data format as the
other Fusion packs (Swords, Axes, Staves), so one loader handles all of them.

![preview](preview.png)

## Items

| # | id | name | shape | rarity | element |
|---|----|------|-------|--------|---------|
| 1 | oak_buckler | Oak Buckler | buckler | common | – |
| 2 | iron_kite | Iron Kite | kite shield | common | – |
| 3 | crusader_heater | Crusader Heater | heater shield | uncommon | holy |
| 4 | bulwark_tower | Bulwark Tower | tower shield | uncommon | – |
| 5 | longship_round | Longship Round | viking round shield | common | – |
| 6 | legion_scutum | Legion Scutum | scutum | uncommon | – |
| 7 | thorn_targe | Thorn Targe | spiked targe | uncommon | – |
| 8 | aegis_hex | Aegis Hex | hexagon shield | rare | arcane |
| 9 | grinning_skull | Grinning Skull | bone shield | uncommon | dark |
| 10 | prism_ward | Prism Ward | crystal shield | epic | arcane |
| 11 | wyrmscale | Wyrmscale | dragon scale shield | epic | fire |
| 12 | emberheart | Emberheart | fire shield | rare | fire |
| 13 | moonmirror | Moonmirror | mirror shield | rare | holy |
| 14 | sylvan_leafguard | Sylvan Leafguard | elven shield | uncommon | nature |
| 15 | shellback | Shellback | turtle shell shield | common | water |
| 16 | sunwrought_aegis | Sunwrought Aegis | sun shield | legendary | holy |

Item ids are 8001–8016 (row number + 8000). The power stat is `defense`.

## Folder layout

```
icons/        32×32 inventory icons, soft drop shadow included
icons_2x/     same, 64×64 (nearest-neighbor)
sprites/      32×32 sprites without shadow: use for drops, held items, shops, UI overlays
sprites_2x/   same, 64×64
atlas/
  fusion_shields_shine.png / .json            all 16 shine animations, with shadow
  fusion_shields_shine_noshadow.png / .json   same, without shadow
data/
  items.json    item data + file paths + pivots (one entry per item)
  items.csv     same data for spreadsheets / engines that import CSV
  sprite_meta.json  pivots only
source/
  fusion_shields.aseprite   editable source: layers "item" + "shadow", one tag per item
preview.png
```

## Animation

Atlas: 6 columns × 16 rows, 32×32 frames, no padding. Row = item (order in the table above),
also listed as `frameTags` in the JSON (Aseprite json-array format). Frame names are `<id>_<n>`.

| frame | what | duration |
|-------|------|----------|
| 0 | rest | 1200 ms |
| 1–5 | shine sweep | 60 ms each |

## Pivots

`grip_pivot` and `tip` in `data/items.json` are pixel coordinates inside the 32×32 frame
(origin top-left, `.5` = pixel center). For 2x sprites multiply both values by 2.

Shields are drawn face-on (`blade_angle_deg` is 0). `grip_pivot` is the center of the shield: put it on the character's off-hand or forearm.

## Engine setup

Pixel art needs nearest-neighbor filtering and no compression.

**Godot 4**: select the PNGs → Import → set `Filter` = Nearest. For the shine animation use
`AnimatedSprite2D` + `SpriteFrames`, add frames from the atlas with a 32×32 grid (6 columns, 16 rows).

**Unity**: Texture Type = Sprite (2D and UI), Filter Mode = Point, Compression = None,
Pixels Per Unit = 32. For the atlas: Sprite Mode = Multiple → Sprite Editor → Slice → Grid By Cell Size 32×32.
Set the pivot to Custom using `grip_pivot` (normalized from the bottom-left: `x/32`, `1 - y/32`).

**GameMaker**: import the atlas as a sprite strip (frame 32×32, 6 frames per row, offset row × 32).

**Phaser / PixiJS**: load `atlas/*.json` + `.png` directly as an Aseprite / JSON-array atlas.

## Editing

Open `source/fusion_shields.aseprite` in Aseprite. Hide the `shadow` layer for clean sprites. Each item is a tag.

See LICENSE.txt for usage terms.
