import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import {
    defaultResource,
    resourceFromAttributes,
} from '@opentelemetry/resources';
import { NodeSDK } from '@opentelemetry/sdk-node';

import type { MonitoringHandle } from './types/MonitoringHandle.js';
import { MonitoringOptions } from './types/MonitoringOptions.js';

export async function initializeMonitoring(
  options: MonitoringOptions,
): Promise<MonitoringHandle> {
  const resource = defaultResource().merge(
    resourceFromAttributes({
      'service.name': options.serviceName,
      ...(options.serviceVersion && {
        'service.version': options.serviceVersion,
      }),
      ...(options.environment && {
        'deployment.environment.name': options.environment,
      }),
    }),
  );

  const sdk = new NodeSDK({
    resource,
    traceExporter: new OTLPTraceExporter({
      url: options.endpoint,
    }),
  });

  sdk.start();

  return {
    status: 'active',
    endpoint: options.endpoint,
    shutdown: async () => {
      await sdk.shutdown();
    },
  };
}
