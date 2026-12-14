/** Query helpers shared by every list / detail that exposes "is this saved by my organization?". */

/** Prisma relation filter: only rows the organization saved (`saves` is the SavedItem relation on the row). */
export const savedByOrganization = (organizationId: string) => ({ saves: { some: { organization_id: organizationId } } }) as const;

/** Prisma select: whether the organization saved the row (at most one SavedItem row exists per organization and item). */
export const savedSelect = (organizationId: string) => ({ saves: { where: { organization_id: organizationId }, select: { id: true }, take: 1 } }) as const;

/** Replaces the selected `saves` relation by the boolean the API exposes. */
export const withIsSaved = <T extends { saves: unknown[] }>({ saves, ...row }: T): Omit<T, 'saves'> & { is_saved: boolean } => ({ ...row, is_saved: saves.length > 0 });
