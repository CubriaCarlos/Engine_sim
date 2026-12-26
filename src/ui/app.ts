import type { Player } from '../audio/player';
import type { Bench } from '../bench';
import type { Stage } from '../scene/stage';
import type { ViewPreset } from './views';

/** What the panels share. */
export interface App {
  bench: Bench;
  stage: Stage;
  player: Player;
  views: Record<string, ViewPreset>;
  /** Part whose card is open. */
  selected: string | null;
  /** View preset last chosen, until something is taken off by hand. */
  view: string | null;
  select(id: string | null): void;
  /** Lights a part up on the model. */
  point(id: string | null): void;
  show(view: string): void;
  /** Short message over the picture. An empty one clears it. */
  tell(message: string): void;
}
