// Types for Ann Nguyen's gift stage (stage.js), as APOLLO uses it.

export type StageState = { ready: boolean; tied: boolean; torn: boolean; open: boolean; pulling: boolean };

export type StageGift = {
  size: [number, number]; // only the shape matters: width, height
  radius: number; // corner radius, as a fraction of the width
  art: TexImageSource; // the paper, print side up, stickers and all
  paper?: TexImageSource;
  under: TexImageSource; // what's inside
  back: [number, number, number]; // the paper's plain side, 0-255
  ribbon: null;
  salt: number;
  thick?: number;
};

export type StageCallbacks = {
  onState?: (s: StageState) => void;
  // while tearing: how fast it's going
  onRip?: (r: { rate: number; move: number; wide: number; held: boolean; pressure: number | null }) => void;
  // a torn piece let go, `size` of the gift's width
  onLet?: (l: { size: number }) => void;
  onMend?: () => void;
  onFail?: () => void;
  onArrange?: (...a: unknown[]) => unknown;
  onPick?: (slot: number) => void;
  onLook?: (slot: number | null) => void;
  modeOf: () => "open" | "arrange";
};

export type Stage = {
  replace(gift: StageGift, o?: { wrap?: boolean; label?: string; opened?: boolean; key?: string; slot?: number }): void;
  away(): void;
  paper(art: TexImageSource, back?: [number, number, number]): void;
  book(under: TexImageSource): void;
  untie(): void;
  tear(): void;
  unwrap(): void;
  fresh(): void;
  destroy(): void;
};

export function createStage(container: HTMLElement, box: HTMLElement, cb: StageCallbacks): Stage | null;
