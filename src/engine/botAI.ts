import { AuctionItem, Player } from '@/src/types/game';

/**
 * Evaluates a simulated AI bidder's willingness to bid based on their
 * private clues, personality, remaining cash, and current bid price.
 */
export function evaluateBotDecision(
  bot: Player,
  item: AuctionItem,
  currentBid: number,
  highestBidderId: string | null,
  timeLeft: number,
  round: number,
  totalRounds: number
): { action: 'bid'; amount: number } | { action: 'pass' } | { action: 'wait' } {
  if (bot.hasPassed || highestBidderId === bot.id) {
    return { action: 'wait' };
  }

  // Estimate value from private clues
  const midpoint = (item.estimatedMin + item.estimatedMax) / 2;
  let perceivedValue = midpoint;

  for (const clue of bot.privateClues) {
    const lower = clue.text.toLowerCase();
    const isNegative =
      lower.includes('replica') ||
      lower.includes('copy') ||
      lower.includes('lacks') ||
      lower.includes('suspicious') ||
      lower.includes('modern') ||
      lower.includes('serpentine') ||
      lower.includes('mild rolled steel') ||
      lower.includes('acid') ||
      lower.includes('40% below') ||
      lower.includes('tourmaline') ||
      lower.includes('rushed');

    const isPositive =
      lower.includes('pure') ||
      lower.includes('confirm') ||
      lower.includes('hallmark') ||
      lower.includes('authentic') ||
      lower.includes('untouched') ||
      lower.includes('pristine') ||
      lower.includes('original') ||
      lower.includes('matches') ||
      lower.includes('genuine');

    const weight = clue.reliability === 'high' ? 0.22 : clue.reliability === 'medium' ? 0.12 : 0.05;
    if (isNegative) {
      perceivedValue *= 1 - weight;
    } else if (isPositive) {
      perceivedValue *= 1 + weight;
    }
  }

  // Personality multiplier
  let maxWillingness = perceivedValue;
  switch (bot.personality) {
    case 'aggressive':
      maxWillingness *= 1.15;
      break;
    case 'analytical':
      maxWillingness *= 0.96;
      break;
    case 'cautious':
      maxWillingness *= 0.82;
      break;
    case 'bluffer':
      maxWillingness *= round % 2 === 0 ? 1.18 : 0.78;
      break;
  }

  // Reserve some cash for later rounds (scaled to $10,000 bankroll)
  const roundsRemaining = Math.max(1, totalRounds - round + 1);
  const softBudgetCap = Math.min(bot.cash, (bot.cash / roundsRemaining) * 2.4 + 800);
  maxWillingness = Math.min(maxWillingness, softBudgetCap, bot.cash);

  const minIncrement = currentBid >= 2500 ? 200 : 100;
  const nextMinBid = highestBidderId === null ? item.startingBid : currentBid + minIncrement;

  if (nextMinBid > maxWillingness || nextMinBid > bot.cash) {
    if (timeLeft < 12 || nextMinBid > maxWillingness * 1.05) {
      return { action: 'pass' };
    }
    return { action: 'wait' };
  }

  const urgency = timeLeft <= 5 ? 0.42 : 0.16;
  if (Math.random() > urgency) {
    return { action: 'wait' };
  }

  let chosenBid = nextMinBid;
  if (bot.personality === 'aggressive' && nextMinBid + minIncrement * 2 < maxWillingness * 0.85) {
    chosenBid = nextMinBid + minIncrement;
  }

  chosenBid = Math.round(chosenBid / 50) * 50;
  if (chosenBid > bot.cash) chosenBid = bot.cash;
  if (chosenBid < nextMinBid) return { action: 'pass' };

  return { action: 'bid', amount: chosenBid };
}
