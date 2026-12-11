import { Prisma } from '@prisma/client';

/** Serialize game state mutations for a character until the transaction ends. */
export async function lockCharacter(tx: Prisma.TransactionClient, characterId: string): Promise<void> {
  await tx.$queryRaw(Prisma.sql`SELECT id FROM "Character" WHERE id = ${characterId} FOR UPDATE`);
}
