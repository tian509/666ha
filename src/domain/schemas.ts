import { z } from 'zod';
import { yuanToCents } from './rules';

export const CATEGORIES = ['教材书籍', '数码电子', '生活用品', '运动户外', '服饰鞋包', '其他'] as const;
export const CONDITIONS = ['全新', '九成新', '七成新', '有使用痕迹'] as const;

function hasAtMostTwoDecimals(value: number): boolean {
  return Math.abs(value * 100 - Math.round(value * 100)) <= 1e-6;
}

const priceSchema = z
  .number()
  .gt(0, '价格必须大于 0 元')
  .max(99999.99, '价格不能超过 99999.99 元')
  .refine(hasAtMostTwoDecimals, '价格最多保留两位小数')
  .transform((value) => yuanToCents(value));

export const createListingSchema = z
  .object({
    title: z.string().trim().min(2, '标题至少 2 个字').max(40, '标题最多 40 个字'),
    description: z.string().trim().min(2, '描述至少 2 个字').max(500, '描述最多 500 个字'),
    price: priceSchema,
    category: z.enum(CATEGORIES),
    condition: z.enum(CONDITIONS),
  })
  .transform(({ price, ...rest }) => ({ ...rest, priceCents: price }));

export type CreateListingParsed = z.infer<typeof createListingSchema>;

function optionalQuery<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => (value === undefined || value === '' ? undefined : value), schema);
}

export const listQuerySchema = z.object({
  q: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().max(40, '关键词最多 40 个字').optional(),
  ),
  category: optionalQuery(z.enum(CATEGORIES).optional()),
  status: optionalQuery(z.enum(['available', 'reserved', 'sold', 'all']).default('available')),
  page: optionalQuery(z.coerce.number().int('页码必须是整数').min(1, '页码至少为 1').default(1)),
  pageSize: optionalQuery(
    z.coerce
      .number()
      .int('每页条数必须是整数')
      .min(1, '每页至少 1 条')
      .max(50, '每页最多 50 条')
      .default(10),
  ),
});

export type ListQueryParsed = z.infer<typeof listQuerySchema>;
