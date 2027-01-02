// Builds "The Bell of Hollow Night" into one scenario file: node examples/bell-of-hollow-night/build.mjs
// An original story. Its pictures are public-domain paintings (credits below); its sounds are made here with ffmpeg.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const here = import.meta.dirname;
const base = JSON.parse(
  readFileSync(join(here, '../../packages/creator-adapters/test/everything/scenario.json')),
);

// -- Effects, and the words for them: a card's text is made from what it does, so the two always agree.
const gain = (resource, amount) => ({ op: 'resource.gain', resource, amount });
const lose = (resource, amount) => ({ op: 'resource.lose', resource, amount });
const corrupt = { op: 'corruption.gain' };
const heal = { op: 'corruption.remove', count: 1 };
const flag = (name, value = true) => ({ op: 'flag.set', name, value });
const item = (itemType, id) => ({ op: 'item.gain', itemType, item: id });
const skulls = (count, kingdom) => ({ op: 'skull.place', count, kingdom });
const spawn = (foeId, location) => ({ op: 'foe.spawn', foeId, location });
const ONE = { warriors: 'warrior', spirit: 'spirit', advantages: 'advantage' };
const words = (e) => {
  if (e.op === 'resource.gain' || e.op === 'resource.lose')
    return `${e.op.endsWith('gain') ? 'gain' : 'lose'} ${e.amount} ${e.amount === 1 ? ONE[e.resource] : e.resource}`;
  if (e.op === 'corruption.gain') return 'gain a corruption';
  if (e.op === 'corruption.remove') return 'remove a corruption';
  if (e.op === 'skull.place')
    return `place ${e.count} skull${e.count > 1 ? 's' : ''} in the ${e.kingdom}`;
  if (e.op === 'skull.remove')
    return `take ${e.count} skull${e.count > 1 ? 's' : ''} off buildings`;
  if (e.op === 'item.gain') return `gain ${e.item.replace(/-/g, ' ')}`;
  return '';
};
const says = (effects) => {
  const t = effects.map(words).filter(Boolean).join(' and ');
  return t ? t[0].toUpperCase() + t.slice(1) + '.' : '';
};

// -- Battle cards: a name, the advantage that helps, and steps from worst to best. A number is warriors won or lost.
const step = (s) => {
  const effects =
    typeof s === 'number' ? (s ? [s < 0 ? lose('warriors', -s) : gain('warriors', s)] : []) : s;
  return effects.length ? { text: says(effects), effects } : { text: 'You stand unharmed.' };
};
const fight = (artRef, cards) => ({
  cards: cards.map(([name, advantage, steps, more = {}]) => ({
    name, advantage, copies: more.copies ?? 1, artRef, ...(more.critical && { critical: true }), steps: steps.map(step),
  })), // prettier-ignore
});
const sp = (n) => [lose('spirit', n)];
const battleDefs = {
  'shadow-wolves': fight('wolves', [
    ['Gray in the Grass', 'Stealth', [-4, -3, -1, 0, 1], { copies: 2 }],
    ['The Pack Closes', 'Beast', [-5, -3, -2, -1, 0], { copies: 2 }],
    ['Hamstring', 'Melee', [-3, -2, -1, 0, 2], { copies: 2 }],
    ['One Howl, Many Answers', 'Wild', [[lose('warriors', 2), lose('spirit', 1)], sp(1), -1, 0, [gain('spirit', 1)]]],
    ['The Lead Wolf Yields', 'Beast', [-4, -2, 0, 1, [gain('warriors', 1), gain('advantages', 1)]], { critical: true }],
  ]),
  'frost-trolls': fight('troll', [
    ['A Hill Stands Up', 'Wild', [-6, -4, -3, -1, 0], { copies: 2 }],
    ['Root-Fisted Blow', 'Melee', [-5, -4, -2, -1, 1], { copies: 2 }],
    ['It Has Your Scent', 'Stealth', [-4, -3, -2, 0, 0], { copies: 2 }],
    ['Riddle in the Dark Pines', 'Magic', [[lose('spirit', 2), lose('warriors', 2)], sp(2), sp(1), 0, [gain('spirit', 2)]]],
    ['First Light on Stone', 'Magic', [-5, -3, -1, 0, [gain('advantages', 2)]], { critical: true }],
  ]),
  mormos: fight('hunt', [
    ['Hooves Over the Roofs', 'Undead', [-7, -5, -3, -2, 0], { copies: 2 }],
    ['Names Called From the Sky', 'Magic', [[corrupt], sp(3), sp(2), sp(1), 0]],
    ['The Hounds Come First', 'Beast', [-6, -4, -3, -1, 1], { copies: 2 }],
    ['Spear of Cold Starlight', 'Melee', [-6, -5, -3, -1, 0], { copies: 2 }],
    ['A Rider Remembers Home', 'Humanoid', [-5, -3, 0, 2, [gain('warriors', 3), gain('spirit', 1)]], { critical: true }],
  ]),
  striga: fight('rider', [
    ['He Does Not Slow', 'Melee', [-6, -4, -3, -1, 0], { copies: 2 }],
    ['Ash on the Wind', 'Magic', [[lose('warriors', 3), lose('spirit', 2)], [lose('warriors', 2), lose('spirit', 1)], sp(1), 0, 0]],
    ['Under the Birches', 'Stealth', [-5, -4, -2, 0, 2], { copies: 2 }],
    ['The Horse Is Tired', 'Beast', [-4, -2, -1, 1, [gain('advantages', 2)]], { critical: true }],
  ]),
  ashstrider: fight('vaul', [
    ['The King Descends', 'Melee', [-7, -5, -4, -2, 0], { copies: 2 }],
    ['A Thousand Nights Awake', 'Magic', [[lose('spirit', 3), corrupt], sp(3), sp(2), sp(1), 0], { copies: 2 }],
    ['Sword of the Last Watch', 'Melee', [-8, -6, -4, -3, -1], { copies: 2 }],
    ['He Knows What You Dreamed', 'Stealth', [[corrupt], [lose('warriors', 4), lose('spirit', 1)], -3, -1, 0]],
    ['The Empty Guard Kneels', 'Undead', [-6, -4, -2, 0, 3], { copies: 2 }],
    ['His Eyes Begin to Close', 'Humanoid', [-6, -4, -2, 0, [gain('warriors', 4)]], { critical: true, copies: 2 }],
  ]),
}; // prettier-ignore

// -- Dream cards: one is drawn on some nights.
const dream = (id, name, flavor, effects, artRef) => ({
  id, name, type: 'dream', flavor, description: says(effects), effects, ...(artRef && { artRef }),
}); // prettier-ignore
const cards = Object.fromEntries(
  [
    dream('lamplit-road', 'The Lamplit Road', 'Every window on the road holds a candle. No one will say who lit them.', [gain('warriors', 3)], 'ashsea'),
    dream('your-own-bed', 'Your Own Bed', 'For one hour you sleep as you did when you were small.', [gain('spirit', 2)], 'mere'),
    dream('the-stair-down', 'The Stair Down', 'You count the steps. In the morning your boots are wet.', [lose('spirit', 1), gain('advantages', 2)], 'crypt'),
    dream('wolf-at-the-door', 'The Wolf at the Door', 'It only wants to be let in from the cold.', [lose('warriors', 2), gain('advantages', 1)], 'greymuzzle'),
    dream('a-table-laid', 'A Table Laid for Forty', 'The chairs are empty and the soup is hot.', [gain('warriors', 4), lose('spirit', 1)], 'vaul-before'),
    dream('the-long-fall', 'The Long Fall', 'You wake before the ground. Somebody else does not.', [lose('warriors', 3)], 'sadak'),
    dream('a-face-below', 'A Face Under the Bell', 'It asks for the time. You should not have answered.', [lose('spirit', 2)], 'bell'),
    dream('rain-at-last', 'Rain at Last', 'The storm breaks, and the whole camp laughs in its sleep.', [{ op: 'skull.remove', count: 2 }], 'storm'),
  ].map((c) => [c.id, c]),
); // prettier-ignore

// -- Quests
const at = (key) => ({
  label: `At ${key}`,
  condition: { subject: 'heroAtLocation', comparator: 'gte', value: 1, key },
});
const has = (key, label) => ({
  label,
  condition: { subject: 'flag', comparator: 'eq', value: true, key },
});
const pay = (resource, n) => ({
  label: `${n} ${resource} to spend`,
  condition: { subject: 'resource', comparator: 'gte', value: n, key: resource },
});
const spend = (resource, amount) => ({ op: 'resource.spend', resource, amount });
const quest = (id, name, requirements, success, failure = []) => ({
  id,
  name,
  requirements,
  outcomes: { success, failure },
});
const quests = Object.fromEntries(
  [
    { ...quest('silence-the-bell', 'Forge the Silent Clapper and still the bell', [
        at("Azkol's Bane"), has('forge', 'The forge is lit (it waits for the snow, in the fourth month)'), has('silver', 'Drowned silver, from the crypt'), has('water', 'Dream-water, from the giant’s cup'), has('iron', 'Storm-iron, from the high peaks'),
      ], [flag('bellSilent')]), isMainGoal: true },
    { ...quest('drowned-silver', 'Bring up the drowned silver', [], [flag('silver'), item('questItem', 'drowned-silver')]), spawnsDungeonId: 'drowned-crypt' },
    quest('dream-water', 'Fill a flask at the giant’s cup', [at('Lake of Songs'), pay('spirit', 3)], [spend('spirit', 3), flag('water'), item('questItem', 'dream-water')]),
    quest('storm-iron', 'Climb for storm-iron', [at('Lodestone Mountains'), pay('warriors', 5)], [spend('warriors', 5), flag('iron'), item('questItem', 'storm-iron')]),
    quest('hild', 'Light a beacon for Hild Stormrider', [at('Cloudhold'), pay('warriors', 2)], [spend('warriors', 2), gain('spirit', 1)]),
    quest('mere', 'Sit quietly until the white mare comes', [at('Weeping Waters')], [gain('spirit', 2)]),
    quest('odrin', 'Cut Ser Odrin down from the sleepers’ tree', [at('The Decaying Wilds'), pay('warriors', 3)], [spend('warriors', 3), gain('advantages', 2)]),
    quest('greymuzzle', 'Share your fire with the old wolf', [at('Pine Barrens'), pay('warriors', 1)], [spend('warriors', 1), gain('advantages', 1)]),
    quest('ropes', 'Cut the bell-ropes at Fivepint', [at('Fivepint'), pay('warriors', 2)], [spend('warriors', 2), gain('advantages', 1)], [skulls(2, 'north')]),
    quest('wakers', 'Scatter the king’s wakers', [at('Ash Hills'), pay('warriors', 3)], [spend('warriors', 3), gain('spirit', 2)], [skulls(2, 'west')]),
    quest('candles', 'Snuff the black candles', [at('Bone Hills'), pay('spirit', 2)], [spend('spirit', 2), gain('warriors', 5)], [corrupt]),
    quest('mirror', 'Break the unsleeping mirror', [at('Bleak Wastes'), pay('warriors', 4)], [spend('warriors', 4), heal], [skulls(3, 'east')]),
    quest('gate', 'Hold the last gate until dawn', [at('The Throne'), pay('warriors', 5)], [spend('warriors', 5), gain('advantages', 3)], [corrupt]),
  ].map((q) => [q.id, q]),
); // prettier-ignore

// -- The dungeon
const room = (id, name, col, row, exits, displayText, insideEvent, more = {}) => ({
  id, name, cell: { col, row }, displayText, insideEvent,
  exits: { N: 'wall', E: 'wall', S: 'wall', W: 'wall', ...Object.fromEntries(Object.keys(exits).map((k) => [k, 'door'])) }, ...more,
}); // prettier-ignore
const ROOMS = [
  [room('landing', 'The Cypress Landing', 0, 0, { E: 1 }, 'The boat knows the way. Cypress roots have pushed the first door open.', [gain('advantages', 1)], { isEntrance: true, artRef: 'crypt' }), { E: 'gallery' }],
  [room('gallery', 'The Gallery of Sleepers', 1, 0, { W: 1, E: 1, S: 1 }, 'Stone faces line the wall, every one with its eyes carved open.', [lose('spirit', 1)], { improveOnce: { effects: [gain('spirit', 2)] } }), { W: 'landing', E: 'cistern', S: 'almonry' }],
  [room('almonry', 'The Almonry', 1, 1, { N: 1 }, 'Coins for the dead, and a soldier’s store nobody came back for.', [gain('warriors', 4)]), { N: 'gallery' }],
  [room('cistern', 'The Black Cistern', 2, 0, { W: 1, S: 1 }, 'The water is warm. Something turns over in it, as a sleeper turns.', [lose('warriors', 3)], { improveOnce: { effects: [gain('warriors', 3)] }, artRef: 'sadak' }), { W: 'gallery', S: 'vault' }],
  [room('vault', 'The Ringers’ Vault', 2, 1, { N: 1 }, 'The old bell-ringers lie in rows, and the silver lies with them.', [gain('spirit', 1)], { isTarget: true, artRef: 'bell' }), { N: 'cistern' }],
]; // prettier-ignore

// -- The graph: small chains of steps
const nodes = [];
const add = (id, kind, props, wires = {}) => {
  const ports = typeof wires === 'string' ? { out: wires } : wires;
  nodes.push({
    id,
    kind,
    props,
    wires: Object.fromEntries(
      Object.entries(ports)
        .filter(([, v]) => v)
        .map(([k, v]) => [k, [v]]),
    ),
  });
  return id;
};
/** Steps one after another; gives the first one's id. The last goes to `then`, or ends there. */
const chain = (id, steps, then) => {
  steps.forEach(([kind, props], k) =>
    add(`${id}-${k + 1}`, kind, props, k + 1 < steps.length ? `${id}-${k + 2}` : then),
  );
  return `${id}-1`;
};
const scene = (imageRef, text, soundRef) => [
  'media.cutscene',
  { imageRef, text, ...(soundRef && { soundRef }) },
];
const does = (...effects) => ['effect.apply', { effects }];
const lights = (sequenceId) => ['tower.op', { towerOp: { channel: 'light.named', sequenceId } }];
const turn = (level) => ['tower.op', { towerOp: { channel: 'drum.rotate', level } }];

// The turn, as every scenario plays it
add('start', 'lifecycle.gameStart', {}, 'hero');
add('hero', 'lifecycle.selectHero', { heroIds: Object.keys(base.library.heroes) }, 'setup');
add('setup', 'lifecycle.boardSetup', { spawns: [
  { foeId: 'shadow-wolves', location: 'Rimeweald' }, { foeId: 'shadow-wolves', location: 'The Grass Sea' },
  { foeId: 'frost-trolls', location: 'Forest of Shades' }, { foeId: 'mormos', location: 'Irontops' },
] }, chain('opening', [
  scene('vaul-before', 'Vaul was a good king. When the fever years came he sat up with the sick, night after night, and would not sleep while anyone in the realm lay dying.'),
  scene('bell', 'So he hung a bell in the Dark Tower to keep himself awake. It worked. He has not closed his eyes in ninety years, and each time the bell sounds it takes the sleep of somebody else.', 'toll'),
  scene('snow', 'Now whole villages stand at their windows until morning. Wolves walk by daylight. The trolls have come down from the moss, and something rides over the roofs after dark.'),
  scene('goblet', 'One thing can still the bell: a clapper that makes no sound. Drowned silver from the crypt, water from the giant’s cup at the Lake of Songs, and storm-iron from the Lodestone Mountains.'),
  ['media.narration', { text: 'Gather all three. At Azkol’s Bane there is a forge that burns only in the snow: when it lights, make the Silent Clapper there. When the bell falls quiet, Vaul will come out of his tower to ring it by hand. End his watch before the sixth month is over.' }],
  does({ op: 'counter.set', name: 'tolls', value: 0 }, { op: 'deck.reshuffle', deck: 'dreams' }, { op: 'quest.spawnDungeon', quest: 'drowned-silver', dungeon: 'drowned-crypt' }),
], 'month')); // prettier-ignore
add('month', 'lifecycle.startMonth', {}, 'turn');
add('turn', 'lifecycle.playerTurn', {}, 'begin');
add('begin', 'lifecycle.actionStart', {}, 'act');
add(
  'act',
  'lifecycle.actionMiddle',
  { turn: 'full' },
  { out: 'drop', battle: 'pick', dungeon: 'crypt', move: 'move' },
);
add('move', 'action.move', {}, 'act');
add('pick', 'battle.selectFoe', {}, 'battle');
add('battle', 'battle.applyAdvantage', {}, 'battled');
add('battled', 'battle.end', {}, 'act');
add(
  'crypt',
  'dungeon.subflow',
  { dungeonId: 'drowned-crypt' },
  { enter: 'room-landing', completed: 'act', left: 'act' },
);
for (const [r, ways] of ROOMS)
  add(
    `room-${r.id}`,
    'dungeon.room',
    { roomId: r.id },
    Object.fromEntries(Object.entries(ways).map(([k, v]) => [k, `room-${v}`])),
  );
add('drop', 'lifecycle.actionEnd', {}, 'check');
add('check', 'lifecycle.newMonthCheck', {}, 'verdict');
add('quests', 'lifecycle.newQuests', { monthly: {
  2: { companion: 'hild', adversary: 'ropes' }, 3: { companion: 'mere', adversary: 'wakers' }, 4: { companion: 'odrin', adversary: 'candles' },
  5: { companion: 'greymuzzle', adversary: 'mirror' }, 6: { adversary: 'gate' },
} }, 'month'); // prettier-ignore
add(
  'verdict',
  'winloss.winCondition',
  { condition: { subject: 'flag', comparator: 'eq', value: true, key: 'vaulSleeps' } },
  'end',
);
add('end', 'lifecycle.gameEnd', {});

// Where a branch with nothing more to do ends
add('rest', 'effect.apply', { effects: [flag('rested')] });

// The bell tolls every fourth turn until it's silenced, and each toll is worse than the last.
const TOLLS = [
  [
    'The first toll',
    'Dogs stop barking, all at once. In every house a light goes on.',
    [lose('spirit', 1)],
    'top',
  ],
  [
    'The second toll',
    'A seal of the tower cracks from the sound alone.',
    [{ op: 'seal.remove' }],
    'middle',
  ],
  [
    'The third toll',
    'The Ashen Rider hears it, and turns his horse toward the road.',
    [spawn('striga', 'Plains of Woldra')],
    'bottom',
  ],
  [
    'The fourth toll',
    'Sleepless hands pile skulls upon the doorsteps.',
    [skulls(2, 'south')],
    'top',
  ],
  [
    'The fifth toll',
    'You find you have been standing at the window for an hour.',
    [{ op: 'seal.remove' }, lose('spirit', 2)],
    'middle',
  ],
  [
    'The last toll',
    'It does not fade. It goes on and on, underneath everything.',
    [corrupt],
    'all',
  ],
];
add('toll-when', 'trigger.schedule', { trigger: { on: 'schedule', everyNTurns: 4 } }, 'toll-quiet');
add(
  'toll-quiet',
  'cond.branch',
  { condition: { subject: 'flag', comparator: 'eq', value: true, key: 'bellSilent' } },
  { true: 'rest', false: 'toll-is-1' },
);
TOLLS.forEach(([title, text, effects, drum], k) => {
  const n = k + 1;
  const last = n === TOLLS.length;
  const first = chain(`toll-${n}`, [
    scene('bell', `${title}. ${text}`, 'toll'), lights('sealReveal'), turn(drum),
    does(...effects, { op: 'counter.set', name: 'tolls', value: n }),
  ]); // prettier-ignore
  add(`toll-is-${n}`, 'cond.branch', { condition: { subject: 'counter', comparator: 'lte', value: k, key: 'tolls' } }, { true: first, false: last ? 'rest' : `toll-is-${n + 1}` });
}); // prettier-ignore

// A dream every third turn
add('dream-when', 'trigger.schedule', { trigger: { on: 'schedule', everyNTurns: 3 } }, chain('dream', [
  does({ op: 'deck.reshuffle', deck: 'dreams' }, { op: 'deck.draw', deck: 'dreams', reveal: true, resolve: true }, { op: 'deck.discard', deck: 'dreams' }),
])); // prettier-ignore

// Each month has its night
const night = (month, steps) =>
  add(
    `night-${month}`,
    'trigger.schedule',
    { trigger: { on: 'schedule', month, turn: 2 } },
    chain(`night-${month}-is`, steps),
  );
night(1, [
  scene(
    'wolves',
    'The wolves do not hunt. They follow, at a walk, and wait for you to grow tired.',
  ),
  ['event.foesStrike', {}],
]);
night(2, [
  scene('troll', 'What you took for a hillside blinks. Another troll has come down to the farms.'),
  does(spawn('frost-trolls', 'Jewel Hills')),
]);
night(3, [
  scene('hunt', 'The Pale Hunt crosses the moon. Doors are barred from here to the sea.'),
  does(spawn('mormos', 'The Empty Glade')),
  ['event.foesStrike', {}],
]);
night(4, [
  scene(
    'snow',
    'Snow falls out of season, and the wolves are bolder for it. But at Azkol’s Bane a forge that has been cold for ninety years lights itself.',
  ),
  does(
    flag('forge'),
    spawn('shadow-wolves', 'Green Bridge'),
    spawn('shadow-wolves', 'Little Sister'),
  ),
]);
night(5, [
  scene('ashsea', 'The sky over the water burns red, and no one can say what is on fire.'),
  does(skulls(2, 'east')),
  ['event.foesStrike', {}],
]);
night(6, [
  scene(
    'storm',
    'The last storm of the year gathers on the peaks. Tonight the realm holds its breath.',
  ),
  does(gain('advantages', 2)),
]);

// Companions help every fifth turn, once they've joined
const FRIENDS = {
  hild: ['Hild Stormrider', 'She rode with the Pale Hunt until she fell asleep in the saddle and woke up free.', 'Hild sweeps the road ahead and brings stragglers home.', [gain('warriors', 3)]],
  mere: ['Mere, the White Mare', 'A lake-spirit. Those who rest against her side sleep without dreaming.', 'You sleep an hour against Mere’s side.', [gain('spirit', 2)]],
  odrin: ['Ser Odrin', 'The king’s last knight. He was hanged in his armor for falling asleep on watch, and did not die of it.', 'Odrin teaches your captains how the king’s guard fights.', [gain('advantages', 2)]],
  greymuzzle: ['Old Graymuzzle', 'Too old for the pack, and too proud to beg. He has decided that your fire is his.', 'Graymuzzle finds something buried in the snow.', [gain('warriors', 1), gain('spirit', 1)]],
}; // prettier-ignore
const friends = Object.entries(FRIENDS);
add(
  'friends-when',
  'trigger.schedule',
  { trigger: { on: 'schedule', everyNTurns: 5 } },
  'with-hild',
);
friends.forEach(([id, [, , text, effects]], k) => {
  const then = friends[k + 1] ? `with-${friends[k + 1][0]}` : 'rest';
  add(`with-${id}`, 'cond.branch', { condition: { subject: 'flag', comparator: 'eq', value: true, key: `has-${id}` } }, {
    true: chain(`help-${id}`, [scene(id, `${text} ${says(effects)}`), does(...effects)], then), false: then,
  }); // prettier-ignore
  quests[id].outcomes.success.push(flag(`has-${id}`));
});

// When the bell stops
add('silent-when', 'trigger.onState', { trigger: { on: 'onState', event: 'adversarySpawned' } }, chain('silent', [
  lights('dungeonIdle'),
  scene('storm', 'The clapper swings, and there is no sound at all. Across the realm, people sit down where they are and sleep.', 'hush'),
  scene('vaul', 'Then the doors of the tower open. Vaul comes down the steps in his rusted crown with the long sword in his hand, to ring the hours himself. Go to him.', 'toll'),
])); // prettier-ignore

// -- Pictures and sounds
const ART = {
  'vaul-before': ['The Two Crowns', 'Frank Dicksee', 'https://commons.wikimedia.org/wiki/File:Sir_Frank_Dicksee_-_The_Two_Crowns_-_Google_Art_Project.jpg'],
  vaul: ['Kashchey the Immortal', 'Viktor Vasnetsov', 'https://commons.wikimedia.org/wiki/File:Viktor_Vasnetsov_Kashchey_the_Immortal.jpg'],
  bell: ['A Mask Sounds the Death Knell', 'Odilon Redon', 'https://commons.wikimedia.org/wiki/File:A_Edgar_Poe_(Un_masque_sonne_le_glas_funebre)_(To_Edgar_Poe_(A_Mask_Sounds_the_Death_Knell))_LACMA_AC1997.14.1.3.jpg'],
  wolves: ['A Pack of Wolves', 'Alfred Wierusz-Kowalski', 'https://commons.wikimedia.org/wiki/File:Alfred_Kowalski-Wierusz_-_Stado_wilk%C3%B3w.jpg'],
  greymuzzle: ['Lone Wolf', 'Alfred Wierusz-Kowalski', 'https://commons.wikimedia.org/wiki/File:Alfred_Wierusz-Kowalski_-_Samotny_wilk.jpg'],
  snow: ['Wolves at Night', 'Alfred Wierusz-Kowalski', 'https://commons.wikimedia.org/wiki/File:Alfred_Wierusz-Kowalski_-_Wilki_w_nocy,_lata_90._XIX_wieku.jpg'],
  troll: ['Forest Troll', 'Theodor Kittelsen', 'https://commons.wikimedia.org/wiki/File:Theodor_Kittelsen_-_Skovtrold_(1899).jpg'],
  mere: ['The Nix as a White Horse', 'Theodor Kittelsen', 'https://commons.wikimedia.org/wiki/File:Theodor_Kittelsen_-_N%C3%B8kken_som_hvit_hest.jpg'],
  hunt: ['The Wild Hunt of Odin', 'Peter Nicolai Arbo', 'https://commons.wikimedia.org/wiki/File:La_caza_salvaje_de_Od%C3%ADn,_por_Peter_Nicolai_Arbo.jpg'],
  hild: ['The Valkyrie', 'Peter Nicolai Arbo', 'https://commons.wikimedia.org/wiki/File:Peter_Nicolai_Arbo_-_The_Valkyrie_-_NG.M.00259_-_National_Museum_of_Art,_Architecture_and_Design.jpg'],
  rider: ['Koshchey the Deathless', 'Ivan Bilibin', 'https://commons.wikimedia.org/wiki/File:Ivan_Bilibin_Koshchey_big.jpeg'],
  odrin: ['Chivalry', 'Frank Dicksee', 'https://commons.wikimedia.org/wiki/File:Frank_Dicksee_-_Chivalry.jpg'],
  crypt: ['Isle of the Dead, third version', 'Arnold Böcklin', 'https://commons.wikimedia.org/wiki/File:Arnold_B%C3%B6cklin_-_Die_Toteninsel_III_(Alte_Nationalgalerie,_Berlin).jpg'],
  goblet: ['The Titan’s Goblet', 'Thomas Cole', 'https://commons.wikimedia.org/wiki/File:Cole,_Thomas_-_Der_Pokal_des_Riesen_-_hi_res_-_1833.JPG'],
  storm: ['A Storm in the Rocky Mountains, Mt. Rosalie', 'Albert Bierstadt', 'https://commons.wikimedia.org/wiki/File:Albert_Bierstadt_-_A_Storm_in_the_Rocky_Mountains,_Mt._Rosalie_-_Google_Art_Project.jpg'],
  sadak: ['Sadak in Search of the Waters of Oblivion', 'John Martin', 'https://commons.wikimedia.org/wiki/File:John_Martin_-_Sadak_in_Search_of_the_Waters_of_Oblivion_-_1566-1983_-_Saint_Louis_Art_Museum.jpg'],
  ashsea: ['Vesuvius from Posillipo', 'Joseph Wright of Derby', 'https://commons.wikimedia.org/wiki/File:Joseph_Wright_of_Derby_-_Vesuvius_from_Posillipo_-_Google_Art_Project.jpg'],
}; // prettier-ignore
const uri = (file, type) => `data:${type};base64,${readFileSync(file).toString('base64')}`;
const tmp = mkdtempSync(join(tmpdir(), 'bell-'));
/** A bell is a handful of tones out of tune with each other, the higher ones dying first. */
const bell = (name, hz, seconds, loud) => {
  const tones = [[0.5, 1, 0.35], [1, 0.8, 0.5], [1.19, 0.6, 0.7], [1.5, 0.4, 0.9], [2, 0.5, 1.1], [2.74, 0.3, 1.8], [3.76, 0.2, 2.6]]; // prettier-ignore
  const sum = tones.map(([x, a, d]) => `${a}*sin(2*PI*${hz * x}*t)*exp(-${d}*t)`).join('+');
  const file = join(tmp, `${name}.m4a`);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `aevalsrc='${loud}*(${sum})':s=44100:d=${seconds}`, '-af', `aecho=0.8:0.6:90|170:0.35|0.25,afade=t=out:st=${seconds - 2}:d=2`, '-c:a', 'aac', '-b:a', '96k', file]); // prettier-ignore
  return uri(file, 'audio/mp4');
};

const NOTES = `## Before you start

Vaul tolls his bell **every four turns**, and each toll is worse than the last. Seals break, the drums turn and skulls fall. You can't stop the bell until the Silent Clapper is made, so plan your months around it.

## What you need to do

1. Bring back **drowned silver** from the Drowned Crypt.
2. Fill a flask with **dream-water** at the Lake of Songs.
3. Cut **storm-iron** in the Lodestone Mountains.
4. Forge the clapper at Azkol's Bane. Its forge only burns in the snow, from the **fourth month**.
5. Vaul comes out of the tower. Go to him and fight.

## Tips

- Four companions can join you through their quests. Each one helps again every few turns, so the early ones are worth the trip.
- The third toll brings the Ashen Rider. Keep some advantages back for him.
- A third corruption ends the game. Vaul's cards can give you one, so don't face him with two.

## From the author

This was made as an example of what the Scenario Creator can do, and you're welcome to open it there and take it apart. The story is original. The pictures are old paintings in the public domain, and every one is credited below.

*Version 1.0.0: the first one.*`;

const look = (name, artRef, description, more = {}) => ({ name, artRef, description, ...more });
const strike = (...effects) => ({ strike: { cadence: 'monthly', effects } });
const doc = {
  schemaVersion: base.schemaVersion,
  meta: {
    title: 'The Bell of Hollow Night',
    description: 'A sleepless king tolls a bell in the Dark Tower, and every toll steals the realm’s sleep. Forge a clapper that makes no sound, draw him out, and end his watch.',
    scenarioVersion: '1.0.0',
    designer: { name: 'ChessMess' },
    pins: base.meta.pins,
    about: {
      coverRef: 'vaul-before',
      players: '1, on the standard board',
      playTime: 'Up to 6 months',
      difficulty: 'Heroic',
      notes: NOTES,
    },
    credits: [
      ...Object.values(ART).map(([title, by, url]) => ({ title, by, license: 'Public domain', url })),
      { title: 'The bell', by: 'Made for this scenario' },
    ],
  },
  setup: {
    ...base.setup,
    difficulty: { profile: 'heroic', skullSupply: 30 },
    monthEnd: { resolution: 'randomInRange', default: { minTurn: 4, maxTurn: 5 } },
    selections: { adversaryId: 'ashstrider', foes: { tier1: 'shadow-wolves', tier2: 'frost-trolls', tier3: 'mormos' }, mainGoalId: 'silence-the-bell' },
  },
  library: {
    buildingTypes: base.library.buildingTypes,
    heroes: base.library.heroes,
    adversary: { foeId: 'ashstrider', ...look('Vaul, the Sleepless King', 'vaul', 'Ninety years awake. He no longer remembers what he was keeping watch for, only that he must not stop.'),
      epilogue: {
        artRef: 'goblet',
        text: 'Vaul sits down on the lowest step and lays the sword across his knees. “Is it morning?” he asks, and you tell him that it is. He nods, as if that settles something, and closes his eyes. All through the realm the windows go dark, one after another, and nobody is afraid of it. Somewhere up in the tower a bell turns gently in the wind and makes no sound at all.',
      }, },
    foes: {
      'shadow-wolves': { foeId: 'shadow-wolves', ...look('Dusk Wolf', 'wolves', 'They walk by day now, and do not blink.', { plural: 'Dusk Wolves' }), ...strike(lose('warriors', 1)) },
      'frost-trolls': { foeId: 'frost-trolls', ...look('Moss Troll', 'troll', 'Older than the road, and annoyed by it.', { plural: 'Moss Trolls' }), ...strike(lose('warriors', 2)) },
      mormos: { foeId: 'mormos', ...look('The Pale Hunt', 'hunt', 'The dead who were never allowed to rest.', { plural: 'The Pale Hunt' }), ...strike(lose('spirit', 1)) },
      striga: { foeId: 'striga', ...look('The Ashen Rider', 'rider', 'The king’s herald. He has one message, and it is the sword.', { plural: 'The Ashen Rider', level: 4 }), ...strike(lose('warriors', 2)) },
    },
    companions: Object.fromEntries(friends.map(([id, [name, description]]) => [id, { id, name, artRef: id, description, grantedByQuestId: id }])),
    quests,
    dungeons: { 'drowned-crypt': { id: 'drowned-crypt', name: 'The Drowned Crypt', trait: 'Undead', grid: { cols: 3, rows: 2 }, masterBitmap: 'crypt', spawningQuestId: 'drowned-silver', rooms: ROOMS.map(([r]) => r) } },
    battleDefs,
    cards,
    decks: { dreams: { category: 'quest', cards: Object.keys(cards).map((cardId) => ({ cardId, copies: 1 })), appearance: { backRef: 'bell', template: 'classic', accent: '#8fa3c7' } } },
    resources: {
      images: Object.fromEntries(Object.keys(ART).map((k) => [k, uri(join(here, 'art', `${k}.jpg`), 'image/jpeg')])),
      sounds: { toll: bell('toll', 98, 9, 0.22), hush: bell('hush', 392, 5, 0.07) },
    },
  },
  graph: { entry: 'start', nodes },
}; // prettier-ignore
const out = join(here, 'the-bell-of-hollow-night.json');
writeFileSync(out, JSON.stringify(doc));
rmSync(tmp, { recursive: true });
console.log(`${out}: ${nodes.length} steps, ${(JSON.stringify(doc).length / 1e6).toFixed(1)} MB`);
