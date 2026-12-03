import { repo } from '../db/repository.ts';

export type ExportScope = 'all' | 'meals' | 'hand';

const MEAL_TYPE_LABELS: Record<string, string> = {
  breakfast: 'Petit-déjeuner',
  lunch: 'Déjeuner',
  dinner: 'Dîner',
  snack: 'Collation',
};

const MEAL_STATUS_LABELS: Record<string, string> = {
  conforme: 'Conforme',
  insuffisant: 'Insuffisant',
  excedentaire: 'Excédentaire',
};

const HAND_CATEGORY_LABELS: Record<string, string> = {
  protein: 'Protéines',
  carbs: 'Glucides',
  veggies: 'Légumes & crudités',
  fats: 'Lipides',
};

const DEFICIT_ACTION_LABELS: Record<string, string> = {
  completed_now: 'Complété immédiatement',
  deferred_next_meal: 'Reporté au repas suivant',
  complement_added: 'Complément ajouté',
};

export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  if (typeof value === 'boolean') {
    return value ? 'Oui' : 'Non';
  }

  let str = String(value).replace(/\r?\n/g, ' ').trim();
  if (!str) return '';

  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  if (/[",;\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

function buildCsvDocument(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(',');
  const dataLines = rows.map((row) =>
    row.map((cell) => sanitizeCsvCell(cell)).join(',')
  );
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}\r\n`;
}

function parseMealItemsSummary(itemsJson: string): string {
  try {
    const parsed = JSON.parse(itemsJson);
    if (!Array.isArray(parsed) || parsed.length === 0) return '';
    return parsed
      .map((item: any) => {
        const name = String(item?.name || '').trim();
        const grams = Number(item?.estimatedGrams);
        if (!name) return '';
        return Number.isFinite(grams) && grams > 0
          ? `${name} (${Math.round(grams)} g)`
          : name;
      })
      .filter(Boolean)
      .join(' ; ');
  } catch {
    return '';
  }
}

function formatTimeFr(dateVal: Date | string | null | undefined): string {
  if (!dateVal) return '';
  const d = dateVal instanceof Date ? dateVal : new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(11, 16);
}

export async function getUserExportSummary(userId: number) {
  const [mealRows, handRows] = await Promise.all([
    repo.listAllMealsByUser(userId),
    repo.listHandMeasurements(userId),
  ]);
  return {
    mealsCount: mealRows.length,
    handMeasurementsCount: handRows.length,
    totalCount: mealRows.length + handRows.length,
  };
}

export async function generateUserTrackingCsv(
  userId: number,
  scope: ExportScope
): Promise<{ csv: string; rowCount: number; filename: string }> {
  const today = new Date().toISOString().slice(0, 10);

  const [mealRows, handRows, dayRows] = await Promise.all([
    repo.listAllMealsByUser(userId),
    repo.listHandMeasurements(userId),
    repo.listDailyDaysByUser(userId),
  ]);

  const trainingByDate = new Map(dayRows.map((d) => [d.date, d.isTrainingDay]));

  if (scope === 'meals') {
    const headers = [
      'Date',
      'Heure (UTC)',
      'Jour entraînement',
      'Type de repas',
      'Titre du repas',
      'Statut',
      'Protéines (g)',
      'Glucides (g)',
      'Lipides (g)',
      'Portions légumes',
      'Calories (kcal)',
      'Aliments détectés',
      'Action déficit protéique',
      'Note IA',
    ];

    const rows = mealRows.map((m) => [
      m.date,
      formatTimeFr(m.createdAt),
      trainingByDate.get(m.date) ?? false,
      MEAL_TYPE_LABELS[m.mealType] ?? m.mealType,
      m.title,
      MEAL_STATUS_LABELS[m.status] ?? m.status,
      Math.round(m.proteinG * 10) / 10,
      Math.round(m.carbsG * 10) / 10,
      Math.round(m.fatsG * 10) / 10,
      Math.round(m.veggiesPortions * 10) / 10,
      Math.round(m.calories),
      parseMealItemsSummary(m.itemsJson),
      m.proteinDeficitAction
        ? DEFICIT_ACTION_LABELS[m.proteinDeficitAction] ?? m.proteinDeficitAction
        : '',
      m.aiConfidenceNote ?? '',
    ]);

    return {
      csv: buildCsvDocument(headers, rows),
      rowCount: rows.length,
      filename: `chironutrition-repas-${today}.csv`,
    };
  }

  if (scope === 'hand') {
    const headers = [
      'Date',
      'Heure (UTC)',
      'Catégorie alimentaire',
      'Surface estimée (cm²)',
      'Estimation IA brute (g)',
      'Correction manuelle (g)',
      'Portion validée (g)',
      'Validée',
      'Observations posture IA',
    ];

    const rows = handRows.map((h) => {
      const validatedGrams = h.manualOverrideGrams ?? h.estimatedGramsRef;
      return [
        new Date(h.createdAt).toISOString().slice(0, 10),
        formatTimeFr(h.createdAt),
        HAND_CATEGORY_LABELS[h.category] ?? h.category,
        Math.round(h.estimatedSurfaceCm2 * 10) / 10,
        Math.round(h.estimatedGramsRef * 10) / 10,
        h.manualOverrideGrams !== null
          ? Math.round(h.manualOverrideGrams * 10) / 10
          : '',
        Math.round(validatedGrams * 10) / 10,
        h.validated,
        h.aiNotes ?? '',
      ];
    });

    return {
      csv: buildCsvDocument(headers, rows),
      rowCount: rows.length,
      filename: `chironutrition-mesures-main-${today}.csv`,
    };
  }

  const headers = [
    'Date',
    'Heure (UTC)',
    'Type de suivi',
    'Catégorie / Moment',
    'Libellé',
    'Jour entraînement',
    'Protéines (g)',
    'Glucides (g)',
    'Lipides (g)',
    'Portions légumes',
    'Calories (kcal)',
    'Portion main validée (g)',
    'Estimation IA main (g)',
    'Surface main (cm²)',
    'Statut',
    'Détails / Notes',
  ];

  type CombinedEntry = {
    sortKey: number;
    row: unknown[];
  };

  const combined: CombinedEntry[] = [];

  for (const m of mealRows) {
    const itemsDesc = parseMealItemsSummary(m.itemsJson);
    const notes = [itemsDesc, m.aiConfidenceNote].filter(Boolean).join(' | ');
    combined.push({
      sortKey: new Date(m.createdAt).getTime(),
      row: [
        m.date,
        formatTimeFr(m.createdAt),
        'Repas',
        MEAL_TYPE_LABELS[m.mealType] ?? m.mealType,
        m.title,
        trainingByDate.get(m.date) ?? false,
        Math.round(m.proteinG * 10) / 10,
        Math.round(m.carbsG * 10) / 10,
        Math.round(m.fatsG * 10) / 10,
        Math.round(m.veggiesPortions * 10) / 10,
        Math.round(m.calories),
        '',
        '',
        '',
        MEAL_STATUS_LABELS[m.status] ?? m.status,
        notes,
      ],
    });
  }

  for (const h of handRows) {
    const validatedGrams = h.manualOverrideGrams ?? h.estimatedGramsRef;
    combined.push({
      sortKey: new Date(h.createdAt).getTime(),
      row: [
        new Date(h.createdAt).toISOString().slice(0, 10),
        formatTimeFr(h.createdAt),
        'Mesure de la main',
        HAND_CATEGORY_LABELS[h.category] ?? h.category,
        `Calibration ${HAND_CATEGORY_LABELS[h.category] ?? h.category}`,
        '',
        '',
        '',
        '',
        '',
        '',
        Math.round(validatedGrams * 10) / 10,
        Math.round(h.estimatedGramsRef * 10) / 10,
        Math.round(h.estimatedSurfaceCm2 * 10) / 10,
        h.validated ? 'Validée' : 'En attente',
        h.aiNotes ?? '',
      ],
    });
  }

  combined.sort((a, b) => b.sortKey - a.sortKey);

  return {
    csv: buildCsvDocument(
      headers,
      combined.map((entry) => entry.row)
    ),
    rowCount: combined.length,
    filename: `chironutrition-suivi-complet-${today}.csv`,
  };
}
