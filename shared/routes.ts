import { z } from 'zod';
import { insertContextSchema, contexts, contextDataSchema, multivalueDataSchema, scalingMethod, scalingConfigSchema } from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

export const api = {
  contexts: {
    list: {
      method: 'GET' as const,
      path: '/api/contexts' as const,
      responses: {
        200: z.array(z.custom<typeof contexts.$inferSelect>()),
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/contexts/:id' as const,
      responses: {
        200: z.custom<typeof contexts.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/contexts' as const,
      input: insertContextSchema,
      responses: {
        201: z.custom<typeof contexts.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    update: {
      method: 'PUT' as const,
      path: '/api/contexts/:id' as const,
      input: insertContextSchema.partial(),
      responses: {
        200: z.custom<typeof contexts.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/contexts/:id' as const,
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
      },
    },
    upload: {
      method: 'POST' as const,
      path: '/api/contexts/upload' as const,
      responses: {
        200: z.object({
          objects: z.array(z.string()),
          attributes: z.array(z.string()),
          values: z.array(z.array(z.string())),
          isBinary: z.boolean(),
          uniqueValuesPerAttribute: z.record(z.string(), z.array(z.string())),
        }),
        400: errorSchemas.validation,
      },
    },
    scale: {
      method: 'POST' as const,
      path: '/api/contexts/scale' as const,
      input: z.object({
        multivalueData: multivalueDataSchema,
        scalingConfigs: z.array(scalingConfigSchema),
        name: z.string(),
        description: z.string().optional(),
      }),
      responses: {
        201: z.custom<typeof contexts.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
