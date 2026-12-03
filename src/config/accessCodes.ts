/**
 * Configuration protégée des codes d'accès CHIRONUTRITION (Systeme.io & Testeurs).
 *
 * RÈGLE ABSOLUE :
 * Ne jamais supprimer, modifier ou écraser les codes présents dans `TESTER_CODES`
 * lors de futures mises à jour de l'application. Vous pouvez uniquement y ajouter
 * de nouveaux codes si nécessaire.
 */

export const TESTER_CODES = [
  'SDAFREE1',
  'SDAFREE2',
  'SDAFREE3',
  'SDAFREE4',
  'SDAFREE5',
] as const;

/**
 * Codes d'accès clients délivrés sur la page de remerciement Systeme.io.
 * Pour ajouter un nouveau code client, ajoutez-le simplement dans ce tableau
 * (en majuscules, sans espaces superflus).
 */
export const CLIENT_ACCESS_CODES: readonly string[] = ['CSD-CHIROLIFE@26'];

/**
 * Structure extensible permettant d'associer un e-mail client spécifique
 * (et optionnellement un code unique généré par Systeme.io) sans toucher au reste de l'application.
 *
 * Exemple :
 * { email: 'jean.dupont@exemple.fr', accessCode: 'SYS-2026-001', label: 'Client VIP' }
 */
export interface AuthorizedClientEntry {
  email: string;
  accessCode?: string;
  label?: string;
}

export const AUTHORIZED_CLIENT_ENTRIES: readonly AuthorizedClientEntry[] = [];
