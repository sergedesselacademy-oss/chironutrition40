import { getSupabaseAdmin } from './supabase.ts';
import {
  SERVER_TESTER_CODES,
  StoredDailyDay,
  StoredHandMeasurement,
  StoredMeal,
  StoredSubscription,
  StoredTesterCode,
  StoredUser,
} from './types.ts';

function mapUserRow(row: any): StoredUser {
  return {
    id: Number(row.id),
    uid: String(row.uid),
    email: String(row.email),
    passwordHash: String(row.password_hash || ''),
    role: row.role === 'admin' ? 'admin' : 'user',
    firstName: row.first_name ?? null,
    lastName: row.last_name ?? null,
    age: row.age !== null && row.age !== undefined ? Number(row.age) : null,
    heightCm:
      row.height_cm !== null && row.height_cm !== undefined
        ? Number(row.height_cm)
        : null,
    weightKg:
      row.weight_kg !== null && row.weight_kg !== undefined
        ? Number(row.weight_kg)
        : null,
    waistCm:
      row.waist_cm !== null && row.waist_cm !== undefined
        ? Number(row.waist_cm)
        : null,
    activityLevel: row.activity_level ?? null,
    sportFrequency: row.sport_frequency ?? null,
    personalGoal: row.personal_goal ?? null,
    dietaryHalal: Boolean(row.dietary_halal),
    dietaryKosher: Boolean(row.dietary_kosher),
    dietaryVegan: Boolean(row.dietary_vegan),
    intoleranceLactose: Boolean(row.intolerance_lactose),
    intoleranceGluten: Boolean(row.intolerance_gluten),
    lipidsRatio: Number(row.lipids_ratio ?? 1.2),
    profileCompleted: Boolean(row.profile_completed),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function mapTesterCodeRow(row: any): StoredTesterCode {
  return {
    id: Number(row.id),
    code: String(row.code),
    isUsed: Boolean(row.is_used),
    redeemedByUserId:
      row.redeemed_by_user_id !== null && row.redeemed_by_user_id !== undefined
        ? Number(row.redeemed_by_user_id)
        : null,
    activatedAt: row.activated_at
      ? new Date(row.activated_at).toISOString()
      : null,
    expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

function mapSubscriptionRow(row: any): StoredSubscription {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    source: row.source === 'client' ? 'client' : 'tester_code',
    status: row.status === 'active' ? 'active' : 'expired',
    testerCodeId:
      row.tester_code_id !== null && row.tester_code_id !== undefined
        ? Number(row.tester_code_id)
        : null,
    currentPeriodStart: new Date(row.current_period_start).toISOString(),
    currentPeriodEnd: new Date(row.current_period_end).toISOString(),
    cancelAtPeriodEnd: Boolean(row.cancel_at_period_end),
    createdAt: new Date(row.created_at).toISOString(),
  };
}

function mapHandRow(row: any): StoredHandMeasurement {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    category: row.category,
    estimatedSurfaceCm2: Number(row.estimated_surface_cm2 || 0),
    estimatedGramsRef: Number(row.estimated_grams_ref || 0),
    manualOverrideGrams:
      row.manual_override_grams !== null &&
      row.manual_override_grams !== undefined
        ? Number(row.manual_override_grams)
        : null,
    validated: Boolean(row.validated),
    aiNotes: row.ai_notes ?? null,
    photoDataUrl: row.photo_data_url ?? null,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

function mapDailyDayRow(row: any): StoredDailyDay {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    date: String(row.date),
    isTrainingDay: Boolean(row.is_training_day),
    trainingCarbBonusClaimed: Boolean(row.training_carb_bonus_claimed),
    trainingCarbChoice: row.training_carb_choice ?? null,
    proteinCarryoverPending: Boolean(row.protein_carryover_pending),
    proteinCarryoverGrams: Number(row.protein_carryover_grams || 0),
    proteinCarryoverNote: row.protein_carryover_note ?? null,
    waterGlasses: Number(row.water_glasses || 0),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function mapMealRow(row: any): StoredMeal {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    date: String(row.date),
    mealType: row.meal_type,
    title: String(row.title),
    itemsJson: String(row.items_json || '[]'),
    proteinG: Number(row.protein_g || 0),
    carbsG: Number(row.carbs_g || 0),
    fatsG: Number(row.fats_g || 0),
    veggiesPortions: Number(row.veggies_portions || 0),
    calories: Number(row.calories || 0),
    status: row.status,
    proteinDeficitAction: row.protein_deficit_action ?? null,
    confirmedByUser: Boolean(row.confirmed_by_user),
    isFavorite: Boolean(row.is_favorite),
    photoDataUrl: row.photo_data_url ?? null,
    aiConfidenceNote: row.ai_confidence_note ?? null,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export const repo = {
  async findUserById(userId: number): Promise<StoredUser | null> {
    const { data, error } = await getSupabaseAdmin()
      .from('users')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapUserRow(data) : null;
  },

  async findUserByUid(uid: string): Promise<StoredUser | null> {
    const { data, error } = await getSupabaseAdmin()
      .from('users')
      .select('*')
      .eq('uid', uid)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapUserRow(data) : null;
  },

  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const normalized = email.trim().toLowerCase();
    const { data, error } = await getSupabaseAdmin()
      .from('users')
      .select('*')
      .eq('email', normalized)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapUserRow(data) : null;
  },

  async hasAnyAdmin(): Promise<boolean> {
    const { data, error } = await getSupabaseAdmin()
      .from('users')
      .select('id')
      .eq('role', 'admin')
      .limit(1);
    if (error) {
      throw new Error(
        error.message || error.details || error.hint || error.code || 'Supabase query error'
      );
    }
    return Boolean(data && data.length > 0);
  },

  async createUser(input: {
    uid: string;
    email: string;
    passwordHash: string;
    role: 'user' | 'admin';
  }): Promise<StoredUser> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const { data, error } = await getSupabaseAdmin()
      .from('users')
      .insert({
        uid: input.uid,
        email: normalizedEmail,
        password_hash: input.passwordHash,
        role: input.role,
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return mapUserRow(data);
  },

  async deleteUser(userId: number): Promise<void> {
    const { error } = await getSupabaseAdmin()
      .from('users')
      .delete()
      .eq('id', userId);
    if (error) throw new Error(error.message);
  },

  async updateUserFields(
    userId: number,
    fields: Partial<
      Pick<
        StoredUser,
        | 'email'
        | 'role'
        | 'firstName'
        | 'lastName'
        | 'age'
        | 'heightCm'
        | 'weightKg'
        | 'waistCm'
        | 'activityLevel'
        | 'sportFrequency'
        | 'personalGoal'
        | 'dietaryHalal'
        | 'dietaryKosher'
        | 'dietaryVegan'
        | 'intoleranceLactose'
        | 'intoleranceGluten'
        | 'lipidsRatio'
        | 'profileCompleted'
      >
    >
  ): Promise<StoredUser | null> {
    const patch: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    if (fields.email !== undefined) patch.email = fields.email.toLowerCase();
    if (fields.role !== undefined) patch.role = fields.role;
    if (fields.firstName !== undefined) patch.first_name = fields.firstName;
    if (fields.lastName !== undefined) patch.last_name = fields.lastName;
    if (fields.age !== undefined) patch.age = fields.age;
    if (fields.heightCm !== undefined) patch.height_cm = fields.heightCm;
    if (fields.weightKg !== undefined) patch.weight_kg = fields.weightKg;
    if (fields.waistCm !== undefined) patch.waist_cm = fields.waistCm;
    if (fields.activityLevel !== undefined)
      patch.activity_level = fields.activityLevel;
    if (fields.sportFrequency !== undefined)
      patch.sport_frequency = fields.sportFrequency;
    if (fields.personalGoal !== undefined)
      patch.personal_goal = fields.personalGoal;
    if (fields.dietaryHalal !== undefined)
      patch.dietary_halal = fields.dietaryHalal;
    if (fields.dietaryKosher !== undefined)
      patch.dietary_kosher = fields.dietaryKosher;
    if (fields.dietaryVegan !== undefined)
      patch.dietary_vegan = fields.dietaryVegan;
    if (fields.intoleranceLactose !== undefined)
      patch.intolerance_lactose = fields.intoleranceLactose;
    if (fields.intoleranceGluten !== undefined)
      patch.intolerance_gluten = fields.intoleranceGluten;
    if (fields.lipidsRatio !== undefined) patch.lipids_ratio = fields.lipidsRatio;
    if (fields.profileCompleted !== undefined)
      patch.profile_completed = fields.profileCompleted;

    const { data, error } = await getSupabaseAdmin()
      .from('users')
      .update(patch)
      .eq('id', userId)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapUserRow(data) : null;
  },

  async listAllUsers(): Promise<StoredUser[]> {
    const { data, error } = await getSupabaseAdmin()
      .from('users')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map(mapUserRow);
  },

  async ensureTesterCodesSeeded(): Promise<void> {
    const { error } = await getSupabaseAdmin()
      .from('tester_codes')
      .upsert(
        SERVER_TESTER_CODES.map((code) => ({ code })),
        { onConflict: 'code', ignoreDuplicates: true }
      );
    if (error) throw new Error(error.message);
  },

  async listTesterCodes(): Promise<StoredTesterCode[]> {
    const { data, error } = await getSupabaseAdmin()
      .from('tester_codes')
      .select('*')
      .order('code', { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []).map(mapTesterCodeRow);
  },

  async findTesterCodeByCode(code: string): Promise<StoredTesterCode | null> {
    const normalized = code.trim().toUpperCase();
    const { data, error } = await getSupabaseAdmin()
      .from('tester_codes')
      .select('*')
      .eq('code', normalized)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapTesterCodeRow(data) : null;
  },

  async claimTesterCodeIfUnused(
    codeId: number,
    userId: number,
    activatedAt: string,
    expiresAt: string
  ): Promise<StoredTesterCode | null> {
    const { data, error } = await getSupabaseAdmin()
      .from('tester_codes')
      .update({
        is_used: true,
        redeemed_by_user_id: userId,
        activated_at: activatedAt,
        expires_at: expiresAt,
      })
      .eq('id', codeId)
      .eq('is_used', false)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapTesterCodeRow(data) : null;
  },

  async markExpiredTesterSubscriptions(nowIso: string): Promise<void> {
    const { error } = await getSupabaseAdmin()
      .from('subscriptions')
      .update({ status: 'expired' })
      .eq('source', 'tester_code')
      .eq('status', 'active')
      .lte('current_period_end', nowIso);
    if (error) throw new Error(error.message);
  },

  async listSubscriptionsByUser(userId: number): Promise<StoredSubscription[]> {
    const { data, error } = await getSupabaseAdmin()
      .from('subscriptions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map(mapSubscriptionRow);
  },

  async listAllSubscriptions(): Promise<StoredSubscription[]> {
    const { data, error } = await getSupabaseAdmin()
      .from('subscriptions')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map(mapSubscriptionRow);
  },

  async markSubscriptionExpired(subscriptionId: number): Promise<void> {
    const { error } = await getSupabaseAdmin()
      .from('subscriptions')
      .update({ status: 'expired' })
      .eq('id', subscriptionId);
    if (error) throw new Error(error.message);
  },

  async createSubscription(input: {
    userId: number;
    source: 'client' | 'tester_code';
    status: 'active' | 'expired';
    testerCodeId: number | null;
    currentPeriodStart: string;
    currentPeriodEnd: string;
    cancelAtPeriodEnd: boolean;
  }): Promise<StoredSubscription> {
    const { data, error } = await getSupabaseAdmin()
      .from('subscriptions')
      .insert({
        user_id: input.userId,
        source: input.source,
        status: input.status,
        tester_code_id: input.testerCodeId,
        current_period_start: input.currentPeriodStart,
        current_period_end: input.currentPeriodEnd,
        cancel_at_period_end: input.cancelAtPeriodEnd,
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return mapSubscriptionRow(data);
  },

  async listHandMeasurements(userId: number): Promise<StoredHandMeasurement[]> {
    const { data, error } = await getSupabaseAdmin()
      .from('hand_measurements')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map(mapHandRow);
  },

  async createHandMeasurement(input: {
    userId: number;
    category: 'protein' | 'carbs' | 'veggies' | 'fats';
    estimatedSurfaceCm2: number;
    estimatedGramsRef: number;
    manualOverrideGrams: number | null;
    validated: boolean;
    aiNotes: string | null;
    photoDataUrl: string | null;
  }): Promise<StoredHandMeasurement> {
    const { data, error } = await getSupabaseAdmin()
      .from('hand_measurements')
      .insert({
        user_id: input.userId,
        category: input.category,
        estimated_surface_cm2: input.estimatedSurfaceCm2,
        estimated_grams_ref: input.estimatedGramsRef,
        manual_override_grams: input.manualOverrideGrams,
        validated: input.validated,
        ai_notes: input.aiNotes,
        photo_data_url: input.photoDataUrl,
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return mapHandRow(data);
  },

  async deleteHandMeasurement(
    id: number,
    userId: number
  ): Promise<number | null> {
    const { data, error } = await getSupabaseAdmin()
      .from('hand_measurements')
      .delete()
      .eq('id', id)
      .eq('user_id', userId)
      .select('id')
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? Number(data.id) : null;
  },

  async listDailyDaysByUser(userId: number): Promise<StoredDailyDay[]> {
    const { data, error } = await getSupabaseAdmin()
      .from('daily_days')
      .select('*')
      .eq('user_id', userId);
    if (error) throw new Error(error.message);
    return (data || []).map(mapDailyDayRow);
  },

  async listDailyDaysRange(
    userId: number,
    startDate: string,
    endDate: string
  ): Promise<StoredDailyDay[]> {
    const { data, error } = await getSupabaseAdmin()
      .from('daily_days')
      .select('*')
      .eq('user_id', userId)
      .gte('date', startDate)
      .lte('date', endDate);
    if (error) throw new Error(error.message);
    return (data || []).map(mapDailyDayRow);
  },

  async findDailyDay(
    userId: number,
    date: string
  ): Promise<StoredDailyDay | null> {
    const { data, error } = await getSupabaseAdmin()
      .from('daily_days')
      .select('*')
      .eq('user_id', userId)
      .eq('date', date)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapDailyDayRow(data) : null;
  },

  async upsertDailyDay(
    userId: number,
    date: string,
    fields: Partial<
      Pick<
        StoredDailyDay,
        | 'isTrainingDay'
        | 'trainingCarbBonusClaimed'
        | 'trainingCarbChoice'
        | 'proteinCarryoverPending'
        | 'proteinCarryoverGrams'
        | 'proteinCarryoverNote'
        | 'waterGlasses'
      >
    >
  ): Promise<StoredDailyDay> {
    const now = new Date().toISOString();
    const existing = await repo.findDailyDay(userId, date);
    if (existing) {
      const patch: Record<string, any> = { updated_at: now };
      if (fields.isTrainingDay !== undefined)
        patch.is_training_day = fields.isTrainingDay;
      if (fields.trainingCarbBonusClaimed !== undefined)
        patch.training_carb_bonus_claimed = fields.trainingCarbBonusClaimed;
      if (fields.trainingCarbChoice !== undefined)
        patch.training_carb_choice = fields.trainingCarbChoice;
      if (fields.proteinCarryoverPending !== undefined)
        patch.protein_carryover_pending = fields.proteinCarryoverPending;
      if (fields.proteinCarryoverGrams !== undefined)
        patch.protein_carryover_grams = fields.proteinCarryoverGrams;
      if (fields.proteinCarryoverNote !== undefined)
        patch.protein_carryover_note = fields.proteinCarryoverNote;
      if (fields.waterGlasses !== undefined)
        patch.water_glasses = fields.waterGlasses;

      const { data, error } = await getSupabaseAdmin()
        .from('daily_days')
        .update(patch)
        .eq('id', existing.id)
        .eq('user_id', userId)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return mapDailyDayRow(data);
    }

    const { data, error } = await getSupabaseAdmin()
      .from('daily_days')
      .insert({
        user_id: userId,
        date,
        is_training_day: fields.isTrainingDay ?? false,
        training_carb_bonus_claimed: fields.trainingCarbBonusClaimed ?? false,
        training_carb_choice: fields.trainingCarbChoice ?? null,
        protein_carryover_pending: fields.proteinCarryoverPending ?? false,
        protein_carryover_grams: fields.proteinCarryoverGrams ?? 0,
        protein_carryover_note: fields.proteinCarryoverNote ?? null,
        water_glasses: fields.waterGlasses ?? 0,
        updated_at: now,
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return mapDailyDayRow(data);
  },

  async listMealsRange(
    userId: number,
    startDate: string,
    endDate: string
  ): Promise<StoredMeal[]> {
    const { data, error } = await getSupabaseAdmin()
      .from('meals')
      .select('*')
      .eq('user_id', userId)
      .gte('date', startDate)
      .lte('date', endDate)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map(mapMealRow);
  },

  async listAllMealsByUser(userId: number): Promise<StoredMeal[]> {
    const { data, error } = await getSupabaseAdmin()
      .from('meals')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map(mapMealRow);
  },

  async listFavoriteMeals(userId: number): Promise<StoredMeal[]> {
    const { data, error } = await getSupabaseAdmin()
      .from('meals')
      .select('*')
      .eq('user_id', userId)
      .eq('is_favorite', true)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map(mapMealRow);
  },

  async createMeal(input: {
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
  }): Promise<StoredMeal> {
    const { data, error } = await getSupabaseAdmin()
      .from('meals')
      .insert({
        user_id: input.userId,
        date: input.date,
        meal_type: input.mealType,
        title: input.title,
        items_json: input.itemsJson,
        protein_g: input.proteinG,
        carbs_g: input.carbsG,
        fats_g: input.fatsG,
        veggies_portions: input.veggiesPortions,
        calories: input.calories,
        status: input.status,
        protein_deficit_action: input.proteinDeficitAction,
        confirmed_by_user: input.confirmedByUser,
        is_favorite: input.isFavorite,
        photo_data_url: input.photoDataUrl,
        ai_confidence_note: input.aiConfidenceNote,
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return mapMealRow(data);
  },

  async setMealFavorite(
    mealId: number,
    userId: number,
    isFavorite: boolean
  ): Promise<StoredMeal | null> {
    const { data, error } = await getSupabaseAdmin()
      .from('meals')
      .update({ is_favorite: isFavorite })
      .eq('id', mealId)
      .eq('user_id', userId)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapMealRow(data) : null;
  },

  async deleteMeal(mealId: number, userId: number): Promise<boolean> {
    const { data, error } = await getSupabaseAdmin()
      .from('meals')
      .delete()
      .eq('id', mealId)
      .eq('user_id', userId)
      .select('id')
      .maybeSingle();
    if (error) throw new Error(error.message);
    return Boolean(data);
  },
};
