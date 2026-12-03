export interface StoredUser {
  id: number;
  uid: string;
  email: string;
  passwordHash: string;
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
  createdAt: string;
  updatedAt: string;
}

export interface StoredTesterCode {
  id: number;
  code: string;
  isUsed: boolean;
  redeemedByUserId: number | null;
  activatedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface StoredSubscription {
  id: number;
  userId: number;
  source: 'client' | 'tester_code';
  status: 'active' | 'expired';
  testerCodeId: number | null;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  createdAt: string;
}

export interface StoredHandMeasurement {
  id: number;
  userId: number;
  category: 'protein' | 'carbs' | 'veggies' | 'fats';
  estimatedSurfaceCm2: number;
  estimatedGramsRef: number;
  manualOverrideGrams: number | null;
  validated: boolean;
  aiNotes: string | null;
  photoDataUrl: string | null;
  createdAt: string;
}

export interface StoredDailyDay {
  id: number;
  userId: number;
  date: string;
  isTrainingDay: boolean;
  trainingCarbBonusClaimed: boolean;
  trainingCarbChoice: string | null;
  proteinCarryoverPending: boolean;
  proteinCarryoverGrams: number;
  proteinCarryoverNote: string | null;
  waterGlasses: number;
  updatedAt: string;
}

export interface StoredMeal {
  id: number;
  userId: number;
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

import { TESTER_CODES } from '../config/accessCodes.ts';

export const SERVER_TESTER_CODES = TESTER_CODES;
