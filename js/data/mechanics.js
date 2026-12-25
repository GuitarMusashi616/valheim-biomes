// Mechanics guide. Blocks: ['p', text] | ['list', [..]] | ['table', [head], [[row]..]] | ['calc', id]
export const MECHANICS = [
  { group: 'Staying alive', items: [
    { id: 'food', name: 'Food and health', short: 'Your health bar is whatever you last ate.', body: [
      ['p', 'You start with 25 health and 50 stamina. Everything else comes from food. You can have three different foods active, and each fades as it runs out.'],
      ['list', ['Red fork: health. Yellow fork: stamina. Blue fork: eitr. White: balanced.', 'Melee: two red, one yellow. Archer or explorer: one red, two yellow. Mage: two blue, one red.', 'Refill when the icon starts blinking, not when it is gone.', 'Heavier hits than your health bar kill from full. If a creature hits for 90, do not visit with 80.']] ] },
    { id: 'rested', name: 'Rested and comfort', short: 'The strongest buff in the game is a chair by a fire.', body: [
      ['p', 'Sit in a shelter near a fire for 20 seconds. You get double stamina regeneration, +50% health regeneration, +100% eitr regeneration and +50% skill gain.'],
      ['list', ['Lasts 7 minutes plus 1 for every comfort level.', 'Comfort comes from different kinds of furniture nearby: fire, bed, chair, table, rug, banner. Only the best item of each kind counts.', 'Drop a campfire just inside a dungeon entrance: comfort 3 gives you 10 minutes for 5 stone and 2 wood.', 'You cannot become rested while wet or cold.']] ] },
    { id: 'stamina', name: 'Stamina', short: 'Empty stamina is how most fights are lost.', body: [
      ['p', 'Recovery starts 1 second after you stop spending, and is twice as fast near empty as near full.'],
      ['table', ['Action', 'Cost'], [['Running', '8 per second'], ['Swimming', '6 per second. At zero you drown'], ['Sneaking', '5 per second'], ['Jumping', '10, more in heavy armor'], ['Blocking', 'Up to 10 per hit. A parry is free'], ['Dodging', 'Half refunded if you dodge a real attack']]],
      ['list', ['Regeneration: wet ×0.85, cold ×0.75, freezing ×0.4.', 'Walk toward fights. Arrive with a full bar and keep a third for the escape.']] ] },
    { id: 'death', name: 'Dying and your grave', short: 'You lose 5% of every skill, and drop everything.', body: [
      ['list', ['A tombstone holds all your gear. It never expires, and the map marks it.', 'For 10 minutes after dying you cannot lose more skill. Use that window for the recovery run.', 'Empty your grave to get Corpse Run for 50 seconds: heavy damage resistance, +5 health per second, cheap running.', 'You respawn at the last bed you claimed. Claim one near anything dangerous.', 'Graves at sea float. Graves in lava sit on top of it.']] ] },
    { id: 'temperature', name: 'Wet, cold, freezing', short: 'Weather changes how hard you hit back.', body: [
      ['table', ['State', 'Cause', 'Effect'], [['Wet', 'Rain, swimming', 'Stamina −15%, health regen −25%. Frost and lightning hurt 50% more, fire half'], ['Cold', 'Outside at night', 'Stamina −25%, health regen −50%'], ['Freezing', 'Mountain, Deep North', 'Stamina −60%, no health regen, 1 damage per second'], ['Smoked', 'Fire with no chimney', '2 damage per second'], ['Tarred', 'Tar pits', 'Half speed, double fire damage']]],
      ['p', 'A campfire removes cold and dries you ten times faster. Frost resistance from mead, a cape or a wolf chest stops freezing completely.'] ] },
  ] },
  { group: 'Combat', items: [
    { id: 'damage', name: 'Damage types', short: 'The right type beats the better weapon.', body: [
      ['p', 'Every creature multiplies each damage type separately. A bronze mace can outperform an iron sword on a skeleton.'],
      ['table', ['Reaction', 'Damage taken'], [['Very weak', '×2'], ['Weak', '×1.5'], ['Normal', '×1'], ['Resistant', '×0.5'], ['Very resistant', '×0.25'], ['Immune', '×0']]],
      ['list', ['Blunt, slash and pierce are physical. Those and lightning build stagger.', 'Fire burns over 5 seconds. Poison ticks over time and does not stack, the stronger dose wins.', 'Frost slows. Spirit only hurts the undead and a few others.']] ] },
    { id: 'armor', name: 'Armor math', short: 'Try it: damage in, damage taken.', body: [
      ['p', 'If your armor is under half the hit, you simply subtract it. Above that, damage falls off on a curve, so armor never blocks everything. The same formula runs twice when you block: once for the shield, once for your armor.'],
      ['calc', 'armor'] ] },
    { id: 'block', name: 'Block and parry', short: 'Raise your shield in the last quarter second.', body: [
      ['p', 'Block within 0.25 seconds before a hit lands and it becomes a parry: block power is multiplied, it costs no stamina, and most attackers are stunned and take double damage.'],
      ['table', ['Shield', 'Parry bonus', 'Speed', 'Best for'], [['Buckler', '×2.5', '−5%', 'Good timing'], ['Round shield', '×1.5', '−5%', 'Everything'], ['Tower shield', 'Cannot parry', '−10%', 'Arrows, trolls, holding a door']]],
      ['list', ['If what gets through exceeds 40% of your max health, the block breaks and you take the full hit. More health means better blocks.', 'You cannot block attacks from behind.', 'Boss area attacks and poison clouds often ignore shields. Dodge those.']] ] },
    { id: 'stagger', name: 'Stagger', short: 'Stunned enemies take double damage.', body: [
      ['list', ['Fill the stagger bar with physical or lightning damage, or parry.', 'The bar drains 20% per second, so keep up the pressure.', 'Atgeir spin and fist kicks do 6× stagger. Best crowd control in the game.', 'Fire, frost, poison and spirit do not build stagger.', 'You can be staggered too, at 40% of your max health.']] ] },
    { id: 'dodge', name: 'Dodge', short: 'You cannot be hit mid-roll.', body: [
      ['p', 'Hold block, then jump with a direction. You are untouchable during the roll. Roll through big attacks rather than away from them, since long reach catches retreats. Heavy armor makes it cost more.'] ] },
    { id: 'stealth', name: 'Stealth and senses', short: 'They see and hear. They cannot smell.', body: [
      ['table', ['What you do', 'Heard from'], [['Chop or mine', '100 m'], ['Build or repair', '50 m'], ['Run or jump', '30 m'], ['Walk', '15 m'], ['Crouch', 'Silent']]],
      ['list', ['Sneak attacks multiply damage: 3× for most weapons, 6× for knives and fists.', 'The bar under the crosshair is how lit you are. Low bar means they need to be closer to spot you.', 'Wind does not matter.']] ] },
    { id: 'stars', name: 'Stars and co-op scaling', short: 'Two stars means triple health, double damage.', body: [
      ['table', ['Level', 'Health', 'Damage', 'Drops'], [['No star', '×1', '×1', '×1'], ['★', '×2', '×1.5', '×2'], ['★★', '×3', '×2', '×4']]],
      ['p', 'Every extra player nearby adds about 30% effective health and 4% damage, up to five players. Trophies do not multiply with stars. Tamed animals pass their stars to their young.'] ] },
    { id: 'magic', name: 'Eitr and magic', short: 'No magic food, no magic.', body: [
      ['p', 'Eitr is a third bar that only exists while eitr food is active. Elemental staffs spend eitr. Blood magic also spends health.'],
      ['list', ['Regeneration is slow at 2 to 4 per second, and it is affected by rested, wet and cold like stamina.', 'Mage armor is about faster eitr, not protection. Let summons and the bubble staff take the hits.']] ] },
    { id: 'adrenaline', name: 'Adrenaline and trinkets', short: 'Fight well and your trinket fires by itself.', body: [
      ['table', ['Action', 'Adrenaline'], [['Forsaken power', '+10'], ['Parry or dodge', '+5'], ['Stagger an enemy', '+3'], ['Hit or block', '+1 to +2']]],
      ['p', 'You need a trinket equipped. When the bar fills, its power triggers on its own and the bar resets. It starts to drain 6 to 10 seconds after your last action.'] ] },
  ] },
  { group: 'Progress', items: [
    { id: 'powers', name: 'Boss powers', short: '5 minutes on, 20 minutes off, shared with friends nearby.', body: [
      ['p', 'Hang a boss trophy on its stone at spawn, then press F to use the power. Everyone within 10 m gets it too, so take turns.'],
      ['table', ['Boss', 'Power'], [['Eikthyr', '60% less stamina for running, jumping and swimming'], ['The Elder', '+60% chopping and mining, +30% health regen'], ['Bonemass', '25% less physical damage, free blocking. Best for boss fights'], ['Moder', 'Always tailwind, +300 carry weight, half frost damage, +10% speed'], ['Yagluth', '+10% damage, half lightning damage, +25 farming'], ['The Queen', 'Double eitr regen, free sneaking, half poison damage'], ['Fader', 'Double adrenaline, half stagger, half fire damage']]] ] },
    { id: 'skills', name: 'Skills', short: 'You get better at what you do.', body: [
      ['list', ['Weapon skill 0 deals about 40% of the listed damage. Skill 100 deals about 92%.', 'Swap weapon type late and you will hit far weaker for a while.', 'Skill also cuts stamina cost by up to a third, and bows draw 80% faster at 100.', 'Rested gives +50% experience. Cheap and always worth it.']] ] },
    { id: 'raids', name: 'Raids', short: 'Every 46 minutes, a 1 in 5 chance.', body: [
      ['p', 'A raid can start when you are within 40 m of at least three base structures. Beating bosses unlocks new ones and retires the matching old army.'],
      ['table', ['Message', 'Who comes', 'Unlocked by'], [['Eikthyr rallies the creatures', 'Boars, necks', 'Start'], ['The forest is moving', 'Greydwarfs', 'Eikthyr'], ['The ground is shaking', 'Trolls', 'The Elder, and one troll killed'], ['A foul smell from the swamp', 'Draugr and skeletons, later blobs', 'The Elder, Bonemass'], ['A cold wind blows', 'Drakes and freezing', 'Bonemass'], ['You are being hunted', 'Wolves', 'Bonemass'], ['You stirred the cauldron', 'Bats', 'Bonemass, and one bat killed'], ['The horde is attacking', 'Fulings', 'Moder'], ['They sought you out', 'Seekers', 'Yagluth'], ["What's up, Gjall?!", 'Gjall and ticks', 'Yagluth'], ['The undead army marches', 'Charred', 'The Queen'], ['The Jotun have found you', 'Krigen and elakings', 'Deep North']]],
      ['list', ['Raids pause if everyone leaves the circle.', 'A deep trench or raised earth wall stops almost everything that walks.']] ] },
    { id: 'taming', name: 'Taming and breeding', short: 'Trap it, feed it, stay close, stay calm.', body: [
      ['table', ['Animal', 'Food'], [['Boar', 'Berries, mushrooms, carrots, turnips, onions'], ['Wolf', 'Raw meat, neck tails, raw fish, sausages'], ['Lox', 'Barley, cloudberries, flax'], ['Chicken', 'Seeds, barley, dandelions. Hatch from an egg'], ['Asksvin', 'Smoke puffs, vineberries, fiddleheads'], ['Moose', 'Lingonberries']]],
      ['list', ['Takes 30 minutes of calm, fed time with you within about 64 m. Sleeping does not speed it up.', 'Throw the food, crouch, back off until the red mark is gone.', 'Lox, asksvin and moose can be ridden with a saddle.', 'Animal Whispers brew halves the time.']] ] },
    { id: 'traders', name: 'Traders and gems', short: 'Amber, pearls and rubies are only for selling.', body: [
      ['list', ['Haldor, Black Forest: Megingjord (+150 carry weight), Dverger circlet, fishing gear and bigger pockets.', 'Hildir, Meadows: clothes, and the three miniboss quests.', 'Bog Witch, Swamp: mead ingredients and feast herbs.', 'Their camps are protected. Enemies cannot enter Haldor’s circle.']] ] },
  ] },
  { group: 'World and base', items: [
    { id: 'daynight', name: 'Day and night', short: '21 minutes of day, 9 of night.', body: [
      ['list', ['Hostile spawns rise at night. Wraiths, fenrings, viles and starred wolves come only then.', 'A bed needs a roof, 80% cover, a fire nearby, no enemies close and a dry sleeper.', 'Smelters keep working while you sleep. Fill them at sunset.']] ] },
    { id: 'building', name: 'Building and support', short: 'Blue is solid. Red is about to fall.', body: [
      ['p', 'Support flows up from the ground and fades with each piece. Hover a piece with the hammer to see the color: blue touches ground, then green, yellow, orange and red.'],
      ['list', ['Corewood reaches higher than wood. Iron-reinforced beams reach highest.', 'Rain wears bare wood down to half health. Roof it, or use stone.', 'Fire needs a smoke hole. Leave a gap at the roof peak.', 'Workbench range stops most creatures spawning. Overlap them to protect a camp.']] ] },
    { id: 'portals', name: 'Portals and ore', short: 'Metal does not travel by portal.', body: [
      ['p', 'Two portals with the same name connect. Costs 20 finewood, 10 greydwarf eyes, 2 surtling cores.'],
      ['list', ['Ores, metals, dragon eggs and dvergr extractors are blocked. Sail them home.', 'Carry a portal kit on every expedition. It is your escape and your repair trip.', 'A world setting can allow metals through.']] ] },
    { id: 'sailing', name: 'Sailing', short: 'You cannot sail into the wind.', body: [
      ['list', ['The wind arrow sits by the minimap. Aim to have it from behind or the side.', 'Raft: last resort. Karve: tin runs. Longship: everything else. Drakkar: required for the Ashlands.', 'Row out of shallow water before raising the sail.', 'Serpent on your tail: do not stop, and do not turn into the wind.']] ] },
    { id: 'fishing', name: 'Fishing', short: 'Reel when it rests, wait when it fights.', body: [
      ['p', 'Buy a rod and bait from Haldor. Special bait is made by combining bait with a trophy from the same region. Reeling a struggling fish burns three times the stamina.'] ] },
    { id: 'worldmods', name: 'World difficulty', short: 'You can turn any of this down.', body: [
      ['table', ['Combat', 'You deal', 'You take'], [['Very easy', '125%', '50%'], ['Easy', '110%', '75%'], ['Normal', '100%', '100%'], ['Hard', '85%', '150%'], ['Very hard', '70%', '200%']]],
      ['p', 'Set per world on the start screen, along with raids, resource rate, portals and death penalty. Numbers on this site are for Normal.'] ] },
  ] },
];
