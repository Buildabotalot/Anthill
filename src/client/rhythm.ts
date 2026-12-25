// Show the cue a quarter second before the beat. Keep the strongest
// scoring window centered on the instant the rings meet or the worm tightens.
export const rhythmCue=(offset:number)=>offset>=-16&&offset<=4
