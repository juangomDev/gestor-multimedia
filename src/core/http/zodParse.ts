import { type ZodType } from 'zod';

/**
 * Error explícito de contrato cuando una respuesta HTTP del backend no cumple
 * el schema Zod esperado por `gestor-multimedia` v3.
 */
export class ContractValidationError extends Error {
  public readonly contractName: string;
  public readonly issues: string[];

  constructor(contractName: string, issues: string[]) {
    super(`Contrato inválido (${contractName}): ${issues.join('; ')}`);
    this.name = 'ContractValidationError';
    this.contractName = contractName;
    this.issues = issues;
  }
}

/**
 * Valida y transforma un payload HTTP desconocido contra un schema Zod en el borde.
 * Convierte cualquier desajuste de contrato en un error detectable de inmediato.
 */
export function parseContract<T>(schema: ZodType<T>, raw: unknown, contractName: string): T {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.map(
      (i) => `${i.path.join('.') || '<root>'}: ${i.message}`
    );
    throw new ContractValidationError(contractName, issues);
  }
  return parsed.data;
}
