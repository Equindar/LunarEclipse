import { Span, SpanStatusCode, trace } from '@opentelemetry/api';

export interface SpanOptions {
  attributes?: Record<string, string | number | boolean>;
}

const tracer = trace.getTracer('lunareclipse');

export async function withSpan<T>(
  name: string,
  callback: (span: Span) => Promise<T>,
  options?: SpanOptions,
): Promise<T> {
  return tracer.startActiveSpan(name, async (span) => {
    try {
      if (options?.attributes) {
        span.setAttributes(options.attributes);
      }

      return await callback(span);
    } catch (error) {
      span.recordException(
        error instanceof Error ? error : String(error),
      );

      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: error instanceof Error ? error.message : String(error),
      });

      throw error;
    } finally {
      span.end();
    }
  });
}
