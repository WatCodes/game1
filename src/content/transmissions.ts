// Ambient flavor lines keyed to lifetime power — the world reacting to you.
// Shown at the foot of the courtyard; the highest passed threshold wins, and its
// lines take turns.
export const TRANSMISSIONS: [number, string[]][] = [
  [0, ['One paw kneads in the dark. A single filament glows.', 'Zeus has gone out. He left the lightning on.', 'The humans left. They forgot to turn everything off.']],
  [1e3, ['The shrine lamps stay lit all night now.', 'A kitten asked what darkness was. Nobody could say.', 'Someone has knitted the altar a hat. It caught fire.']],
  [1e5, ['The colony notices. Nine tails twitch in approval.', 'The mice have formed a union.', 'Slate has scratched “I was here” into the turbine.']],
  [1e7, ['Athens never sleeps. The strays keep shifts.', 'The night shift is mostly naps. Output is up.', 'A pigeon has asked to be connected.']],
  [1e9, ['Every road on the continent runs to your door.', 'The islands signal back: send more sunbeams.', 'A sailor swears the wires purr.']],
  [1e11, ['Kittens are born already knowing the hum.', 'The sea is a little warmer. The fish have complained.', 'Your electricity bill would be a poem.']],
  [1e13, ['The old prides send envoys. You send a rate card.', 'A lion paid in advance. A lion.', 'The city glows so hard the moon feels underdressed.']],
  [1e16, ['Type I. The temple is yours now. Zeus can file a complaint.', 'The whole planet is one warm windowsill.', 'Zeus has filed a complaint. It is under a cat.']],
  [1e19, ['Orbit is scaffolding. The sky has a skyline.', 'In space, no one can hear you ask for dinner.', 'A satellite was knocked off its orbit. On purpose.']],
  [1e22, ['The star dims by design. The astronomers are cats. They approve.', 'Mercury has been moved. It was in the sunbeam.', 'Nine thousand mirrors. Nine thousand cats admiring themselves.']],
  [1e26, ['Type II. The sun is a sunbed.', 'Noon is now whenever you say it is.', 'The star purrs back.']],
  [1e29, ['Black holes spun like wheels. Something purrs at the event horizon.', 'We dropped a toy in. We are still waiting to hear it land.', 'Time runs slower here. Naps run longer.']],
  [1e33, ['The spiral arms light up one by one. Your meter reads on.', 'A new constellation. It is asking to be fed.', 'Someone out there has a dog. We are monitoring it.']],
  [1e36, ['Type III. The galaxy hums at your frequency.', 'There is fur on the Milky Way.', 'Andromeda called. It wants a quote.']],
  [1e39, ['Spacetime pays the standing charge. Nine lives, nine realities.', 'Every box in every universe has a cat in it. We checked.', 'The box was open. The cat was fine. The cat is always fine.']],
];

export function transmissionFor(lifetimePower: number, turn = 0): string {
  let lines = TRANSMISSIONS[0][1];
  for (const [at, set] of TRANSMISSIONS) {
    if (lifetimePower >= at) lines = set;
    else break;
  }
  return lines[turn % lines.length];
}
