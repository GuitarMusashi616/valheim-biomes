<img src="assets/icon.svg" width="64" height="64" alt="">

# Valheim biomes

A 3D guide to all nine Valheim biomes, up to date with version 1.0 and the Deep North.

**Live site: https://guitarmusashi616.github.io/valheim-biomes/**

[![The map of nine biome islands](assets/preview.jpg)](https://guitarmusashi616.github.io/valheim-biomes/)

- **Biomes**: fly to any island, see what lives there, and learn how to recognise it.
- **Where am I?**: describe the ground, trees and sky, and the biomes that don't fit sink into the sea.
- **Creatures**: hover for weaknesses, hardest hit, drops and survival tips. Click for every attack, star levels, and how many hits you would survive with your own health and armor.
- **Armory**: every weapon and shield by damage type and block. Pick a target to rank weapons by the damage that actually lands.
- **Items**: sources, drop rates, uses, and what can't go through a portal. Food has its own table.
- **Mechanics**: food, parrying, stagger, raids, taming, building and more, with an armor calculator.

## Run it locally

There is no build step. Serve the folder with any static server:

```sh
python3 -m http.server
```

Then open http://localhost:8000.

## Editing the data

Everything the site shows lives in `js/data/`. The 3D models are generated in `js/models.js`, and the islands in `js/props.js`.

## Credits

Stats come from the [Valheim Wiki](https://valheim.fandom.com) (CC BY-SA) and [Valheim Guides](https://valheim-guides.com), checked in December 2026. Values are for Normal difficulty. Deep North numbers are newer and less tested than the rest.

Built with [Three.js](https://threejs.org) (MIT), Grenze Gotisch and Alegreya Sans (OFL). This is a fan project, not affiliated with Iron Gate or Coffee Stain, and it uses no game art.

Created in [T3 Code](https://t3.codes).
