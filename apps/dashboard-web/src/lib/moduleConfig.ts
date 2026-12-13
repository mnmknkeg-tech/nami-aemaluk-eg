/**
 * Delegated to @ray-eg/shared — the canonical moduleConfig lives in
 * packages/shared/src/lib/moduleConfig.ts. Both dashboard-web and business
 * previously carried byte-identical 1.5k-line copies; this thin re-export
 * keeps every existing '@/lib/moduleConfig' import working with zero churn.
 */
export * from '@ray-eg/shared/lib/moduleConfig';
