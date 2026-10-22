// deno-fmt-ignore-file
// biome-ignore format: generated types do not need formatting
// prettier-ignore
import type { PathsForPages } from 'waku/router'

// prettier-ignore
type Page =
  | { path: '/appendix/benchmarks'; render: 'static' }
  | { path: '/appendix/cheatsheets'; render: 'static' }
  | { path: '/appendix/code-mapping'; render: 'static' }
  | { path: '/appendix/faq'; render: 'static' }
  | { path: '/appendix/glossary'; render: 'static' }
  | { path: '/appendix/learning-path'; render: 'static' }
  | { path: '/appendix/opensource-list'; render: 'static' }
  | { path: '/appendix/references'; render: 'static' }
  | { path: '/'; render: 'static' }
  | { path: '/introduction/getting-started'; render: 'static' }
  | { path: '/introduction/knowledge-map'; render: 'static' }
  | { path: '/introduction/structure'; render: 'static' }
  | { path: '/labs/benchmark-lab'; render: 'static' }
  | { path: '/labs/capstone-agentic-stack'; render: 'static' }
  | { path: '/labs/capstone-moe-serving'; render: 'static' }
  | { path: '/labs/chaos-lab'; render: 'static' }
  | { path: '/labs/deploy-pd-disaggregation'; render: 'static' }
  | { path: '/labs/deploy-production-maas'; render: 'static' }
  | { path: '/labs/deploy-single-node'; render: 'static' }
  | { path: '/labs/exercises'; render: 'static' }
  | { path: '/labs'; render: 'static' }
  | { path: '/labs/mini-inference-engine'; render: 'static' }
  | { path: '/labs/mini-radix-cache'; render: 'static' }
  | { path: '/labs/mini-speculative-decoding'; render: 'static' }
  | { path: '/labs/project-ideas'; render: 'static' }
  | { path: '/part1/attention-and-rope-deep-dive'; render: 'static' }
  | { path: '/part1/attention-family-cost-model'; render: 'static' }
  | { path: '/part1/constrained-decoding-deep-dive'; render: 'static' }
  | { path: '/part1/decoding-and-sampling'; render: 'static' }
  | { path: '/part1/determinism-and-batch-invariance'; render: 'static' }
  | { path: '/part1/diffusion-llm-inference'; render: 'static' }
  | { path: '/part1/hybrid-linear-attention'; render: 'static' }
  | { path: '/part1'; render: 'static' }
  | { path: '/part1/inference-math-toolkit'; render: 'static' }
  | { path: '/part1/kv-cache-management'; render: 'static' }
  | { path: '/part1/kv-compression-and-eviction'; render: 'static' }
  | { path: '/part1/long-context'; render: 'static' }
  | { path: '/part1/mla-deep-dive'; render: 'static' }
  | { path: '/part1/modern-architectures'; render: 'static' }
  | { path: '/part1/moe-architecture-deep-dive'; render: 'static' }
  | { path: '/part1/paged-attention-source-tour'; render: 'static' }
  | { path: '/part1/prefill-and-decode'; render: 'static' }
  | { path: '/part1/quantization'; render: 'static' }
  | { path: '/part1/sampling-strategies-deep-dive'; render: 'static' }
  | { path: '/part1/spec-decoding-math'; render: 'static' }
  | { path: '/part1/tokenizer-deep-dive'; render: 'static' }
  | { path: '/part1/training-vs-inference'; render: 'static' }
  | { path: '/part2/accelerators'; render: 'static' }
  | { path: '/part2/activation-memory-management'; render: 'static' }
  | { path: '/part2/backend-compatibility'; render: 'static' }
  | { path: '/part2/checkpoint-and-weight-loading'; render: 'static' }
  | { path: '/part2/collective-communication'; render: 'static' }
  | { path: '/part2/context-parallelism'; render: 'static' }
  | { path: '/part2/cuda-graph-and-compilation'; render: 'static' }
  | { path: '/part2/debugging-toolchain'; render: 'static' }
  | { path: '/part2/decode-optimization'; render: 'static' }
  | { path: '/part2/deployment-topologies'; render: 'static' }
  | { path: '/part2/edge-inference'; render: 'static' }
  | { path: '/part2/engine-internals'; render: 'static' }
  | { path: '/part2/engine-plugin-development'; render: 'static' }
  | { path: '/part2/engine-source-map'; render: 'static' }
  | { path: '/part2/engine-testing'; render: 'static' }
  | { path: '/part2/gpu-sharing-primitives'; render: 'static' }
  | { path: '/part2/heterogeneous-compute'; render: 'static' }
  | { path: '/part2'; render: 'static' }
  | { path: '/part2/kernel-deep-dive'; render: 'static' }
  | { path: '/part2/moe-serving-deep-dive'; render: 'static' }
  | { path: '/part2/multi-gpu-parallelism'; render: 'static' }
  | { path: '/part2/multimodal-kernels'; render: 'static' }
  | { path: '/part2/pd-disaggregation'; render: 'static' }
  | { path: '/part2/prefill-optimization'; render: 'static' }
  | { path: '/part2/scheduler-deep-dive'; render: 'static' }
  | { path: '/part2/single-gpu-tuning'; render: 'static' }
  | { path: '/part3/alerting-oncall'; render: 'static' }
  | { path: '/part3/batch-offline-serving'; render: 'static' }
  | { path: '/part3/capacity-planning'; render: 'static' }
  | { path: '/part3/control-plane-api'; render: 'static' }
  | { path: '/part3/cost-optimization'; render: 'static' }
  | { path: '/part3/embedding-rerank-serving'; render: 'static' }
  | { path: '/part3/gateway-routing-tenancy'; render: 'static' }
  | { path: '/part3/gateway-traffic-control'; render: 'static' }
  | { path: '/part3/guardrails-serving'; render: 'static' }
  | { path: '/part3/incident-management'; render: 'static' }
  | { path: '/part3'; render: 'static' }
  | { path: '/part3/kv-cache-infra'; render: 'static' }
  | { path: '/part3/large-scale-connections'; render: 'static' }
  | { path: '/part3/lora-adapter-serving'; render: 'static' }
  | { path: '/part3/maas-architecture'; render: 'static' }
  | { path: '/part3/metering-billing'; render: 'static' }
  | { path: '/part3/model-routing-and-cascade'; render: 'static' }
  | { path: '/part3/multi-region'; render: 'static' }
  | { path: '/part3/multi-tenant-scheduling'; render: 'static' }
  | { path: '/part3/multimodal-serving'; render: 'static' }
  | { path: '/part3/observability-data-pipeline'; render: 'static' }
  | { path: '/part3/observability-slo'; render: 'static' }
  | { path: '/part3/production-maas-architecture'; render: 'static' }
  | { path: '/part3/prompt-cache-semantics'; render: 'static' }
  | { path: '/part3/reliability-and-failover'; render: 'static' }
  | { path: '/part3/request-lifecycle'; render: 'static' }
  | { path: '/part3/scheduling-autoscaling'; render: 'static' }
  | { path: '/part3/security-governance'; render: 'static' }
  | { path: '/part3/semantic-caching'; render: 'static' }
  | { path: '/part3/service-mesh-llm'; render: 'static' }
  | { path: '/part3/slo-design'; render: 'static' }
  | { path: '/part3/streaming-implementation'; render: 'static' }
  | { path: '/part3/troubleshooting'; render: 'static' }
  | { path: '/part4/agentic-rl-inference'; render: 'static' }
  | { path: '/part4/build-from-scratch'; render: 'static' }
  | { path: '/part4/china-ecosystem'; render: 'static' }
  | { path: '/part4/cloud-maas-cases'; render: 'static' }
  | { path: '/part4/edge-cloud-collaboration'; render: 'static' }
  | { path: '/part4/engineer-competency'; render: 'static' }
  | { path: '/part4/engines-survey'; render: 'static' }
  | { path: '/part4/eval-quality-loop'; render: 'static' }
  | { path: '/part4'; render: 'static' }
  | { path: '/part4/kv-transfer-ecosystem'; render: 'static' }
  | { path: '/part4/maas-system-design'; render: 'static' }
  | { path: '/part4/model-release-canary'; render: 'static' }
  | { path: '/part4/open-problems'; render: 'static' }
  | { path: '/part4/opensource-contribution'; render: 'static' }
  | { path: '/part4/outlook-2027'; render: 'static' }
  | { path: '/part4/paper-readings'; render: 'static' }
  | { path: '/part4/performance-playbook'; render: 'static' }
  | { path: '/part4/reproduction-lab'; render: 'static' }
  | { path: '/part4/serving-frameworks'; render: 'static' }
  | { path: '/part4/trends-2026'; render: 'static' }
  | { path: '/reference/connector-api'; render: 'static' }
  | { path: '/reference/engine-config-dictionary'; render: 'static' }
  | { path: '/reference'; render: 'static' }
  | { path: '/reference/metrics-api'; render: 'static' }
  | { path: '/reference/model-sizing-cheatsheet'; render: 'static' }
  | { path: '/reference/openai-api'; render: 'static' }

// prettier-ignore
declare module 'waku/router' {
  interface RouteConfig {
    paths: PathsForPages<Page>
  }
  interface CreatePagesConfig {
    pages: Page
  }
}
