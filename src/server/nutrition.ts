export interface DietaryPreferences {
  dietaryHalal: boolean;
  dietaryKosher: boolean;
  dietaryVegan: boolean;
  intoleranceLactose: boolean;
  intoleranceGluten: boolean;
}

export interface DailyTargets {
  proteinG: number;
  baseCarbsG: number;
  trainingCarbBonusG: number;
  carbsG: number;
  fatsG: number;
  fatsMinG: number;
  fatsMaxG: number;
  calories: number;
  mealDistribution: {
    breakfast: { minProteinG: number; carbsG: number; fatsG: number };
    lunch: { proteinG: number; carbsG: number; fatsG: number };
    dinner: { proteinG: number; carbsG: number; fatsG: number };
  };
}

export function computeDailyTargets(
  weightKg: number,
  lipidsRatio: number,
  isTrainingDay: boolean
): DailyTargets {
  const safeWeight = Math.max(35, Math.min(250, weightKg || 70));
  const safeLipidsRatio = Math.min(1.5, Math.max(1.0, lipidsRatio || 1.2));

  const proteinG = Math.round(safeWeight * 2);
  const baseCarbsG = Math.round(safeWeight * 2.5);
  const trainingCarbBonusG = isTrainingDay ? 25 : 0;
  const carbsG = baseCarbsG + trainingCarbBonusG;
  const fatsG = Math.round(safeWeight * safeLipidsRatio);
  const fatsMinG = Math.round(safeWeight * 1.0);
  const fatsMaxG = Math.round(safeWeight * 1.5);
  const calories = Math.round(proteinG * 4 + carbsG * 4 + fatsG * 9);

  // Petit-déjeuner >= 30 g protéines. Glucides répartis avec portion plus importante au dîner.
  const breakfastProtein = Math.max(30, Math.round(proteinG * 0.25));
  const remainingProtein = Math.max(0, proteinG - breakfastProtein);
  const lunchProtein = Math.round(remainingProtein * 0.52);
  const dinnerProtein = Math.max(0, remainingProtein - lunchProtein);

  const breakfastCarbs = Math.round(baseCarbsG * 0.22);
  const lunchCarbs = Math.round(baseCarbsG * 0.30);
  const dinnerCarbs = Math.max(0, baseCarbsG - breakfastCarbs - lunchCarbs);

  const breakfastFats = Math.round(fatsG * 0.30);
  const lunchFats = Math.round(fatsG * 0.35);
  const dinnerFats = Math.max(0, fatsG - breakfastFats - lunchFats);

  return {
    proteinG,
    baseCarbsG,
    trainingCarbBonusG,
    carbsG,
    fatsG,
    fatsMinG,
    fatsMaxG,
    calories,
    mealDistribution: {
      breakfast: {
        minProteinG: breakfastProtein,
        carbsG: breakfastCarbs,
        fatsG: breakfastFats,
      },
      lunch: {
        proteinG: lunchProtein,
        carbsG: lunchCarbs,
        fatsG: lunchFats,
      },
      dinner: {
        proteinG: dinnerProtein,
        carbsG: dinnerCarbs,
        fatsG: dinnerFats,
      },
    },
  };
}

export const GLASS_VOLUME_ML = 250;

export function computeHydrationTarget(
  weightKg: number,
  isTrainingDay: boolean
) {
  const safeWeight = Math.max(35, Math.min(250, weightKg || 70));
  const baseMl = Math.round((safeWeight * 35) / 50) * 50;
  const trainingBonusMl = isTrainingDay ? 500 : 0;
  const targetMl = Math.max(1500, Math.min(5500, baseMl + trainingBonusMl));
  const targetGlasses = Math.max(1, Math.ceil(targetMl / GLASS_VOLUME_ML));

  return {
    weightKgUsed: Math.round(safeWeight * 10) / 10,
    glassVolumeMl: GLASS_VOLUME_ML,
    trainingBonusMl,
    targetMl,
    targetGlasses,
  };
}

export interface SuggestionItem {
  id: string;
  title: string;
  description: string;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  tags: string[];
}

export function getBreakfastCombos(prefs: DietaryPreferences): SuggestionItem[] {
  const all: Array<SuggestionItem & { requiresNonVegan?: boolean; containsDairy?: boolean; containsGluten?: boolean; requiresPorkFreeOnly?: boolean }> = [
    {
      id: 'bf-eggs-skyr',
      title: '3 œufs brouillés + 150 g de skyr + flocons d’avoine',
      description: '3 œufs entiers (19 g prot.), 150 g de skyr nature (15 g prot.), 40 g de flocons d’avoine et myrtilles.',
      proteinG: 36,
      carbsG: 34,
      fatsG: 16,
      tags: ['Classique', 'Riche en leucine'],
      requiresNonVegan: true,
      containsDairy: true,
    },
    {
      id: 'bf-eggs-buckwheat',
      title: 'Omelette 3 œufs + 80 g de saumon fumé + pain sarrasin',
      description: '3 œufs + 80 g de truite/saumon fumé, 2 tranches de pain 100 % sarrasin et avocat (1 phalange).',
      proteinG: 35,
      carbsG: 28,
      fatsG: 22,
      tags: ['Sans lactose', 'Sans gluten'],
      requiresNonVegan: true,
    },
    {
      id: 'bf-turkey-quinoa',
      title: 'Blanc de dinde grillé (120 g) + galettes de riz + œuf mollet',
      description: '120 g de blanc de dinde certifié + 1 œuf mollet + 2 galettes de riz complet + tomate.',
      proteinG: 34,
      carbsG: 26,
      fatsG: 8,
      tags: ['Sans lactose', 'Sans gluten', 'Salé'],
      requiresNonVegan: true,
    },
    {
      id: 'bf-vegan-tofu',
      title: 'Tofu soyeux/ferme brouillé (200 g) + edamame + sarrasin',
      description: '200 g de tofu ferme aux herbes + 80 g d’edamame décortiqués + 40 g de flocons de sarrasin.',
      proteinG: 34,
      carbsG: 30,
      fatsG: 16,
      tags: ['Végan', 'Sans lactose', 'Sans gluten'],
    },
    {
      id: 'bf-vegan-shake',
      title: 'Porridge sans gluten + isolat pois/riz (35 g) + beurre de cacahuète',
      description: '50 g de flocons de riz/avoine sans gluten, 35 g de protéine végétale et 1 c. à café de beurre de cacahuète.',
      proteinG: 32,
      carbsG: 42,
      fatsG: 10,
      tags: ['Végan', 'Sans lactose', 'Sans gluten'],
    },
    {
      id: 'bf-whey-oats',
      title: 'Bowl protéiné Whey Isolate + avoine + fruits rouges',
      description: '35 g de Whey Isolate + 50 g d’avoine + 100 g de fruits rouges + 10 g d’amandes.',
      proteinG: 33,
      carbsG: 40,
      fatsG: 9,
      tags: ['Rapide', 'Faible lactose'],
      requiresNonVegan: true,
    },
  ];

  return all
    .filter((item) => {
      if (prefs.dietaryVegan && item.requiresNonVegan) return false;
      if (prefs.intoleranceLactose && item.containsDairy) return false;
      if (prefs.intoleranceGluten && item.containsGluten) return false;
      return true;
    })
    .map(({ requiresNonVegan: _a, containsDairy: _b, containsGluten: _c, ...rest }) => rest);
}

export function getProteinSnacksAndSupplements(prefs: DietaryPreferences): SuggestionItem[] {
  const items: Array<
    SuggestionItem & {
      requiresNonVegan?: boolean;
      containsDairy?: boolean;
      containsLactose?: boolean;
      containsGluten?: boolean;
    }
  > = [
    {
      id: 'sup-whey-classic',
      title: 'Shaker de Whey classique (1 dose · 30 g)',
      description: 'Assimilation rapide, idéale après l’entraînement ou pour combler un déficit protéique.',
      proteinG: 24,
      carbsG: 2,
      fatsG: 1.5,
      tags: ['Shaker', 'Complément', 'Rapide'],
      requiresNonVegan: true,
      containsDairy: true,
      containsLactose: true,
    },
    {
      id: 'sup-whey-isolate',
      title: 'Shaker de Whey Isolate (1 dose · 30 g)',
      description: 'Très pauvre en lactose, adaptée aux personnes intolérantes au lactose ou sensibles aux produits laitiers.',
      proteinG: 27,
      carbsG: 1,
      fatsG: 0.5,
      tags: ['Shaker', 'Spécial sans lactose', 'Haute pureté'],
      requiresNonVegan: true,
    },
    {
      id: 'sup-plant-isolate',
      title: 'Shaker d’isolat végétal pois/riz (1 dose · 30 g)',
      description: 'Alternative 100 % végétale sans lactose ni gluten, idéale pour matcher votre ration protéique.',
      proteinG: 25,
      carbsG: 2,
      fatsG: 1,
      tags: ['Shaker', 'Végan', 'Sans lactose', 'Sans gluten'],
    },
    {
      id: 'sup-clear-whey',
      title: 'Shaker Clear Whey (1 dose · 25 g)',
      description: 'Texture légère et rafraîchissante type jus de fruit, très pauvre en lactose.',
      proteinG: 21,
      carbsG: 1,
      fatsG: 0,
      tags: ['Shaker', 'Léger', 'Faible lactose'],
      requiresNonVegan: true,
    },
    {
      id: 'sup-eaa',
      title: 'Acides aminés essentiels (EAA · 12 g)',
      description: 'Soutien direct de la synthèse protéique, 100 % végétal par fermentation, zéro lactose ni gluten.',
      proteinG: 10,
      carbsG: 0,
      fatsG: 0,
      tags: ['Végan', 'Sans lactose', 'Sans gluten'],
    },
    {
      id: 'sup-protein-yogurt',
      title: 'Yaourt ou fromage blanc protéiné (200 g)',
      description: 'Source lente de caséine et de protéines laitières, très rassasiante en collation.',
      proteinG: 20,
      carbsG: 8,
      fatsG: 1,
      tags: ['Frais', 'Satiété'],
      requiresNonVegan: true,
      containsDairy: true,
      containsLactose: true,
    },
    {
      id: 'sup-protein-drink',
      title: 'Boisson protéinée prête à boire (330 ml)',
      description: prefs.dietaryVegan || prefs.intoleranceLactose
        ? 'Boisson végétale enrichie (pois/soja) sans lactose ni gluten.'
        : 'Format nomade prêt à consommer, environ 25 g de protéines.',
      proteinG: 25,
      carbsG: 4,
      fatsG: 2,
      tags: ['Nomade', 'Sans gluten'],
    },
    {
      id: 'sup-peanut-butter',
      title: 'Beurre de cacahuète (1 cuillère à café · 10 g)',
      description: 'Apport gourmand en lipides de qualité et protéines végétales (1 petite phalange de pouce).',
      proteinG: 3,
      carbsG: 2,
      fatsG: 5,
      tags: ['Végan', 'Sans lactose', 'Sans gluten'],
    },
    {
      id: 'nat-eggs',
      title: '2 œufs durs + tomates cerises',
      description: 'Aliment brut naturellement complet, facile à préparer à l’avance.',
      proteinG: 13,
      carbsG: 2,
      fatsG: 10,
      tags: ['Aliment brut', 'Sans gluten', 'Sans lactose'],
      requiresNonVegan: true,
    },
    {
      id: 'nat-edamame',
      title: 'Edamame vapeur au sel marin (150 g)',
      description: 'Fèves de soja entières riches en protéines végétales et fibres.',
      proteinG: 17,
      carbsG: 10,
      fatsG: 7,
      tags: ['Végan', 'Sans lactose', 'Sans gluten'],
    },
    {
      id: 'nat-chicken',
      title: 'Aiguillettes de poulet / dinde (100 g)',
      description: 'Portion équivalente à une demi-paume, quasi sans lipides.',
      proteinG: 23,
      carbsG: 0,
      fatsG: 1.5,
      tags: ['Aliment brut', 'Sans lactose', 'Sans gluten'],
      requiresNonVegan: true,
    },
  ];

  return items
    .filter((item) => {
      if (prefs.dietaryVegan && item.requiresNonVegan) return false;
      if (prefs.intoleranceLactose && item.containsLactose) return false;
      if (prefs.intoleranceGluten && item.containsGluten) return false;
      return true;
    })
    .map(
      ({
        requiresNonVegan: _a,
        containsDairy: _b,
        containsLactose: _c,
        containsGluten: _d,
        ...rest
      }) => rest
    );
}

export function getTrainingCarbBoosters(prefs: DietaryPreferences): SuggestionItem[] {
  const all: Array<SuggestionItem & { containsGluten?: boolean }> = [
    {
      id: 'carb-banana',
      title: '1 grande banane mûre + 2 dattes Medjool',
      description: 'Apport rapide de 28 g de glucides digestes avant ou après la séance.',
      proteinG: 1.5,
      carbsG: 28,
      fatsG: 0.4,
      tags: ['Fruit', 'Sans gluten', 'Végan'],
    },
    {
      id: 'carb-rice-cream',
      title: 'Crème de riz (35 g poids sec) à l’eau ou boisson végétale',
      description: '28 g de glucides complexes ultra-digestes, zéro gluten, zéro lactose.',
      proteinG: 2.5,
      carbsG: 28,
      fatsG: 0.3,
      tags: ['Digeste', 'Sans gluten', 'Végan'],
    },
    {
      id: 'carb-rice-cakes',
      title: '3 galettes de riz complet + 1 c. à café de miel ou sirop d’érable',
      description: 'Environ 25 g de glucides simples et complexes faciles à transporter.',
      proteinG: 2,
      carbsG: 25,
      fatsG: 0.6,
      tags: ['Pratique', 'Sans gluten'],
    },
    {
      id: 'carb-applesauce',
      title: '2 compotes de pommes sans sucre ajouté + 25 g de raisins secs',
      description: '26 g de glucides légers, parfaits 30 min avant l’effort.',
      proteinG: 0.5,
      carbsG: 26,
      fatsG: 0.2,
      tags: ['Fruits', 'Végan', 'Sans gluten'],
    },
  ];

  return all
    .filter((item) => !(prefs.intoleranceGluten && item.containsGluten))
    .map(({ containsGluten: _g, ...rest }) => rest);
}

export function getNextMealSuggestion(
  remainingProtein: number,
  remainingCarbs: number,
  remainingFats: number,
  isDinnerNext: boolean,
  hasProteinCarryover: boolean,
  carryoverGrams: number,
  prefs: DietaryPreferences
): string {
  const proteinSource = prefs.dietaryVegan
    ? '200 g de tofu ferme ou tempeh (1 paume pleine)'
    : prefs.dietaryHalal || prefs.dietaryKosher
    ? '160 g de blanc de poulet certifié ou pavé de saumon (1 paume)'
    : '160 g de blanc de poulet, poisson blanc ou filet maigre (1 paume)';

  const carbPortion = isDinnerNext
    ? prefs.intoleranceGluten
      ? '1,5 poing fermé de riz basmati, quinoa ou patate douce (portion principale du soir)'
      : '1,5 poing fermé de riz basmati, patate douce ou pâtes complètes'
    : '1 poing fermé de riz complet, quinoa ou lentilles';

  const fatPortion = remainingFats > 12
    ? '1 phalange de pouce d’huile d’olive ou d’avocat'
    : 'cuisson légère sans ajout important de matières grasses';

  if (hasProteinCarryover || remainingProtein >= 40) {
    const extra = carryoverGrams > 0 ? ` (+${Math.round(carryoverGrams)} g de report protéique)` : '';
    return `Priorité protéines${extra} : composez votre prochain repas avec ${proteinSource}, accompagné d’une main ouverte en étoile de légumes verts, ${carbPortion}, et ${fatPortion}.`;
  }

  return `Équilibre optimal : associez ${proteinSource}, ${carbPortion}, une large main en étoile de crudités/légumes et ${fatPortion}.`;
}

export interface HandEducationProfileInput {
  weightKg: number;
  heightCm?: number | null;
  waistCm?: number | null;
  activityLevel?: string | null;
  sportFrequency?: string | null;
  personalGoal?: string | null;
  lipidsRatio: number;
  isTrainingDay: boolean;
  prefs: DietaryPreferences;
  calibratedGrams?: Partial<Record<'protein' | 'carbs' | 'veggies' | 'fats', number>>;
}

export interface HandEducationCard {
  category: 'protein' | 'carbs' | 'veggies' | 'fats';
  macroLabel: string;
  gestureName: string;
  portionCountLabel: string;
  portionGramsRef: number;
  isCalibrated: boolean;
  whyThisPortion: string;
  foodExamples: string;
}

export interface HandEducationResult {
  profileSummary: string;
  goalInsight: string;
  cards: HandEducationCard[];
  keyTakeaways: string[];
  calibratedCategoriesCount: number;
}

const GOAL_LABELS: Record<string, string> = {
  fat_loss: 'Perte de masse grasse',
  maintenance: 'Équilibre & maintien',
  muscle_gain: 'Prise de masse musculaire',
  performance: 'Performance sportive',
};

const ACTIVITY_LABELS: Record<string, string> = {
  sedentary: 'activité quotidienne sédentaire',
  light: 'activité légèrement active',
  moderate: 'activité modérée',
  active: 'activité soutenue',
  athlete: 'rythme athlétique',
};

function formatFrenchPortions(value: number, singular: string, plural: string): string {
  const rounded = Math.round(value * 2) / 2;
  const formatted = rounded % 1 === 0 ? String(rounded) : rounded.toFixed(1).replace('.', ',');
  return `${formatted} ${rounded <= 1 ? singular : plural} / jour`;
}

export function getHandPortionEducation(
  input: HandEducationProfileInput,
  targets: DailyTargets
): HandEducationResult {
  const safeWeight = Math.max(35, Math.min(250, input.weightKg || 70));
  const goalKey = input.personalGoal || 'maintenance';
  const goalLabel = GOAL_LABELS[goalKey] || 'Équilibre & maintien';
  const activityLabel = ACTIVITY_LABELS[input.activityLevel || 'moderate'] || 'activité modérée';
  const sportFreq = input.sportFrequency || '3-4';

  const cal = input.calibratedGrams || {};
  const proteinRef = cal.protein && cal.protein > 0 ? Math.round(cal.protein) : 32;
  const carbsRef = cal.carbs && cal.carbs > 0 ? Math.round(cal.carbs) : 42;
  const veggiesRef = cal.veggies && cal.veggies > 0 ? Math.round(cal.veggies) : 200;
  const fatsRef = cal.fats && cal.fats > 0 ? Math.round(cal.fats) : 12;

  const proteinPortions = Math.max(2, targets.proteinG / proteinRef);
  const carbsPortions = Math.max(1.5, targets.carbsG / carbsRef);
  const fatsPortions = Math.max(2, targets.fatsG / fatsRef);
  const veggiesCount = goalKey === 'fat_loss' ? 3 : 2;

  const calibratedCategoriesCount = ['protein', 'carbs', 'veggies', 'fats'].filter(
    (k) => Boolean(cal[k as keyof typeof cal])
  ).length;

  const heightStr = input.heightCm ? ` · ${Math.round(input.heightCm)} cm` : '';
  const profileSummary = `Profil de ${Math.round(safeWeight)} kg${heightStr} (${activityLabel}, ${sportFreq} séances/sem.) · Objectif : ${goalLabel}.`;

  let goalInsight =
    'La méthode CHIRONUTRITION adapte la taille des portions à l’échelle de votre main : inutile de tout peser, votre main sert d’étalon visuel constant.';
  if (goalKey === 'fat_loss') {
    goalInsight =
      'En perte de masse grasse, vos 2 g/kg de protéines protègent la masse musculaire tandis que les légumes en main ouverte en étoile maximisent la satiété sans excès calorique.';
  } else if (goalKey === 'muscle_gain') {
    goalInsight =
      'En prise de masse, répartir vos paumes de protéines dès le petit-déjeuner (≥ 30 g) et vos poings de glucides autour du dîner et du sport soutient la récupération musculaire.';
  } else if (goalKey === 'performance') {
    goalInsight =
      'Pour la performance sportive, vos poings de glucides alimentent le glycogène musculaire — avec un bonus de +20 à 30 g (~0,5 poing) les jours d’entraînement.';
  }

  const proteinExamples = input.prefs.dietaryVegan
    ? 'Exemples (1 paume) : 180–200 g de tofu ferme, tempeh ou seitan (sans gluten : tofu/edamame).'
    : input.prefs.dietaryHalal || input.prefs.dietaryKosher
    ? 'Exemples (1 paume) : 150 g de blanc de poulet ou dinde certifié, pavé de saumon ou steak maigre.'
    : 'Exemples (1 paume) : 150 g de steak, blanc de poulet, filet de poisson ou 3 œufs + skyr.';

  const carbsExamples = input.prefs.intoleranceGluten
    ? 'Exemples (1 poing sans gluten) : 1 bol de riz basmati cuit, quinoa, sarrasin ou patate douce.'
    : 'Exemples (1 poing) : 1 bol de riz basmati, pâtes complètes, quinoa ou pommes de terre.';

  const veggiesExamples =
    'Exemples (1 main en étoile) : salade composée, haricots verts, brocolis, courgettes ou crudités variées.';

  const fatsExamples = input.prefs.intoleranceLactose || input.prefs.dietaryVegan
    ? 'Exemples (1 phalange) : 1 demi-tasse à café transparente d’huile d’olive/colza ou 10–12 g d’oléagineux.'
    : 'Exemples (1 phalange) : une noisette de beurre (taille d’une grosse noix) ou 1 demi-tasse à café d’huile d’olive.';

  const cards: HandEducationCard[] = [
    {
      category: 'protein',
      macroLabel: 'Protéines (2 g/kg)',
      gestureName: 'Main à plat, doigts serrés (du poignet aux pointes)',
      portionCountLabel: formatFrenchPortions(proteinPortions, 'paume', 'paumes'),
      portionGramsRef: proteinRef,
      isCalibrated: Boolean(cal.protein),
      whyThisPortion: `Pour ${targets.proteinG} g/jour, comptez environ ${formatFrenchPortions(proteinPortions, 'paume', 'paumes')} (${proteinRef} g de protéines nettes/paume). Commencez par au moins 1 paume (≥ 30 g) dès le petit-déjeuner.`,
      foodExamples: proteinExamples,
    },
    {
      category: 'carbs',
      macroLabel: 'Glucides (2,5 g/kg)',
      gestureName: 'Poing fermé posé sur l’éminence hypothénar',
      portionCountLabel: formatFrenchPortions(carbsPortions, 'poing', 'poings'),
      portionGramsRef: carbsRef,
      isCalibrated: Boolean(cal.carbs),
      whyThisPortion: input.isTrainingDay
        ? `Vos ${targets.carbsG} g incluent +25 g jour d’entraînement (~0,5 poing supplémentaire en fruits, crème ou galettes de riz). Gardez la plus grande portion au dîner.`
        : `Pour ${targets.carbsG} g/jour (${carbsRef} g/poing), répartissez en portion légère au petit-déjeuner (${targets.mealDistribution.breakfast.carbsG} g), modérée au déjeuner (${targets.mealDistribution.lunch.carbsG} g) et principale au dîner (${targets.mealDistribution.dinner.carbsG} g).`,
      foodExamples: carbsExamples,
    },
    {
      category: 'veggies',
      macroLabel: 'Légumes & crudités',
      gestureName: 'Main ouverte à plat, doigts écartés en étoile',
      portionCountLabel: `${veggiesCount} à ${veggiesCount + 1} mains / jour`,
      portionGramsRef: veggiesRef,
      isCalibrated: Boolean(cal.veggies),
      whyThisPortion:
        goalKey === 'fat_loss'
          ? `Avec votre objectif de perte de masse grasse, visez au moins 1 grande main en étoile (~${veggiesRef} g) au déjeuner et au dîner pour renforcer la satiété et l’apport en fibres.`
          : `Visez au minimum 1 main en étoile (~${veggiesRef} g) sur chacun des deux repas principaux pour l’équilibre acido-basique, les micronutriments et la digestion.`,
      foodExamples: veggiesExamples,
    },
    {
      category: 'fats',
      macroLabel: `Lipides (${input.lipidsRatio.toFixed(1)} g/kg)`,
      gestureName: 'Première phalange du pouce',
      portionCountLabel: formatFrenchPortions(fatsPortions, 'phalange', 'phalanges'),
      portionGramsRef: fatsRef,
      isCalibrated: Boolean(cal.fats),
      whyThisPortion: `Réglé sur ${input.lipidsRatio.toFixed(1)} g/kg (${targets.fatsG} g/jour, soit ~${fatsRef} g/phalange), ce repère évite les excès invisibles d’huile ou de beurre tout en couvrant vos besoins hormonaux.`,
      foodExamples: fatsExamples,
    },
  ];

  const keyTakeaways: string[] = [
    `Votre main est proportionnelle à votre gabarit (${Math.round(safeWeight)} kg) : une paume correspond à un steak ou blanc de poulet adapté à votre morphologie, et la phalange du pouce dose vos lipides ajoutés.`,
    `Sur vos ${targets.calories} kcal estimées, la régularité prime sur la pesée au gramme : utilisez les photos de repas pour vérifier l’équilibre sans contrainte.`,
    calibratedCategoriesCount < 4
      ? `Vous avez calibré ${calibratedCategoriesCount} repère(s) sur 4 dans Scan Main : photographiez vos 4 gestes pour personnaliser encore plus finement ces équivalences en grammes.`
      : 'Vos 4 repères de la main sont calibrés : les équivalences ci-dessus utilisent vos mesures personnelles validées.',
  ];

  return {
    profileSummary,
    goalInsight,
    cards,
    keyTakeaways,
    calibratedCategoriesCount,
  };
}

export interface ProteinDeficitSnackPlan {
  missingProteinG: number;
  reason: string;
  primaryRecommendation: SuggestionItem & { doseLabel: string };
  alternatives: SuggestionItem[];
}

export function getProteinDeficitSnackRecommendation(
  remainingProteinG: number,
  prefs: DietaryPreferences
): ProteinDeficitSnackPlan | null {
  const missingProteinG = Math.round(remainingProteinG);
  if (missingProteinG < 5) {
    return null;
  }

  const catalog = getProteinSnacksAndSupplements(prefs);
  if (catalog.length === 0) {
    return null;
  }

  // Prioriser la source optimale selon les intolérances et préférences du profil
  let preferredId = 'sup-whey-classic';
  let reason =
    'Un shaker de Whey classique permet d’atteindre rapidement votre ration protéique quotidienne avec très peu de glucides et de lipides.';

  if (prefs.dietaryVegan) {
    preferredId = 'sup-plant-isolate';
    reason =
      'Adapté à votre profil végan : cet isolat de protéines végétales (pois/riz) comble votre déficit sans lactose ni produit animal.';
  } else if (prefs.intoleranceLactose) {
    preferredId = 'sup-whey-isolate';
    reason =
      'Adapté à votre intolérance au lactose : la Whey Isolate est ultra-filtrée (quasiment sans lactose) pour une digestion confortable.';
  }

  const basePrimary =
    catalog.find((item) => item.id === preferredId) ?? catalog[0];

  // Calcul du dosage pour matcher au plus près le déficit du jour (1, 1.5 ou 2 doses max)
  let multiplier = 1;
  if (missingProteinG >= basePrimary.proteinG * 1.7) {
    multiplier = 2;
  } else if (missingProteinG >= basePrimary.proteinG * 1.25) {
    multiplier = 1.5;
  }

  const doseLabel =
    multiplier === 1
      ? '1 portion / dose'
      : multiplier === 1.5
      ? '1,5 dose ajustée'
      : '2 doses ajustées';

  const scaledTitle =
    multiplier === 1
      ? basePrimary.title
      : `${basePrimary.title.replace(/\(.*?\)/, '').trim()} (${doseLabel})`;

  const primaryRecommendation: SuggestionItem & { doseLabel: string } = {
    ...basePrimary,
    id: `${basePrimary.id}-matched`,
    title: scaledTitle,
    proteinG: Math.round(basePrimary.proteinG * multiplier * 10) / 10,
    carbsG: Math.round(basePrimary.carbsG * multiplier * 10) / 10,
    fatsG: Math.round(basePrimary.fatsG * multiplier * 10) / 10,
    doseLabel,
  };

  // Sélectionner 3 équivalents variés (ex: Clear Whey, Boisson protéinée, Poulet/Edamame/Œufs/EAA)
  const alternativePriority = [
    'sup-clear-whey',
    'sup-whey-isolate',
    'sup-plant-isolate',
    'sup-protein-drink',
    'sup-protein-yogurt',
    'nat-chicken',
    'nat-edamame',
    'sup-eaa',
    'nat-eggs',
  ];

  const alternatives: SuggestionItem[] = [];
  for (const altId of alternativePriority) {
    if (altId === basePrimary.id) continue;
    const found = catalog.find((item) => item.id === altId);
    if (found) {
      alternatives.push(found);
    }
    if (alternatives.length >= 3) break;
  }

  return {
    missingProteinG,
    reason,
    primaryRecommendation,
    alternatives,
  };
}


