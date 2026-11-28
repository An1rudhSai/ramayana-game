/**
 * All story and character text lives here so it can be reviewed in one place.
 * Tone: simple, slightly formal English. Respectful throughout (see spec §10).
 */

export type Backdrop = 'ashram' | 'forest' | 'dusk' | 'sky' | 'night' | 'vision' | 'deep';
export type FigureKind =
  | 'rama'
  | 'lakshmana'
  | 'sita'
  | 'sage'
  | 'deer'
  | 'ravana'
  | 'mendicant'
  | 'chariot'
  | 'vulture'
  | 'hut'
  | 'rekha'
  | 'maricha';

export interface Figure {
  kind: FigureKind;
  x: number; // 0..1 of screen width
  y?: number; // 0..1 of screen height (default ground)
  flip?: boolean;
  scale?: number;
  silhouette?: boolean;
}

export interface StoryPage {
  backdrop: Backdrop;
  speaker?: string;
  text: string;
  figures?: Figure[];
}

export const STORY = {
  intro: [
    {
      backdrop: 'ashram',
      text: 'Panchavati, on the banks of the Godavari. The tenth year of exile.',
      figures: [{ kind: 'hut', x: 0.72 }, { kind: 'rama', x: 0.3 }, { kind: 'sita', x: 0.42 }, { kind: 'lakshmana', x: 0.18 }],
    },
    {
      backdrop: 'ashram',
      speaker: 'Sita',
      text: 'The tulsi has taken root at last, and the sages say the river will stay gentle this season. We have made a home here, Rama.',
      figures: [{ kind: 'hut', x: 0.72 }, { kind: 'rama', x: 0.3 }, { kind: 'sita', x: 0.42 }],
    },
    {
      backdrop: 'ashram',
      speaker: 'Rama',
      text: 'A home is wherever you are, Sita. Yet the forest has grown uneasy. The sages of the Dandaka ask for our bow.',
      figures: [{ kind: 'hut', x: 0.72 }, { kind: 'rama', x: 0.3 }, { kind: 'sita', x: 0.42 }],
    },
    {
      backdrop: 'ashram',
      speaker: 'Lakshmana',
      text: 'Then let us walk the forest paths this morning, brother. Whatever troubles the sages will find our arrows waiting.',
      figures: [{ kind: 'hut', x: 0.72 }, { kind: 'rama', x: 0.3 }, { kind: 'lakshmana', x: 0.18 }],
    },
  ] as StoryPage[],

  level1End: [
    {
      backdrop: 'dusk',
      text: 'With the yagna safe, the brothers returned to the ashram as evening fell.',
      figures: [{ kind: 'hut', x: 0.72 }, { kind: 'rama', x: 0.3 }, { kind: 'lakshmana', x: 0.18 }, { kind: 'sita', x: 0.5 }],
    },
    {
      backdrop: 'dusk',
      speaker: 'Sita',
      text: 'Rama, look! A deer of pure gold, shining like the morning sun. I have never seen a creature so beautiful.',
      figures: [{ kind: 'hut', x: 0.72 }, { kind: 'rama', x: 0.3 }, { kind: 'sita', x: 0.5 }, { kind: 'deer', x: 0.88 }],
    },
    {
      backdrop: 'dusk',
      speaker: 'Lakshmana',
      text: 'No deer wears gold, brother. I fear this is rakshasa sorcery. Maricha is known for such tricks.',
      figures: [{ kind: 'hut', x: 0.72 }, { kind: 'rama', x: 0.3 }, { kind: 'lakshmana', x: 0.18 }, { kind: 'deer', x: 0.88 }],
    },
    {
      backdrop: 'dusk',
      speaker: 'Rama',
      text: 'If it is real, it shall be a companion for Sita. If it is a demon, it must not roam near the ashram. Lakshmana, guard Sita. Do not leave her side.',
      figures: [{ kind: 'hut', x: 0.72 }, { kind: 'rama', x: 0.3 }, { kind: 'lakshmana', x: 0.18 }, { kind: 'sita', x: 0.5 }],
    },
  ] as StoryPage[],

  agastyaVision: [
    {
      backdrop: 'vision',
      text: 'The forest fell silent. A warm light gathered, and Rama heard the voice of the sage Agastya, who had once gifted him the bow Kodanda.',
      figures: [{ kind: 'sage', x: 0.5, scale: 1.6, silhouette: false }],
    },
    {
      backdrop: 'vision',
      speaker: 'Agastya',
      text: 'Son of Dasharatha, illusion thrives in darkness. Receive the Vayavyastra, the weapon of the wind. Its breath scatters what is false.',
      figures: [{ kind: 'sage', x: 0.5, scale: 1.6 }],
    },
    {
      backdrop: 'vision',
      speaker: 'Agastya',
      text: 'Speak its mantra with a steady heart. The steadier your Dharma, the truer the wind will answer.',
      figures: [{ kind: 'sage', x: 0.5, scale: 1.6 }],
    },
  ] as StoryPage[],

  bossIntro: [
    {
      backdrop: 'deep',
      text: 'In a clearing far from the ashram, the golden deer stopped at last. It turned, and its eyes were not the eyes of a deer.',
      figures: [{ kind: 'rama', x: 0.25 }, { kind: 'deer', x: 0.7, flip: true }],
    },
    {
      backdrop: 'deep',
      speaker: 'Maricha',
      text: 'You have followed well, prince of Ayodhya. But the hunt was never yours.',
      figures: [{ kind: 'rama', x: 0.25 }, { kind: 'maricha', x: 0.7, flip: true }],
    },
  ] as StoryPage[],

  bossDefeat: [
    {
      backdrop: 'deep',
      text: 'The arrow struck true. As the sorcerer fell, he cried out in a voice that was not his own, a voice exactly like Rama\'s:',
      figures: [{ kind: 'rama', x: 0.25 }, { kind: 'maricha', x: 0.7, flip: true }],
    },
    {
      backdrop: 'deep',
      speaker: 'Maricha, in Rama\'s voice',
      text: '"Ha Sita! Ha Lakshmana!"',
      figures: [{ kind: 'rama', x: 0.25 }, { kind: 'maricha', x: 0.7, flip: true }],
    },
    {
      backdrop: 'deep',
      speaker: 'Rama',
      text: 'A trick to draw me far from home, and now a cry to draw Lakshmana from her side. Sita!',
      figures: [{ kind: 'rama', x: 0.25 }],
    },
  ] as StoryPage[],

  ending: [
    {
      backdrop: 'dusk',
      text: 'At the ashram, the cry reached Lakshmana. Sita begged him to go. Torn, he drew a line around the ashram and asked her not to cross it.',
      figures: [{ kind: 'hut', x: 0.72, silhouette: true }, { kind: 'rekha', x: 0.5 }, { kind: 'lakshmana', x: 0.3, silhouette: true }, { kind: 'sita', x: 0.6, silhouette: true }],
    },
    {
      backdrop: 'dusk',
      text: 'A wandering mendicant came to the door asking for alms. Gracious as always, Sita stepped across the line to offer him food.',
      figures: [{ kind: 'hut', x: 0.72, silhouette: true }, { kind: 'rekha', x: 0.5 }, { kind: 'sita', x: 0.42, silhouette: true }, { kind: 'mendicant', x: 0.25, flip: true, silhouette: true }],
    },
    {
      backdrop: 'night',
      text: 'The mendicant was Ravana, king of Lanka. His chariot Pushpaka rose into the sky with Sita aboard. Jatayu, the old vulture king, flew to stop him.',
      figures: [{ kind: 'chariot', x: 0.62, y: 0.35, silhouette: true }, { kind: 'vulture', x: 0.3, y: 0.3, silhouette: true }],
    },
    {
      backdrop: 'night',
      text: 'Rama and Lakshmana returned to an empty ashram. The garden stood untended. The lamp had gone out.',
      figures: [{ kind: 'hut', x: 0.72, silhouette: true }, { kind: 'rama', x: 0.3, silhouette: true }, { kind: 'lakshmana', x: 0.18, silhouette: true }],
    },
    {
      backdrop: 'night',
      text: 'The search for Sita begins…',
      figures: [{ kind: 'rama', x: 0.3, silhouette: true }, { kind: 'lakshmana', x: 0.18, silhouette: true }],
    },
  ] as StoryPage[],
};

export const TUTORIAL = {
  move: 'A / D to move · Space to jump',
  draw: 'Hold Left Mouse to draw Kodanda · release to loose an arrow',
  aim: 'Aim with the mouse. A fuller draw flies faster and strikes harder.',
  perfect: 'Release the instant the draw completes for a golden arrow',
  perfectDone: 'A perfect release. The arrow pierces and strikes +50%.',
  weakPoint: 'The faint glow marks a weak point: 2× damage',
  sword: 'Right Mouse or F for a sword slash when enemies are close',
  dodge: 'Shift to dodge roll · you cannot be hurt as you begin the roll',
  dhyana: 'Hold Q for Dhyana · the world slows while you aim',
  spare: 'A yielding enemy kneels. Press R to spare them. Mercy strengthens Dharma.',
  astra: 'Your Tapas is full. Press E to invoke the Agneyastra',
  mantra: 'Press the key shown on each syllable as it reaches the ring',
  lakshmana: 'C: ask Lakshmana to hold here or follow',
  vayavya: 'Vayavyastra learned · Tab to switch astras · it dispels illusions',
  illusion: 'Shadows of illusion can only be harmed during Dhyana (Q) or by the wind astra',
  footprints: 'Follow the golden footprints. False deer leave none.',
  checkpoint: 'Checkpoint reached',
};

export const LINES = {
  lakshmana: {
    start: 'I am with you, brother.',
    hold: 'I will hold this ground.',
    follow: 'Lead on. I follow.',
    lowDharma: 'Brother… that was not like you. Let us walk gently.',
    highDharma: 'The forest itself seems to bless your arrows.',
    sagesSaved: 'The sages are safe. Well done, brother.',
    enemySpared: 'You show mercy even here. That is the Rama I know.',
    kneel: 'Forgive me… give me a moment.',
    rise: 'I am well again. Let us continue.',
    deerWarning: 'Be wary of that deer, brother.',
    hurt: 'Rama, your side!',
  },
  rama: {
    spared: 'Go. Let the forest be your teacher now.',
    sageBlessing: 'I am grateful, revered ones.',
    perfectFirst: 'Kodanda sings.',
    illusion: 'Nothing but shadow.',
    vayavyaGained: 'The wind answers.',
    deer: 'Stay, gentle creature.',
    dhyana: 'Breathe. See clearly.',
  },
  sages: {
    plea: 'Rama! The rakshasas come to defile the yagna!',
    thanks: 'The fire is unbroken. Our blessings go with you, son of Dasharatha.',
    blessing: 'Receive the strength of the forest, Rama.',
    hurt: 'Ah!',
    midwave: 'Hold them, great archer! Only a little longer!',
  },
  child: {
    plea: 'Kind sir, my goat Ganga ran into the woods toward the high rocks. Will you find her?',
    waiting: 'Please… she is very small.',
    thanks: 'Ganga! You found her! Thank you, thank you, Prince Rama!',
  },
  rakshasa: {
    surrender: 'Spare me, Lord!',
    fleeing: 'Mercy… mercy…',
    returned: 'You spared me once. An ambush waits ahead: archers in the high trees. Go carefully.',
    attack: 'Flesh for the night!',
  },
  spareReward: 'A former foe repays your mercy.',
  maricha: {
    phase2: 'Which of us is real, prince? Your eyes cannot tell you.',
    phase3: 'Enough games. Face Maricha!',
    stagger: 'Argh!',
  },
  dharmaHigh: 'Dharma burns bright. Tapas gathers faster; the sages will bless you.',
  dharmaLow: 'Dharma dims. The mantra will be harder to hold.',
};

export const RESULTS = {
  title: 'The Forest Remembers',
  labels: {
    time: 'Time',
    accuracy: 'Accuracy',
    perfects: 'Perfect releases',
    spared: 'Enemies spared',
    dharma: 'Final Dharma',
  },
  thanks: 'Thank you for playing this chapter of Rama: Path of Dharma.',
};
