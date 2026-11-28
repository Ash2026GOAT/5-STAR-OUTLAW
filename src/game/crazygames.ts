export interface CrazyGamesAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: () => void;
}

interface CrazyGamesSDK {
  game?: {
    gameplayStart?: () => void;
    gameplayStop?: () => void;
  };
  ad?: {
    requestAd?: (type: 'rewarded' | 'midgame', callbacks: CrazyGamesAdCallbacks) => void;
  };
}

interface CrazyGamesWindow extends Window {
  CrazyGames?: {
    SDK?: CrazyGamesSDK;
  };
}

function getSdk(): CrazyGamesSDK | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as CrazyGamesWindow).CrazyGames?.SDK;
}

export function cgGameplayStart(): void {
  try {
    getSdk()?.game?.gameplayStart?.();
  } catch {
    // Ignore SDK errors when running locally or on itch.io
  }
}

export function cgGameplayStop(): void {
  try {
    getSdk()?.game?.gameplayStop?.();
  } catch {
    // Ignore SDK errors when running locally or on itch.io
  }
}

export function cgHasRewardedAdSdk(): boolean {
  try {
    return typeof getSdk()?.ad?.requestAd === 'function';
  } catch {
    return false;
  }
}

export function cgRequestRewardedAd(callbacks: CrazyGamesAdCallbacks): boolean {
  try {
    const requestAd = getSdk()?.ad?.requestAd;
    if (typeof requestAd !== 'function') return false;
    requestAd('rewarded', callbacks);
    return true;
  } catch {
    return false;
  }
}
