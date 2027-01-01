import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, map } from 'rxjs';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

function asText(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (value instanceof Date) return value.toISOString();
  try {
    return JSON.stringify(value);
  } catch {
    return '';
  }
}

function matchesQuery(row: unknown, q: string) {
  if (!q) return true;
  return asText(row).toLowerCase().includes(q);
}

@Injectable()
export class ListPageInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest() as {
      method?: string;
      query?: Record<string, string | undefined>;
    };
    return next.handle().pipe(
      map((data) => {
        if ((request.method ?? 'GET').toUpperCase() !== 'GET' || !Array.isArray(data)) {
          return data;
        }
        const query = request.query ?? {};
        const q = (query.q ?? '').trim().toLowerCase();
        const wantsPage = query.page != null || query.pageSize != null;
        if (!q && !wantsPage) return data;
        const filtered = q ? data.filter((row) => matchesQuery(row, q)) : data;
        if (!wantsPage) return filtered;
        const page = Math.max(1, Number(query.page) || 1);
        const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(query.pageSize) || DEFAULT_PAGE_SIZE));
        const start = (page - 1) * pageSize;
        return {
          items: filtered.slice(start, start + pageSize),
          total: filtered.length,
          page,
          pageSize,
        };
      }),
    );
  }
}
