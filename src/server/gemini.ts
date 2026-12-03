import { GoogleGenAI, Type } from '@google/genai';
import type { DietaryPreferences } from './nutrition.ts';

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY non configurée sur le serveur.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export type HandCategory = 'protein' | 'carbs' | 'veggies' | 'fats';

const HAND_CATEGORY_PROMPTS: Record<HandCategory, string> = {
  protein:
    'La consigne demandée est : MAIN À PLAT, DOIGTS SERRÉS, du pli du poignet jusqu’à la pointe des doigts (référence portion de protéines : équivalent à un bon steak ou un gros blanc de poulet, environ 130 à 180 g cuit soit 28 à 38 g de protéines selon la taille de la main).',
  carbs:
    'La consigne demandée est : POING FERMÉ posé sur la table par l’éminence hypothénar (tranchant côté auriculaire en appui sur la table), pouce visible sur le dessus refermant la main (référence portion de glucides : environ 150 à 220 g de féculents cuits soit 35 à 55 g de glucides).',
  veggies:
    'La consigne demandée est : MAIN OUVERTE À PLAT, DOIGTS ÉCARTÉS EN ÉTOILE (référence portion de légumes et crudités : environ 150 à 250 g de légumes).',
  fats:
    'La consigne demandée est : PREMIÈRE PHALANGE DU POUCE visible (référence portion de lipides : approximativement une portion de beurre de la taille d’une grosse noix, soit 10 à 15 g de lipides).',
};

export async function analyzeHandPhoto(
  imageBase64: string,
  mimeType: string,
  category: HandCategory,
  userWeightKg?: number
) {
  const ai = getGeminiClient();
  const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');

  const prompt = `Tu es l'assistant biométrique de l'application CHIRONUTRITION.
Analyse cette photo de main pour calibrer une portion de référence.
${HAND_CATEGORY_PROMPTS[category]}
Poids de l'utilisateur : ${userWeightKg ? `${userWeightKg} kg` : 'non précisé'}.

Évalue :
1. Si une main est bien visible et si la posture correspond aux instructions ("postureValid": true/false).
2. Un retour visuel clair et constructif en français ("postureFeedback").
3. Une estimation visuelle prudente de la surface de référence en cm² ("estimatedSurfaceCm2") et de la portion correspondante en grammes de macronutriment/aliment de référence ("estimatedGramsRef" : protéines en g de protéines pures ex. 28-38g, glucides en g de glucides ex. 35-50g, légumes en g de légumes ex. 180-240g, lipides en g de lipides ex. 10-14g).
4. Rappelle explicitement que la reconnaissance photographique est une estimation visuelle indicative qui doit être validée ou ajustée manuellement par l'utilisateur.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: mimeType || 'image/jpeg',
            data: cleanBase64,
          },
        },
        { text: prompt },
      ],
    },
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          postureValid: {
            type: Type.BOOLEAN,
            description: 'Vrai si la main et la posture attendue sont correctement visibles.',
          },
          postureFeedback: {
            type: Type.STRING,
            description: 'Commentaire pédagogique en français sur la posture de la main.',
          },
          estimatedSurfaceCm2: {
            type: Type.NUMBER,
            description: 'Surface visuelle estimée en cm² (ou longueur phalange pour lipides).',
          },
          estimatedGramsRef: {
            type: Type.NUMBER,
            description: 'Estimation prudente de la portion de référence en grammes.',
          },
          confidenceDisclaimer: {
            type: Type.STRING,
            description: 'Avertissement rappelant la nécessité de validation manuelle.',
          },
        },
        required: [
          'postureValid',
          'postureFeedback',
          'estimatedSurfaceCm2',
          'estimatedGramsRef',
          'confidenceDisclaimer',
        ],
      },
    },
  });

  const text = (response.text ?? '{}').trim();
  return JSON.parse(text);
}

export async function analyzeMealPhoto(
  imageBase64: string,
  mimeType: string,
  mealType: string,
  prefs: DietaryPreferences
) {
  const ai = getGeminiClient();
  const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');

  const exclusions: string[] = [];
  if (prefs.dietaryHalal) exclusions.push('Halal');
  if (prefs.dietaryKosher) exclusions.push('Casher');
  if (prefs.dietaryVegan) exclusions.push('Végan');
  if (prefs.intoleranceLactose) exclusions.push('Sans lactose ni produits laitiers');
  if (prefs.intoleranceGluten) exclusions.push('Sans gluten ni blé');

  const prompt = `Tu es l'analyseur visuel nutritionnel de l'application CHIRONUTRITION.
Type de repas sélectionné : ${mealType}.
Préférences et exclusions alimentaires du profil : ${
    exclusions.length > 0 ? exclusions.join(', ') : 'Aucune restriction particulière'
  }.

Analyse cette photographie de plat pour fournir une estimation indicative des macronutriments :
1. Donne un titre court et descriptif du plat en français ("title"). Si l'image ne montre pas clairement un plat ou des aliments, indique-le honnêtement dans "title" et "aiConfidenceNote".
2. Identifie chaque aliment visible ("items") avec une estimation prudente du poids cuit/servi en grammes ("estimatedGrams"), de l'équivalent main CHIRONUTRITION ("handEquivalent", ex: "1 paume", "1 poing", "1 phalange pouce", "1 main en étoile") et des macronutriments estimés (proteinG, carbsG, fatsG).
3. Calcule le total estimé cohérent avec les aliments identifiés : proteinG, carbsG, fatsG, veggiesPortions (en nombre de mains de légumes), calories.
4. Vérifie s'il existe un ingrédient potentiellement incompatible avec les exclusions du profil ("dietaryAlert" ; mets "Aucune" s'il n'y a aucune alerte).
5. Rédige "aiConfidenceNote" en français en rappelant systématiquement qu'une photo ne permet pas de mesurer avec certitude les matières grasses de cuisson, sauces, assaisonnements ou densités exactes, et que cette estimation nécessite une vérification et validation manuelle par l'utilisateur pour plus de précision.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: mimeType || 'image/jpeg',
            data: cleanBase64,
          },
        },
        { text: prompt },
      ],
    },
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                estimatedGrams: { type: Type.NUMBER },
                handEquivalent: { type: Type.STRING },
                proteinG: { type: Type.NUMBER },
                carbsG: { type: Type.NUMBER },
                fatsG: { type: Type.NUMBER },
              },
              required: [
                'name',
                'estimatedGrams',
                'handEquivalent',
                'proteinG',
                'carbsG',
                'fatsG',
              ],
            },
          },
          proteinG: { type: Type.NUMBER },
          carbsG: { type: Type.NUMBER },
          fatsG: { type: Type.NUMBER },
          veggiesPortions: { type: Type.NUMBER },
          calories: { type: Type.NUMBER },
          dietaryAlert: { type: Type.STRING },
          aiConfidenceNote: { type: Type.STRING },
        },
        required: [
          'title',
          'items',
          'proteinG',
          'carbsG',
          'fatsG',
          'veggiesPortions',
          'calories',
          'dietaryAlert',
          'aiConfidenceNote',
        ],
      },
    },
  });

  const text = (response.text ?? '{}').trim();
  const raw = JSON.parse(text);

  const sanitizedItems = Array.isArray(raw.items)
    ? raw.items.map((item: any) => ({
        name: String(item?.name || 'Aliment détecté'),
        estimatedGrams: Math.max(0, Math.round((Number(item?.estimatedGrams) || 0) * 10) / 10),
        handEquivalent: String(item?.handEquivalent || 'Portion estimée'),
        proteinG: Math.max(0, Math.round((Number(item?.proteinG) || 0) * 10) / 10),
        carbsG: Math.max(0, Math.round((Number(item?.carbsG) || 0) * 10) / 10),
        fatsG: Math.max(0, Math.round((Number(item?.fatsG) || 0) * 10) / 10),
      }))
    : [];

  const proteinG = Math.max(0, Math.round((Number(raw.proteinG) || 0) * 10) / 10);
  const carbsG = Math.max(0, Math.round((Number(raw.carbsG) || 0) * 10) / 10);
  const fatsG = Math.max(0, Math.round((Number(raw.fatsG) || 0) * 10) / 10);
  const veggiesPortions = Math.max(0, Math.round((Number(raw.veggiesPortions) || 0) * 10) / 10);
  const computedCalories = Math.round(proteinG * 4 + carbsG * 4 + fatsG * 9);
  const calories = Math.max(0, Math.round(Number(raw.calories) || computedCalories));

  return {
    title: String(raw.title || 'Plat analysé par photo'),
    items: sanitizedItems,
    proteinG,
    carbsG,
    fatsG,
    veggiesPortions,
    calories,
    dietaryAlert: String(raw.dietaryAlert || 'Aucune'),
    aiConfidenceNote: String(
      raw.aiConfidenceNote ||
        'Estimation visuelle indicative : les huiles de cuisson, sauces et densités exactes ne sont pas mesurables sur photo. Une vérification et validation manuelle est nécessaire pour plus de précision.'
    ),
  };
}
