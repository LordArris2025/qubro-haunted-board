import { useEffect, useRef } from 'react';
import { AmbushIcon, ChestIcon, GhostIcon, LadderIcon, TrapIcon, WebIcon } from './icons';

type Props = { onClose: () => void };

export function HowToSheet({ onClose }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="howto-title">
      <div className="sheet">
        <h2 id="howto-title">How to play</h2>
        <p>Everyone gets the same haunted board and the same dice today. Reach tile 64 in as few rolls as you can.</p>
        <ul>
          <li>
            <b>Roll</b> the die and walk. The dice are the same for every player, so the difference is your choices, not luck.
          </li>
          <li>
            <LadderIcon /> <b>Ladders</b> carry you up. <GhostIcon /> <b>Ghost hands</b> drag you down.
          </li>
          <li>
            <b>Ghost-proof charm:</b> when a hand reaches for you and you hold a charm, choose: use it now, or keep it and fight.
          </li>
          <li>
            <ChestIcon /> <b>Treasure chests</b> offer a duel. Win a charm or 2 free steps. Lose and you go back 2 tiles. Or skip the chest.
          </li>
          <li>
            <AmbushIcon /> <b>Ghost ambushes</b> force a duel. Lose and you are dragged back 6 tiles. Chests and ambushes take turns with Duel 1 <b>Graveyard Shoot</b>, Duel 2 <b>Wheel of Souls</b> and Duel 3 <b>S&eacute;ance Candles</b>.
          </li>
          <li>
            <GhostIcon /> A ghost hand starts Duel 4 <b>Grave Grip</b>. Win and you stay; lose and you are dragged down.
          </li>
          <li>
            <WebIcon /> A cobweb starts Duel 5 <b>Cut the Web</b>. Lose and your next roll is halved.
          </li>
          <li>
            <TrapIcon /> A bone trap starts Duel 6 <b>Skull Shuffle</b>. Lose and you fall back 4 tiles.
          </li>
          <li>Fewest rolls ranks first. Ties go to more duels won, then fewer ghost grabs.</li>
          <li>Only your first finish each day is ranked. Play again as a practice run if you like.</li>
          <li>Finish today's board on consecutive days to build a streak. A new board arrives at 00:00 UTC.</li>
          <li>
            A pale flame on the board is the <b>ghost</b> of today's best run. It shows where that player was after each roll, so you can see if you are ahead.
          </li>
          <li>
            <b>Friends:</b> tap Friends so 2 to 5 people can take turns on this device, one roll each, same board. Each player has their own dice. Players are Player 1 to Player 5, each with its own colour and number. The round someone escapes is the last. This is for fun and is not ranked online. Leaving a duel unfinished counts it as lost.
          </li>
        </ul>
        <p className="note">3D slow or distracting? Use the Low-GFX button. Sound can be muted with the speaker button.</p>
        <button ref={ref} className="btn btn-primary" onClick={onClose}>
          Enter the board
        </button>
      </div>
    </div>
  );
}
