const ROLL = ['Throw the dice... the house is waiting.', 'Do not leave me here... roll the dice.', 'Are you still there? Throw the dice.'];
const CHOOSE = ['Still there? Make your choice.', 'The house is waiting for your move.'];

/** What the idle ghost says. The same words are shown in the bubble and spoken. */
export function idleLine(phase: string, n: number): string {
  const lines = phase === 'roll' ? ROLL : CHOOSE;
  return lines[n % lines.length] ?? '';
}
