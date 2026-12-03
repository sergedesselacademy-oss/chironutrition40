export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  role: 'user' | 'admin';
  firstName: string | null;
  lastName: string | null;
  age: number | null;
  heightCm: number | null;
  weightKg: number | null;
  waistCm: number | null;
  activityLevel: string | null;
  sportFrequency: string | null;
  personalGoal: string | null;
  dietaryHalal: boolean;
  dietaryKosher: boolean;
  dietaryVegan: boolean;
  intoleranceLactose: boolean;
  intoleranceGluten: boolean;
  lipidsRatio: number;
  profileCompleted: boolean;
}

export interface AccessSummary {
  hasAccess: boolean;
  source: 'admin' | 'client' | 'tester_code' | 'none';
  status: string;
  expiresAt: string | null;
  cancelAtPeriodEnd: boolean;
  daysRemaining: number;
  subscriptionId: number | null;
}

export interface PublicTesterCode {
  code: string;
  available: boolean;
  status: 'available' | 'active';
  activatedAt: string | null;
  expiresAt: string | null;
  daysRemaining: number | null;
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

export type HandCategory = 'protein' | 'carbs' | 'veggies' | 'fats';

export interface HandMeasurement {
  id: number;
  category: HandCategory;
  estimatedSurfaceCm2: number;
  estimatedGramsRef: number;
  manualOverrideGrams: number | null;
  validated: boolean;
  aiNotes: string | null;
  photoDataUrl: string | null;
  createdAt: string;
}

export interface HandAnalysisResult {
  postureValid: boolean;
  postureFeedback: string;
  estimatedSurfaceCm2: number;
  estimatedGramsRef: number;
  confidenceDisclaimer: string;
}

export interface MealFoodItem {
  name: string;
  estimatedGrams: number;
  handEquivalent: string;
  proteinG: number;
  carbsG: number;
  fatsG: number;
}

export interface MealAnalysisResult {
  title: string;
  items: MealFoodItem[];
  proteinG: number;
  carbsG: number;
  fatsG: number;
  veggiesPortions: number;
  calories: number;
  dietaryAlert: string;
  aiConfidenceNote: string;
}

export interface MealRecord {
  id: number;
  date: string;
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  title: string;
  itemsJson: string;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  veggiesPortions: number;
  calories: number;
  status: 'conforme' | 'insuffisant' | 'excedentaire';
  proteinDeficitAction: string | null;
  confirmedByUser: boolean;
  isFavorite: boolean;
  photoDataUrl: string | null;
  aiConfidenceNote: string | null;
  createdAt: string;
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

export interface DashboardAlert {
  id: string;
  severity: 'warning' | 'danger' | 'info';
  title: string;
  message: string;
}

export interface DayProgression {
  date: string;
  isTrainingDay: boolean;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  proteinTargetG: number;
  carbsTargetG: number;
  fatsTargetG: number;
  mealsCount: number;
}

export interface DailyDayRecord {
  id: number;
  date: string;
  isTrainingDay: boolean;
  trainingCarbBonusClaimed: boolean;
  trainingCarbChoice: string | null;
  proteinCarryoverPending: boolean;
  proteinCarryoverGrams: number;
  proteinCarryoverNote: string | null;
  waterGlasses: number;
}

export interface HydrationSummary {
  waterGlasses: number;
  glassVolumeMl: number;
  consumedMl: number;
  targetMl: number;
  targetGlasses: number;
  weightKgUsed: number;
  trainingBonusMl: number;
}

export interface HandPortionEducationCard {
  category: HandCategory;
  macroLabel: string;
  gestureName: string;
  portionCountLabel: string;
  portionGramsRef: number;
  isCalibrated: boolean;
  whyThisPortion: string;
  foodExamples: string;
}

export interface HandPortionEducation {
  profileSummary: string;
  goalInsight: string;
  cards: HandPortionEducationCard[];
  keyTakeaways: string[];
  calibratedCategoriesCount: number;
}

export interface ProteinDeficitSnackPlan {
  missingProteinG: number;
  reason: string;
  primaryRecommendation: SuggestionItem & { doseLabel: string };
  alternatives: SuggestionItem[];
}

export interface DashboardData {
  date: string;
  isTrainingDay: boolean;
  dailyDay: DailyDayRecord | null;
  targets: DailyTargets;
  hydration: HydrationSummary;
  consumed: {
    proteinG: number;
    carbsG: number;
    fatsG: number;
    veggiesPortions: number;
    calories: number;
  };
  deltas: {
    proteinG: number;
    carbsG: number;
    fatsG: number;
  };
  meals: MealRecord[];
  alerts: DashboardAlert[];
  progression7Days: DayProgression[];
  breakfastCombos: SuggestionItem[];
  trainingCarbBoosters: SuggestionItem[];
  proteinSnacks: SuggestionItem[];
  nextMealSuggestion: string;
  handEducation: HandPortionEducation;
  proteinDeficitSnackPlan: ProteinDeficitSnackPlan | null;
}

