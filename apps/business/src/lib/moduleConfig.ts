/**
 * Delegated to @ray-eg/shared — the canonical moduleConfig lives in
 * packages/shared/src/lib/moduleConfig.ts. This thin re-export keeps every
 * existing '@/lib/moduleConfig' import inside business working with zero
 * churn after the duplicated 1.5k-line copy was unified.
 */
export * from '@ray-eg/shared/lib/moduleConfig';
