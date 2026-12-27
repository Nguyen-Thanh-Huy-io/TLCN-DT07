import { ApiProperty } from '@nestjs/swagger';

/**
 * Pagination metadata
 */
export class PaginationMeta {
  @ApiProperty({ example: 1, description: 'Current page number' })
  page: number;

  @ApiProperty({ example: 10, description: 'Items per page' })
  limit: number;

  @ApiProperty({ example: 100, description: 'Total number of items' })
  total: number;

  @ApiProperty({ example: 10, description: 'Total number of pages' })
  totalPages: number;

  @ApiProperty({ example: true, description: 'Has previous page' })
  hasPreviousPage: boolean;

  @ApiProperty({ example: true, description: 'Has next page' })
  hasNextPage: boolean;
}

/**
 * Generic paginated response wrapper
 */
export class PaginatedResponse<T> {
  @ApiProperty({ type: [Object], description: 'Array of items' })
  items: T[];

  @ApiProperty({ type: PaginationMeta, description: 'Pagination metadata' })
  meta: PaginationMeta;
}

/**
 * Helper function to create paginated response
 *
 * @example
 * const users = await this.prisma.user.findMany({ skip, take });
 * const total = await this.prisma.user.count();
 * return createPaginatedResponse(users, total, page, limit);
 */
export function createPaginatedResponse<T>(
  items: T[],
  total: number,
  page: number = 1,
  limit: number = 10,
): PaginatedResponse<T> {
  const totalPages = Math.ceil(total / limit);

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages,
      hasPreviousPage: page > 1,
      hasNextPage: page < totalPages,
    },
  };
}
