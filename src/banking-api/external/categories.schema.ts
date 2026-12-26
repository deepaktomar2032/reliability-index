import { z } from 'zod'

import { CategoryGroup } from 'src/shared/enums/category-group.enum'

import { GetDictionariesMerchantCategoriesResponse } from './banking-api.zod'
import type { CategoryRow } from './responses.types'

export const CategoryRowSchema = GetDictionariesMerchantCategoriesResponse.shape.categories
    .unwrap()
    .element.required()
    .extend({ code: z.string().min(1), name: z.string().min(1), group: z.enum(CategoryGroup) })

export const CategoriesResponseSchema = z.object({
    categories: z
        .array(CategoryRowSchema)
        .min(1)
        .superRefine((categories: CategoryRow[], context: z.RefinementCtx): void => {
            const seenCodes: Set<string> = new Set<string>()

            categories.forEach((category: CategoryRow, index: number): void => {
                if (seenCodes.has(category.code)) {
                    context.addIssue({ code: 'custom', message: 'duplicate_category_code', path: [index] })
                }

                seenCodes.add(category.code)
            })
        })
})
