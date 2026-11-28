/** Keyboard bindings. Mouse: aim = position, left = draw/release, right = sword. */
export const KEYS = {
  left: 'A',
  right: 'D',
  jump: 'SPACE',
  dodge: 'SHIFT',
  sword: 'F',
  dhyana: 'Q',
  astra: 'E',
  spare: 'R',
  commandLakshmana: 'C',
  pause: 'ESC',
  mantra: ['W', 'A', 'S', 'D'] as const,
  interact: 'R',
  swapAstra: 'TAB',
};

export const CONTROL_HELP: Array<[string, string]> = [
  ['A / D', 'Move'],
  ['Space', 'Jump'],
  ['Shift', 'Dodge roll'],
  ['Mouse', 'Aim bow'],
  ['Hold / release Left mouse', 'Draw / release arrow'],
  ['Right mouse or F', 'Sword slash'],
  ['Hold Q', 'Dhyana (focus)'],
  ['E', 'Invoke astra (mantra)'],
  ['Tab', 'Switch astra'],
  ['R', 'Spare / interact (when prompted)'],
  ['C', 'Lakshmana: hold / follow'],
  ['Esc', 'Pause'],
];
