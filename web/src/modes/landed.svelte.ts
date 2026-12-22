// The round just finished in the open mode, until the next one is begun. The typing screen owns it and tells it here, for
// the stats opened meanwhile and the footer.

import type { RoundResult } from "./result";

let round = $state.raw<RoundResult | null>(null);
export const landed = () => round;
export const land = (r: RoundResult | null) => {
  round = r;
};
