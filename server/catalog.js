// Server-side authoritative catalog (actualValue & revealNote stay hidden until REVEAL)
const BOT_ROSTER = [
  { name: 'Lord Kensington', archetype: 'tophat', personality: 'analytical' },
  { name: 'Master Chen', archetype: 'crimson', personality: 'cautious' },
  { name: 'Sheikh Al-Mansoor', archetype: 'keffiyeh', personality: 'aggressive' },
  { name: 'Arthur Pendelton', archetype: 'suspenders', personality: 'bluffer' },
  { name: 'Duchess Vivienne', archetype: 'lady', personality: 'analytical' },
  { name: 'Baron Von Richter', archetype: 'baron', personality: 'aggressive' },
  { name: 'Inspector Moreau', archetype: 'detective', personality: 'cautious' },
];

const ARCHETYPES = [
  'suspenders',
  'tophat',
  'crimson',
  'keffiyeh',
  'lady',
  'baron',
  'detective',
  'banker',
];

const AUCTION_CATALOG = [
  {
    id: 'imperial-star-diamond',
    name: 'The Imperial Star Diamond',
    era: '19th Century • Golconda Cut',
    description: 'A 42-carat ice-blue solitaire diamond mounted in platinum.',
    category: 'diamond',
    startingBid: 800,
    estimatedMin: 1800,
    estimatedMax: 4200,
    actualValue: 3850,
    authenticity: 'genuine',
    revealNote: 'Certified Type IIa Golconda stone with original royal ledger provenance.',
    accentColor: '#38bdf8',
    cluePool: [
      { id: 'c1', text: 'UV fluorescence test shows pure natural Type IIa carbon structure.', reliability: 'high', hintType: 'authenticity' },
      { id: 'c2', text: 'Auction house vault records confirm its 1894 Vienna estate origin.', reliability: 'high', hintType: 'provenance' },
      { id: 'c3', text: 'A private collector in Geneva recently bid $3,600 for a similar cut.', reliability: 'medium', hintType: 'valuation' },
      { id: 'c4', text: 'Microscopic inspection reveals zero synthetic laser-inscribed inclusions.', reliability: 'high', hintType: 'authenticity' },
      { id: 'c5', text: 'Rumors suggest a replica existed—but this clasp is solid platinum.', reliability: 'speculative', hintType: 'provenance' },
      { id: 'c6', text: 'Refractive index matches high-grade blue diamond rather than sapphire.', reliability: 'medium', hintType: 'authenticity' },
    ],
  },
  {
    id: 'ming-cobalt-vase',
    name: 'Ming Cobalt Dragon Vase',
    era: '15th Century • Xuande Mark',
    description: 'Porcelain baluster vase painted in deep cobalt blue with imperial dragons.',
    category: 'vase',
    startingBid: 500,
    estimatedMin: 1200,
    estimatedMax: 3400,
    actualValue: 950,
    authenticity: 'replica',
    revealNote: '19th-century Kangxi revival copy—beautifully glazed, but not true Ming.',
    accentColor: '#60a5fa',
    cluePool: [
      { id: 'v1', text: 'The cobalt pigment lacks the characteristic "heaped and piled" iron spots.', reliability: 'high', hintType: 'authenticity' },
      { id: 'v2', text: 'Base foot-ring shows suspiciously uniform modern kiln sanding.', reliability: 'high', hintType: 'authenticity' },
      { id: 'v3', text: 'A similar revival piece sold at estate auction for around $900.', reliability: 'medium', hintType: 'valuation' },
      { id: 'v4', text: 'The glaze has an authentic aged crazing pattern under 10x loupe.', reliability: 'speculative', hintType: 'authenticity' },
      { id: 'v5', text: 'Provenance papers were signed by an unverified Hong Kong dealer.', reliability: 'medium', hintType: 'provenance' },
      { id: 'v6', text: 'Brushwork on the dragon scales appears slightly rushed.', reliability: 'medium', hintType: 'authenticity' },
    ],
  },
  {
    id: 'faberge-golden-egg',
    name: 'Winter Palace Imperial Egg',
    era: '1908 • St. Petersburg Workshop',
    description: 'Guilloché gold and ruby-enameled egg with miniature clockwork swan.',
    category: 'egg',
    startingBid: 1000,
    estimatedMin: 2200,
    estimatedMax: 4800,
    actualValue: 4600,
    authenticity: 'genuine',
    revealNote: 'Authenticated workmaster hallmark of Henrik Wigström; museum-grade piece.',
    accentColor: '#f59e0b',
    cluePool: [
      { id: 'e1', text: 'Tiny cyrillic hallmark "H.W." stamped inside the gold hinge.', reliability: 'high', hintType: 'authenticity' },
      { id: 'e2', text: 'Internal clockwork chimes cleanly on the quarter-hour.', reliability: 'medium', hintType: 'authenticity' },
      { id: 'e3', text: 'Museum curators estimate genuine workshop eggs above $4,200.', reliability: 'high', hintType: 'valuation' },
      { id: 'e4', text: 'Enamel translucent depth matches pre-1917 imperial guild standards.', reliability: 'high', hintType: 'authenticity' },
      { id: 'e5', text: 'Velvet lining inside the presentation box is slightly worn.', reliability: 'speculative', hintType: 'provenance' },
      { id: 'e6', text: 'Three ruby cabochons test as natural Burmese corundum.', reliability: 'medium', hintType: 'authenticity' },
    ],
  },
  {
    id: 'corsair-brass-compass',
    name: 'Captain Blackthorne’s Compass',
    era: '1718 • Nassau Privateer',
    description: 'Heavy gimballed brass mariner’s compass in a mahogany box.',
    category: 'compass',
    startingBid: 300,
    estimatedMin: 700,
    estimatedMax: 2100,
    actualValue: 1850,
    authenticity: 'restored',
    revealNote: 'Original 1718 housing with a 19th-century replaced needle—highly collectible.',
    accentColor: '#fbbf24',
    cluePool: [
      { id: 'cp1', text: 'Brass patina is genuinely 300 years old, though the glass bezel was replaced.', reliability: 'high', hintType: 'authenticity' },
      { id: 'cp2', text: 'Shipwreck manifest from 1721 lists this exact serial engraving.', reliability: 'high', hintType: 'provenance' },
      { id: 'cp3', text: 'Restored maritime instruments of this rarity fetch $1,600–$2,000.', reliability: 'medium', hintType: 'valuation' },
      { id: 'cp4', text: 'Magnetized needle still holds true north within 2 degrees.', reliability: 'medium', hintType: 'authenticity' },
      { id: 'cp5', text: 'One gimbal screw is Victorian-era thread rather than hand-forged.', reliability: 'high', hintType: 'authenticity' },
      { id: 'cp6', text: 'Maritime museum expressed strong interest prior to tonight’s sale.', reliability: 'speculative', hintType: 'valuation' },
    ],
  },
  {
    id: 'pharaoh-lapis-scarab',
    name: 'Heart Scarab of Seti',
    era: 'c. 1290 BCE • New Kingdom',
    description: 'Carved lapis lazuli and hammered gold-leaf winged funerary scarab.',
    category: 'scarab',
    startingBid: 700,
    estimatedMin: 1500,
    estimatedMax: 3600,
    actualValue: 1100,
    authenticity: 'restored',
    revealNote: 'Ancient stone core, but 60% of the gold bezel is a modern museum-quality repair.',
    accentColor: '#3b82f6',
    cluePool: [
      { id: 'sc1', text: 'XRF scan shows 24k modern gold solder along the lower wing.', reliability: 'high', hintType: 'authenticity' },
      { id: 'sc2', text: 'The lapis lazuli itself contains ancient pyrite flecks from Badakhshan.', reliability: 'high', hintType: 'authenticity' },
      { id: 'sc3', text: 'Heavily restored antiquities typically sell for 40% below pristine estimates.', reliability: 'medium', hintType: 'valuation' },
      { id: 'sc4', text: 'Hieroglyphic cartouche translates accurately to a minor temple scribe.', reliability: 'medium', hintType: 'provenance' },
      { id: 'sc5', text: 'No export stamp prior to 1970 appears in the dossier.', reliability: 'speculative', hintType: 'provenance' },
      { id: 'sc6', text: 'Gold leaf thickness is inconsistent with New Kingdom hammering.', reliability: 'high', hintType: 'authenticity' },
    ],
  },
  {
    id: 'cremona-crimson-violin',
    name: '1715 Cremona Master Violin',
    era: '1715 • Northern Italy',
    description: 'Flame-maple concert violin with deep amber-crimson oil varnish.',
    category: 'violin',
    startingBid: 900,
    estimatedMin: 2000,
    estimatedMax: 4500,
    actualValue: 4100,
    authenticity: 'genuine',
    revealNote: 'Dendrochronology confirms 1698 Alpine spruce top; extraordinary resonance.',
    accentColor: '#ef4444',
    cluePool: [
      { id: 'vl1', text: 'Tree-ring dating places the spruce soundboard harvest at 1698.', reliability: 'high', hintType: 'authenticity' },
      { id: 'vl2', text: 'Original Cremonese oil varnish glows amber under blacklight.', reliability: 'high', hintType: 'authenticity' },
      { id: 'vl3', text: 'Soloist foundation offered $3,900 in private pre-auction talks.', reliability: 'medium', hintType: 'valuation' },
      { id: 'vl4', text: 'Bridge and tailpiece are modern concert fittings, easily reversible.', reliability: 'medium', hintType: 'authenticity' },
      { id: 'vl5', text: 'Purfling corners match classic early-18th-century Italian masterwork.', reliability: 'high', hintType: 'authenticity' },
      { id: 'vl6', text: 'Case contains a 1924 London luthier appraisal receipt.', reliability: 'speculative', hintType: 'provenance' },
    ],
  },
  {
    id: 'centurion-galea-helmet',
    name: 'Imperial Gallic Centurion Helm',
    era: '1st Century CE • Roman Frontier',
    description: 'Bronze-trimmed iron helmet with hinged cheek-guards and crimson crest.',
    category: 'helmet',
    startingBid: 450,
    estimatedMin: 1000,
    estimatedMax: 2800,
    actualValue: 620,
    authenticity: 'replica',
    revealNote: 'Theatrical 1920s operatic prop artificially aged with acid patina.',
    accentColor: '#f97316',
    cluePool: [
      { id: 'hm1', text: 'Metallurgy reveals mild rolled steel rather than bloomery iron.', reliability: 'high', hintType: 'authenticity' },
      { id: 'hm2', text: 'Green verdigris patina wipes slightly powdery—typical of acid aging.', reliability: 'high', hintType: 'authenticity' },
      { id: 'hm3', text: 'Vintage theatrical armor rarely clears $700 at specialist sales.', reliability: 'medium', hintType: 'valuation' },
      { id: 'hm4', text: 'Inside brow shows a stamped "MILANO 1926" prop-house mark.', reliability: 'high', hintType: 'provenance' },
      { id: 'hm5', text: 'Cheek hinges swing smoothly with surprisingly little corrosion.', reliability: 'speculative', hintType: 'authenticity' },
      { id: 'hm6', text: 'Bronze brow-guard is cast rather than hand-repoussé.', reliability: 'medium', hintType: 'authenticity' },
    ],
  },
  {
    id: 'brass-celestial-astrolabe',
    name: 'Al-Andalus Celestial Astrolabe',
    era: '1080 CE • Toledo',
    description: 'Intricately pierced brass planispheric astrolabe with Arabic star-pointers.',
    category: 'astrolabe',
    startingBid: 650,
    estimatedMin: 1600,
    estimatedMax: 3500,
    actualValue: 3250,
    authenticity: 'genuine',
    revealNote: 'Rare surviving 11th-century Toledo instrument with all five latitude plates intact.',
    accentColor: '#eab308',
    cluePool: [
      { id: 'as1', text: 'Kufic script engraving matches known 11th-century Toledo workshops.', reliability: 'high', hintType: 'authenticity' },
      { id: 'as2', text: 'All five original brass tympan latitude plates are present.', reliability: 'high', hintType: 'provenance' },
      { id: 'as3', text: 'Comparable medieval Islamic instruments command $3,000+.', reliability: 'medium', hintType: 'valuation' },
      { id: 'as4', text: 'Star pointers align with 1080 CE precession calculations.', reliability: 'high', hintType: 'authenticity' },
      { id: 'as5', text: 'Suspension shackle shows centuries of natural thumb wear.', reliability: 'medium', hintType: 'authenticity' },
      { id: 'as6', text: 'Slight dent on the rim reduces museum grade only marginally.', reliability: 'speculative', hintType: 'valuation' },
    ],
  },
  {
    id: 'sovereign-emerald-crown',
    name: 'Sovereign’s Emerald Diadem',
    era: '1842 • Royal Coronation',
    description: 'Velvet-lined gold circlet set with step-cut emeralds and pearl finials.',
    category: 'crown',
    startingBid: 1100,
    estimatedMin: 2400,
    estimatedMax: 5200,
    actualValue: 2700,
    authenticity: 'restored',
    revealNote: 'Genuine 18k gold frame, but the center emerald was replaced with tourmaline in 1910.',
    accentColor: '#10b981',
    cluePool: [
      { id: 'cr1', text: 'Center green stone tests as green tourmaline rather than Colombian emerald.', reliability: 'high', hintType: 'authenticity' },
      { id: 'cr2', text: 'Side stones and gold filigree are 100% original 1842 royal jeweler work.', reliability: 'high', hintType: 'authenticity' },
      { id: 'cr3', text: 'Mixed-stone royal pieces usually settle near the lower estimate ($2.5k–$2.9k).', reliability: 'medium', hintType: 'valuation' },
      { id: 'cr4', text: 'Velvet cap inside has been freshly relined in crimson silk.', reliability: 'speculative', hintType: 'provenance' },
      { id: 'cr5', text: 'Pearl finials show natural nacre luster under magnification.', reliability: 'medium', hintType: 'authenticity' },
      { id: 'cr6', text: 'Hallmark confirms 18k gold from a documented European court.', reliability: 'high', hintType: 'provenance' },
    ],
  },
  {
    id: 'versailles-pocket-watch',
    name: 'Breguet Repeater of Versailles',
    era: '1792 • Paris',
    description: 'Open-face gold minute-repeater pocket watch with blued steel hands.',
    category: 'watch',
    startingBid: 600,
    estimatedMin: 1400,
    estimatedMax: 3200,
    actualValue: 2950,
    authenticity: 'genuine',
    revealNote: 'Secret signature visible under raking light; fully functioning chime mechanism.',
    accentColor: '#fcd34d',
    cluePool: [
      { id: 'wt1', text: 'Microscopic secret signature etched at 12 o’clock on the enamel dial.', reliability: 'high', hintType: 'authenticity' },
      { id: 'wt2', text: 'Balance cock and ruby cylinder escapement are completely untouched.', reliability: 'high', hintType: 'authenticity' },
      { id: 'wt3', text: 'Horology collectors routinely pay $2,800–$3,200 for working repeaters.', reliability: 'medium', hintType: 'valuation' },
      { id: 'wt4', text: 'Blued Breguet-style hands show authentic flame-tempering.', reliability: 'medium', hintType: 'authenticity' },
      { id: 'wt5', text: 'Case serial number appears in the 1792 Paris workshop ledger.', reliability: 'high', hintType: 'provenance' },
      { id: 'wt6', text: 'Hairline crack near 4 o’clock is barely visible to the naked eye.', reliability: 'speculative', hintType: 'valuation' },
    ],
  },
  {
    id: 'chalice-of-antioch',
    name: 'Gilded Silver Ceremonial Goblet',
    era: '1640 • Augsburg Guild',
    description: 'Repoussé silver-gilt standing cup chased with acanthus leaves.',
    category: 'goblet',
    startingBid: 400,
    estimatedMin: 900,
    estimatedMax: 2400,
    actualValue: 2150,
    authenticity: 'genuine',
    revealNote: 'Confirmed Augsburg pine-cone hallmark; pristine original gilding.',
    accentColor: '#fbbf24',
    cluePool: [
      { id: 'gb1', text: 'Crisp Augsburg pine-cone town mark stamped beneath the foot.', reliability: 'high', hintType: 'authenticity' },
      { id: 'gb2', text: 'Mercury-gilt interior retains 95% of its original warm luster.', reliability: 'high', hintType: 'authenticity' },
      { id: 'gb3', text: '17th-century German guild silver regularly brings $2,000+.', reliability: 'medium', hintType: 'valuation' },
      { id: 'gb4', text: 'Weight matches historical inventory records from a Bavarian abbey.', reliability: 'medium', hintType: 'provenance' },
      { id: 'gb5', text: 'No modern polishing damage to the crisp repoussé relief.', reliability: 'high', hintType: 'authenticity' },
      { id: 'gb6', text: 'Missing its original fitted leather traveling case.', reliability: 'speculative', hintType: 'valuation' },
    ],
  },
  {
    id: 'jade-temple-idol',
    name: 'Nephrite Jade Guardian Idol',
    era: '1750 • Qianlong Period',
    description: 'Carved mutton-fat nephrite jade guardian figure on a rosewood stand.',
    category: 'idol',
    startingBid: 550,
    estimatedMin: 1300,
    estimatedMax: 3000,
    actualValue: 780,
    authenticity: 'replica',
    revealNote: 'Carved from green serpentine stone in the 1960s, not true nephrite jade.',
    accentColor: '#34d399',
    cluePool: [
      { id: 'id1', text: 'Mohs scratch test on the base indicates softer serpentine (3.5) not nephrite (6.5).', reliability: 'high', hintType: 'authenticity' },
      { id: 'id2', text: 'Rotary tool marks inside the undercut are too uniform for hand carving.', reliability: 'high', hintType: 'authenticity' },
      { id: 'id3', text: 'Mid-century serpentine carvings typically trade under $850.', reliability: 'medium', hintType: 'valuation' },
      { id: 'id4', text: 'Rosewood stand is genuine vintage hardwood, adding modest value.', reliability: 'medium', hintType: 'provenance' },
      { id: 'id5', text: 'Translucent glow under flashlight looks convincingly waxy.', reliability: 'speculative', hintType: 'authenticity' },
      { id: 'id6', text: 'Specific gravity is slightly lower than authentic Qianlong jade.', reliability: 'high', hintType: 'authenticity' },
    ],
  },
];

function selectRoundItems(totalRounds = 10) {
  const shuffled = [...AUCTION_CATALOG].sort(() => Math.random() - 0.5);
  const diamondIdx = shuffled.findIndex((i) => i.id === 'imperial-star-diamond');
  if (diamondIdx > 0) {
    const [diamond] = shuffled.splice(diamondIdx, 1);
    shuffled.unshift(diamond);
  }
  return shuffled.slice(0, totalRounds);
}

function evaluateBotDecision(bot, item, currentBid, highestBidderId, timeLeft, round, totalRounds) {
  if (bot.hasPassed || highestBidderId === bot.id) return { action: 'wait' };

  let perceivedValue = (item.estimatedMin + item.estimatedMax) / 2;
  for (const clue of bot.privateClues) {
    const lower = clue.text.toLowerCase();
    const isNeg =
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
    const isPos =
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
    if (isNeg) perceivedValue *= 1 - weight;
    else if (isPos) perceivedValue *= 1 + weight;
  }

  let maxWillingness = perceivedValue;
  if (bot.personality === 'aggressive') maxWillingness *= 1.15;
  else if (bot.personality === 'analytical') maxWillingness *= 0.96;
  else if (bot.personality === 'cautious') maxWillingness *= 0.82;
  else if (bot.personality === 'bluffer') maxWillingness *= round % 2 === 0 ? 1.18 : 0.78;

  const roundsRemaining = Math.max(1, totalRounds - round + 1);
  const softBudgetCap = Math.min(bot.cash, (bot.cash / roundsRemaining) * 2.4 + 800);
  maxWillingness = Math.min(maxWillingness, softBudgetCap, bot.cash);

  const minIncrement = currentBid >= 2500 ? 200 : 100;
  const nextMinBid = highestBidderId === null ? item.startingBid : currentBid + minIncrement;
  if (nextMinBid > maxWillingness || nextMinBid > bot.cash) {
    return timeLeft < 12 || nextMinBid > maxWillingness * 1.05
      ? { action: 'pass' }
      : { action: 'wait' };
  }

  const urgency = timeLeft <= 5 ? 0.42 : 0.16;
  if (Math.random() > urgency) return { action: 'wait' };

  let chosenBid = nextMinBid;
  if (bot.personality === 'aggressive' && nextMinBid + minIncrement * 2 < maxWillingness * 0.85) {
    chosenBid = nextMinBid + minIncrement;
  }
  chosenBid = Math.round(chosenBid / 50) * 50;
  if (chosenBid > bot.cash) chosenBid = bot.cash;
  if (chosenBid < nextMinBid) return { action: 'pass' };

  return { action: 'bid', amount: chosenBid };
}

module.exports = {
  BOT_ROSTER,
  ARCHETYPES,
  selectRoundItems,
  evaluateBotDecision,
};
