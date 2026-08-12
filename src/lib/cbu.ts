/**
 * Argentine CBU (Clave Bancaria Uniforme) validator.
 *
 * CBU is a 22-digit bank account code, unrelated to the CUIT/CUIL mod-11 algorithm in
 * src/lib/cuit.ts. It is split into two independently-checksummed blocks:
 *   Block 1 (8 digits): bank code (3) + branch code (4) + check digit (1).
 *   Block 2 (14 digits): account number (13) + check digit (1).
 * Each check digit is computed by weighting the preceding digits with a fixed repeating
 * cycle and applying: DV = (10 - (weighted sum % 10)) % 10.
 *
 * Weight sequences and formula verified against:
 *   - Wikipedia (ES) "Clave Bancaria Uniforme": https://es.wikipedia.org/wiki/Clave_Bancaria_Uniforme
 *     (block 1 weights [7,1,3,9,7,1,3] on the first 7 digits; block 2 weights
 *     [3,9,7,1,3,9,7,1,3,9,7,1,3] on the first 13 digits — the repeating "9713"/"3971397139713"
 *     ponderador pattern), verified 2026-08-12.
 *   - Cross-checked against independent public CBU calculators describing the identical
 *     weight cycle and formula (CalcuSite, Servidos, Normadata CBU validators).
 */

const BLOCK1_WEIGHTS = [7, 1, 3, 9, 7, 1, 3];
const BLOCK2_WEIGHTS = [3, 9, 7, 1, 3, 9, 7, 1, 3, 9, 7, 1, 3];

function computeCheckDigit(digits: string, weights: number[]): number {
  const sum = weights.reduce((acc, weight, i) => acc + weight * Number(digits[i]), 0);
  return (10 - (sum % 10)) % 10;
}

export interface CbuValidationResult {
  valid: boolean;
  normalized: string;
  bankCode: string | null;
  branchCode: string | null;
  accountNumber: string | null;
  block1CheckDigit: string | null;
  block2CheckDigit: string | null;
  error?: string;
}

/**
 * Validates an Argentine CBU (22 digits). Strips all non-digit characters before
 * validating, so hyphens/spaces in the input are tolerated.
 */
export function validateCbu(input: string): CbuValidationResult {
  const normalized = (input ?? "").replace(/\D/g, "");

  const empty: Omit<CbuValidationResult, "valid" | "error"> = {
    normalized,
    bankCode: null,
    branchCode: null,
    accountNumber: null,
    block1CheckDigit: null,
    block2CheckDigit: null,
  };

  if (normalized.length === 0) {
    return { ...empty, valid: false, error: "CBU vacío." };
  }
  if (normalized.length !== 22) {
    return { ...empty, valid: false, error: `Debe tener 22 dígitos; recibí ${normalized.length}.` };
  }

  const block1 = normalized.slice(0, 8);
  const block2 = normalized.slice(8, 22);
  const bankCode = block1.slice(0, 3);
  const branchCode = block1.slice(3, 7);
  const block1CheckDigit = block1.slice(7, 8);
  const accountNumber = block2.slice(0, 13);
  const block2CheckDigit = block2.slice(13, 14);

  const result = {
    normalized,
    bankCode,
    branchCode,
    accountNumber,
    block1CheckDigit,
    block2CheckDigit,
  };

  const expectedBlock1Dv = computeCheckDigit(block1.slice(0, 7), BLOCK1_WEIGHTS);
  if (Number(block1CheckDigit) !== expectedBlock1Dv) {
    return {
      ...result,
      valid: false,
      error: `Dígito verificador del bloque 1 (banco + sucursal) inválido. Esperado: ${expectedBlock1Dv}, recibido: ${block1CheckDigit}.`,
    };
  }

  const expectedBlock2Dv = computeCheckDigit(block2.slice(0, 13), BLOCK2_WEIGHTS);
  if (Number(block2CheckDigit) !== expectedBlock2Dv) {
    return {
      ...result,
      valid: false,
      error: `Dígito verificador del bloque 2 (cuenta) inválido. Esperado: ${expectedBlock2Dv}, recibido: ${block2CheckDigit}.`,
    };
  }

  return { ...result, valid: true };
}
