/**
 * Argentine CUIL (Código Único de Identificación Laboral) validator.
 *
 * CUIL uses the IDENTICAL AFIP mod-11 check-digit algorithm as CUIT (see src/lib/cuit.ts,
 * parseCuit). The genuine difference is semantic, not mathematical: a CUIL is a PERSON
 * identifier only — prefixes 30, 33, 34 identify legal entities (empresas) and can never
 * be a valid CUIL, even when the check digit is mathematically correct. validate_cuil
 * therefore wraps parseCuit and adds that entity-type rejection on top.
 */

import { parseCuit, type CuitParseResult } from "@/lib/cuit";

const LEGAL_ENTITY_PERSON_TYPES = new Set(["juridica", "juridica_alternativa"]);

export interface CuilValidationResult extends CuitParseResult {
  /** True when the input's prefix identifies a legal entity (30/33/34) — never a valid CUIL. */
  isLegalEntity: boolean;
}

/**
 * Validates an Argentine CUIL. Reuses parseCuit's mod-11 check-digit math, then rejects
 * any input whose prefix resolves to a legal-entity person type (juridica /
 * juridica_alternativa) — a CUIL only ever identifies an individual, regardless of
 * whether the check digit happens to be mathematically correct for that number.
 */
export function validateCuil(input: string): CuilValidationResult {
  const parsed = parseCuit(input);
  const isLegalEntity = LEGAL_ENTITY_PERSON_TYPES.has(parsed.personType);

  if (isLegalEntity) {
    return {
      ...parsed,
      valid: false,
      isLegalEntity: true,
      error:
        "Este es un CUIT de persona jurídica (empresa), no un CUIL válido. " +
        "El CUIL identifica únicamente a personas físicas.",
    };
  }

  return { ...parsed, isLegalEntity: false };
}
