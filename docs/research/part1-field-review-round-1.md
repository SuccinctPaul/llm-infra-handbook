# 第一部分（第 1–6 章）字段级逐段审阅

> 审阅目标：让作者可以按 `文件:行号 → 字段类型 → 问题 → 可直接替换文本 → 验收标准` 逐段优化，而不是只得到章节级总评。
>
> 范围：第 1–6 章主章，以及直接支撑主章的深挖页。未改动正文。

## 0. 审阅基线

- 全库 `node scripts/validate.mjs --json`：250 页，0 error / 0 warn / 0 info / 0 known。
- 本轮问题主要属于人工事实、可复现性、版本语义、公式适用范围和字段级教学错误。
- 级别定义：
  - **P0**：代码/公式会直接误导或无法运行；或者未经核实的事实会改变生产决策。
  - **P1**：需要补条件、来源、版本或实验方法，否则读者会过度外推。
  - **P2**：表达、字段组织、扫读和教学闭环问题。

## 1. 先修 P0 清单

### 1.1 MiniGQA 不是因果解码器

- **位置**：`src/pages/part1/modern-architectures.mdx:228-285`
- **字段**：Python 代码 / 使用示例
- **问题**：`F.scaled_dot_product_attention` 没有传 `is_causal=True`，也没有传 causal mask。代码作为“Llama 式解码器”会允许位置 `t` 读取未来位置，算法语义错误；形状正确不能证明注意力正确。
- **规则**：人工清单 2；TXT 教学要求。
- **最小替换**：

```python
out = F.scaled_dot_product_attention(
    q.transpose(1, 2),
    k.transpose(1, 2),
    v.transpose(1, 2),
    is_causal=True,
)
```

并在代码后增加未来泄漏测试：固定 `x[:, :t+1]`，改变 `x[:, t+1:]`，断言位置 `t` 的输出不变。
- **验收**：代码可运行；未来 token 测试通过；失败时明确打印“causal mask 未生效”。

### 1.2 softmax 数值稳定性中的 FP16 溢出阈值错误

- **位置**：`src/pages/part1/attention-and-rope-deep-dive.mdx:63-70`
- **字段**：公式 / 数字 / 数值稳定性结论
- **问题**：文中“FP16 下 `exp(88)` 才溢出”错误。FP16 最大有限值为 65504，`ln(65504)≈11.09`，直接计算 `exp(x)` 在约 `x>11.09` 时就可能溢出；实际阈值取决于实现和中间精度。
- **规则**：SRC-011；人工清单 1。
- **最小替换**：

> FP16 最大有限值是 65504，因此直接计算 `exp(x)` 在 `x > ln(65504) ≈ 11.09` 时可能溢出。工程实现先减去行内最大值，并通常用 FP32 累加；实际阈值以目标框架的 dtype 测试为准。

补充：

```python
import torch
limit = torch.finfo(torch.float16).max
print(limit, torch.log(torch.tensor(limit, dtype=torch.float32)))
```

- **验收**：同时测试 naive softmax、减 max softmax 和 FP32 reference；误差和溢出行为可复现。

### 1.3 MLA 权重数字把单 rank 分片写成全模型

- **位置**：`src/pages/part1/mla-deep-dive.mdx:101-109`
- **字段**：显存数字 / 部署结论
- **问题**：`671B FP8 权重约 19.5 GiB` 只在 EP=32 的单 rank 权重分片假设下成立。全模型 FP8 约 625 GiB，且还未计 scale、metadata、workspace 和运行时预留。
- **规则**：SRC-011。
- **最小替换**：

> `671B × 1 byte ÷ 32 ≈ 19.5 GiB` 是 **EP=32 单 rank 的 FP8 权重分片**，不是模型总权重。全模型 FP8 粗估约 `625 GiB`；实际部署还要加入 scale、metadata、workspace、KV Cache 和安全水位。

- **验收**：正文同一表同时列“全量权重”和“每 rank 分片”，并明确 EP、TP、dtype 和未计入项。

### 1.4 MoE 专家负载示例与 EP=144 理论设定不匹配

- **位置**：`src/pages/part1/moe-architecture-deep-dive.mdx:158-170`
- **字段**：Python 示例 / 数字解释
- **问题**：`counts` 数组只有 32 个 rank，却被用来解释 EP=144、1.78 专家/卡和 2.3×；样本维度与理论设定不一致，“同一量级”论证不成立。
- **规则**：人工清单 2；SRC-011。
- **最小替换**：

> 下面的 `counts` 是 32-rank 教学样本，只用于演示 `max/mean` 的偏斜指标，不能与 EP=144 的理论值比较。若要验证 EP=144，请提供 144-rank 的实际专家计数，并注明是否排除共享专家。

- **验收**：数组长度、EP 度、专家映射和输出解释一致；读者可以用输入手算输出。

### 1.5 第 1 章的 Qwen3-Next / DeepSeek-V4 数字缺证据边界

- **位置**：`src/pages/part1/modern-architectures.mdx:25-26,107-129,152-172`
- **字段**：TL;DR 数字 / 模型对比表 / 未来模型结论
- **问题**：Qwen3-Next“3:1、KV=全注意力 1/4”和 DeepSeek-V4“1M、KV=10%、FLOPs=27%”是会影响架构选择的高影响数字，缺少紧邻的一手来源、模型配置、基线和版本；混合线性状态大小也不能仅由 `3:1` 直接推出 KV=1/4。
- **规则**：SRC-003、SRC-011。
- **最小替换**：

> Qwen3-Next 的 `3:1` 只表示混合层比例；KV 占比必须按 GDN 状态大小和全注意力层逐层计算，不能直接等同于 `1/4`。DeepSeek-V4 的 `10%/27%` 仅限技术报告中相对 V3.2、1M 上下文的模型侧口径，不等于目标引擎的实测收益。

- **验收**：每个数字就近有官方 URL、模型版本、上下文长度、基线和口径；无法逐项复核则删除数字。

### 1.6 第 2 章 TL;DR 把一阶上界写成物理定律

- **位置**：`src/pages/part1/prefill-and-decode.mdx:19-24`
- **字段**：TL;DR / Roofline 数字 / 容量结论
- **问题**：`1 FLOP/Byte`、`295`、`209 token/s`、`128k=16 GiB` 和“并发上限就是显存除 KV”均缺硬件、精度、batch、有效带宽、权重、workspace、碎片和安全水位；“超过必然发生 batching”会误导实测解释。
- **规则**：SRC-011。
- **最小替换**：

> 以下数字是 H100、8B、FP16、batch=1、完整权重读取、峰值带宽且忽略运行时开销的一阶 Roofline 上界。实测、量化和 batching 需要按实际字节账重算。并发粗估应使用：
>
> `（可用显存 − 权重 − workspace − 安全预留 − 碎片）÷ 每请求 KV`

- **验收**：TL;DR 每个数字带完整前提；不使用“物理天花板”“并发上限就是”等无条件表述。

### 1.7 第 2 章的 `world` 同时承载 TP/EP/DP

- **位置**：`src/pages/part1/inference-math-toolkit.mdx:95-180`
- **字段**：容量计算脚本 / 输出解释
- **问题**：`world` 隐含 TP/EP/DP，671B MLA 示例的 19.5 GiB 只在 EP=32 单 rank 分片下成立；`cluster=192` 是理想容量，不是可部署吞吐。缺参数校验，读者容易将 world size 与并行维度混用。
- **规则**：人工清单 2；SRC-003。
- **最小替换结构**：

```python
def capacity(*, tp, ep, dp, kv_bytes_per_request, usable_kv_bytes):
    assert tp >= 1 and ep >= 1 and dp >= 1
    world = tp * ep * dp
    # 输出中明确：per-rank weight shard、pure-KV request capacity、world size
```

同时分别给 GQA+TP 和 MLA+EP+DP 两个输入/输出案例。
- **验收**：两案例可独立手算；脚本拒绝混用 `world`、`tp`、`ep`、`dp`；不把纯 KV 容量比写成吞吐比。

## 2. 第 1 章逐段字段清单

### 2.1 现代架构主章

| 位置 | 字段 | 级别 | 问题 | 最小改法 | 验收 |
|---|---|---:|---|---|---|
| `modern-architectures.mdx:21-32` | TL;DR/决策表 | P1 | 六条结论把“架构选择”压成普遍规则；Dense/MoE/扩散均没有模型与负载前提 | 增加“适用前提”列；把“默认”改“在本书算例中” | 每条结论可追溯到公式或实验 |
| `:58-61` | Dense 定义 | P2 | “2023 年后默认 GQA”“Llama3/Qwen2.5 均采用”过宽 | 改为“许多近年开源 decoder 采用 GQA；以具体 config 为准” | 给 model config 链接 |
| `:65-73` | MoE 机制结论 | P1 | “MoE 省带宽/不省带宽”依 batch、权重驻留和 EP 通信 | 保留三本账：总权重、active 权重、通信；将结论条件化 | 给 batch/EP 反例 |
| `:96-105` | NSA/DSA 数字 | P1 | `9×`、top-k、头数没有模型/硬件/上下文/batch/指标 | 表格增加来源、模型、硬件、上下文、batch、指标、是否本机复测 | 读者可定位原文并复算 |
| `:109-129` | DeepSeek-V4 段落 | P0/P1 | 技术报告数字与引擎实测混在同一段；训练侧 mHC/Muon 与部署侧结论切换过快 | 加“模型侧账 / 引擎侧待测”标签；训练侧内容移到附注 | 每个数字有一手来源和对比基线 |
| `:152-156` | dLLM 收益 | P1 | “数百至上千 token/s”缺采样步数、硬件、质量阈值 | 删除吞吐数字，改成测量方法 | 无无条件吞吐数字 |
| `:200-206` | seq2seq 表格/论断 | P1 | “encoder 与 decoder 不能同批”是实现约束，不是模型普遍定律 | 改“通常分开建模；是否同批由 KV/mask/kernel 实现决定” | 给一个实现例外或官方实现锚点 |
| `:228-285` | MiniGQA+MoE 代码 | P0 | 缺 causal mask | 加 `is_causal=True` 和未来泄漏测试 | 测试通过且输出 shape 保持 |

### 2.2 第 1 章深挖页

| 页面/位置 | 字段 | 级别 | 问题与最小改法 |
|---|---|---:|---|
| `attention-and-rope-deep-dive.mdx:49-51` | RoPE 配置论断 | P0 | “训练长度之外必须显式 `--rope-scaling`”不适用于原生长上下文模型；改为按 model config/引擎文档确认 |
| `attention-and-rope-deep-dive.mdx:57-61` | attention sink 规则 | P1 | “首 4 token 绝不能驱逐”仅适用于特定 StreamingLLM 设置；改为目标模型评测决定保留数量 |
| `attention-and-rope-deep-dive.mdx:91-118` | 验证代码 | P2 | 只验证 KV 公式/旋转封闭性，没有验证 softmax 稳定性和 sink；要么改标题，要么补测试 |
| `attention-and-rope-deep-dive.mdx:143-157` | 布局/YaRN/互联结论 | P1 | HND/NHD、2–4 倍、swap 翻转等依实现/硬件；给 backend、质量指标、带宽和来源 |
| `moe-architecture-deep-dive.mdx:60-65` | MoE 均衡结论 | P1 | “2024 后标准做法”“与质量解耦”过度推广；限定为 DeepSeek-V3 报告的方案 |
| `moe-architecture-deep-dive.mdx:77-93` | 偏斜公式 | P1 | `skew/slots` 是启发式，不是 EPLB 上限；输出字段改为 `heuristic_only` |
| `moe-architecture-deep-dive.mdx:105-113` | 专家量化 | P1 | “95%+权重”“FFN 不敏感”缺 ablation；改为模型配置下的待验证假设 |
| `moe-architecture-deep-dive.mdx:118-134` | 模型结构/甜点参数 | P1 | Qwen/Kimi/GPT-OSS 结构和 `128–384/top-k=8` 缺 tag/config；改为候选起点 |
| `mla-deep-dive.mdx:9-10` | MLA 总结 | P1 | “高并发 decode 反而更快”是实测结论，不能由矩阵吸收直接推出 |
| `mla-deep-dive.mdx:42-79` | MLA 公式/4–5× | P1 | 忽略新增投影、RoPE 分支、workspace；限定为纯 KV 账本，不称公平性能基准 |
| `mla-deep-dive.mdx:111-161` | DP-Attention/DCP | P1 | `ag_rs/a2a`、通信次数和“零通信”依 vLLM 版本；绑定 tag/source，改为通信图 |
| `mla-deep-dive.mdx:171-184` | 伪码 | P1 | 缺序列维度，容易被误读为可运行实现；写 `C:[L,d_c]` 并标“形状伪码” |
| `mla-deep-dive.mdx:204-209` | LoRA 结论 | P1 | “只能在吸收之后”过绝对；区分固定 adapter 可离线合并与动态 adapter |
| `kv-architecture-ledger-deep-dive.mdx:13-30` | 总公式 | P1 | 四变量公式不适用于 MLA/线性状态；首屏标明适用范围 |
| `kv-architecture-ledger-deep-dive.mdx:95-111` | 状态/token | P1 | `0` 应改为“新增历史存储近似 0；仍有状态更新计算” |
| `kv-architecture-ledger-deep-dive.mdx:124-164` | SWA/脚本 | P1 | 混合全局层、粗略 MLA 数字和脚本输出未统一；按层拆账并统一 68.6 KiB |
| `inference-math-toolkit.mdx:28-84` | 性能公式 | P1 | “必须读一遍权重”“显存/KV=并发”“60–70%利用率”均需列近似前提、P50/P90/P99 和反例 |
| `inference-math-toolkit.mdx:95-180` | 容量脚本 | P0 | world/TP/EP/DP 语义混用；拆参数、加断言和两个独立案例 |
| `inference-math-toolkit.mdx:193-208` | 速查公式 | P1 | 缺 `max(compute, bytes/effective_bw)`、排队和安全余量；改为上界公式 |

## 3. 第 2 章逐段字段清单

| 位置 | 字段 | 级别 | 问题 | 最小改法 | 验收 |
|---|---|---:|---|---|---|
| `prefill-and-decode.mdx:19-24` | TL;DR | P0 | 一阶估算被写成普遍事实 | 增加 H100/8B/FP16/batch=1/忽略项前提 | 数字可复算、不可外推 |
| `:55-68` | Roofline 公式 | P1 | 989 TFLOPS、3.35 TB/s 缺来源；209 是理想估算而非物理天花板 | 标“一阶估算”，给官方规格和有效带宽 | 读者能区分峰值/有效值 |
| `:70-80` | prefill 计算 | P1 | `2×参数×token` 漏掉 attention/MLP 细节；“必然 compute-bound”过宽 | 标“权重读取一阶估算”；完整 FLOP 交给脚本/profile | profile 可证伪 |
| `:82` | 调度公式 | P1 | `n*` 未定义，读者不能复算 | 定义变量、单位并给数值例；否则删除复杂公式 |
| `:94-111` | KV 表 | P1 | 不同模型对比、未计权重/TP/碎片；“4–5 倍”容易外推 | 标“纯 KV、指定 config、FP16” | 表外结论不超过算例 |
| `:117-118` | 排队公式 | P1 | M/M/1 只适用于稳态单服务台近似；9×是平均等待/服务比 | 写清适用条件，区分平均/P99 |
| `:150-169` | Python/nsys | P1 | vLLM 入口、flag、日志形态未固定版本 | 固定 tag/CUDA/driver；给 `--help` 查询和失败路径 |
| `:173-181` | 测量表 | P1 | 用 ITL×权重字节反推带宽忽略 KV、batch、重叠/量化；“线性”不普遍 | 记录 ISL/OSL、batch、权重+KV 字节，用 Nsight 交叉验证 |
| `:122-137` | goodput 定义 | P1 | request-goodput 与 token-goodput混用风险 | 明确定义 `request-goodput=requests/s×达标率`，token-goodput另定义 |

## 4. 第 3 章与深挖页字段清单

### 4.1 KV Cache 主章

| 位置 | 字段 | 级别 | 问题 | 最小改法 | 验收 |
|---|---|---:|---|---|---|
| `kv-cache-management.mdx:19-30` | TL;DR/默认表 | P1 | block=16、V1 recompute、prefix cache 默认、SGLang flags 均版本敏感 | 页首列版本/tag/日期；16 只作算例；每行给官方锚点 | `--help` 与正文一致 |
| `:54-60` | 碎片公式 | P1 | “外部碎片基本消失”“降两个数量级”过泛；3.8%与上界7.2%混淆 | 区分示例、尾块上界和 allocator 依赖 |
| `:81-94` | 静态批浪费 | P1 | `1−E[OSL]/E[max]`只适用于 Uniform(100,900), batch=32 的等待模型；Orca 数字缺原文口径 | 写清假设，不称一般 GPU 浪费，补论文页码 |
| `:98-132` | vLLM/SGLang对比 | P1 | 当前实现会演进；“O(1)”“递归LRU”“任意长度”不能跨版本泛化 | 标“指定版本简化模型”，固定 commit，改为“实现允许的对齐粒度” |
| `:136-157` | 命中率/公式 | P1 | 60–95%范围和 <20% 门槛无流量/版本；`1−不同前缀/总token`分母未定义 | 改测量方法；定义渲染后 token、块粒度、实例路由、窗口 |
| `:162-167` | 分层结论 | P1 | Redis/SSD/对象存储不应同一 L3；“DRAM比SSD快两个数量级、最优下一站”缺口径 | 拆介质，给延迟/带宽/SLO测量表 |
| `:171-181` | 抢占 | P1 | 默认 recompute、swap 行为无版本/source | 绑定 vLLM tag/source；用重算时间与互联带宽实测选择 |
| `:208-234` | BlockAllocator | P0 | `self.free` 同时是 list 和方法名，实例属性遮蔽方法；`alloc.free(...)` 运行时 TypeError；也没有真正实现共享块 | 改名 `free_blocks` 和 `release`；明确仅演示分配/释放 |
| `:236` | 输出判据 | P2 | 只验证 `7 1`，没有释放和 OOM 路径 | 增加 release 后恢复 100、OOM 断言 |

### 4.2 PagedAttention 源码页

| 位置 | 字段 | 级别 | 问题 | 最小改法 |
|---|---|---:|---|---|
| `paged-attention-source-tour.mdx:9-87` | 类名/路径/行为 | P1 | 无 vLLM/SGLang commit；CoW、swap、lpm、尾块复用行为写成通用事实 | 固定 commit；伪码标概念；尾块改为“完整块复用通常按对齐粒度决定” |
| `:69-73` | CoW 数字 | P1 | 640 KiB可由假设算出，但“比重算便宜两个数量级”无 benchmark | 保留字节计算，删除收益结论，补 microbenchmark |
| `:91-107` | 调度/命中模型 | P1 | 单线程事件循环、`S/(S+x)`、cache-aware行为缺定义和版本 | 定义 S/x，补 source/trace |
| `:113-130` | Prometheus 命令 | P1 | 指标名和分母语义未固定；`hits/(hits+queries)`可能算错 | 先 curl `/metrics`，按实际分母计算；无匹配给失败路径 |
| `:139-148` | 调参表 | P1 | 20%门槛、副本 1/N、flag 跨引擎版本敏感 | 改“待测起点”，每行写引擎/版本/验证命令 |

### 4.3 链式哈希页

| 位置 | 字段 | 级别 | 问题 | 最小改法 |
|---|---|---:|---|---|
| `kv-chain-hash-deep-dive.mdx:28-51` | 哈希公式 | P1 | `H(prev||tokens)`是概念简化，实际可能含 salt/metadata | 明确概念模型，绑定实现协议 |
| `:53-79` | 驱逐结论 | P1 | page 驱逐不必然级联失效，取决于是否保留父哈希 metadata | 改成条件性结论，给可保留 metadata 的路径 |
| `:92-115` | Python toy hash | P1 | `bytes(tokens)`只支持 0–255，真实 token ID 可大于255 | 用字符串/定长整数编码；说明 toy hash 不等同引擎协议 |

## 5. 第 4 章与深挖页字段清单

### 5.1 解码主章

| 位置 | 字段 | 级别 | 问题 | 最小改法 |
|---|---|---:|---|---|
| `decoding-and-sampling.mdx:19-24,104` | TL;DR/推理模型 | P1 | temperature=0、100%违约、14分钟均缺引擎/硬件/batch/SLO前提 | 写明“指定引擎 + 70B/8×H100/FP16/b=1/41.8ms算例”，删除无条件100% |
| `:38-57` | 采样表 | P1 | 典型值和 processor 顺序没有模型/任务/引擎条件 | 改“示例起点”，注明顺序以版本实现为准 |
| `:77-87,195` | 结构化输出 | P1 | 约束保证可解析需限定成功编译/未截断；`finish_reason=stop`并非保证；422语义敏感 | 验收同时检查 HTTP、JSON parse、schema validation、finish_reason |
| `:95-122` | reasoning/计费/投机 | P1 | reasoning 字段、同价计费、思考是否进入上下文、接受率更高均非通用事实 | 按供应商/模型/引擎分表，禁止由“更尖锐”推出更高接受率 |
| `:126-152` | 容量表/P-D公式 | P1 | KV池容量未扣权重/workspace/安全水位；28k/41.8ms/1500 tok/s/P99 10×无完整来源 | 列可用池假设，数字改“待测算例”，补硬件/版本/batch/SLO |
| `:156-195` | 配置/curl | P1 | vLLM/SGLang flags 和 422 行为未固定；成功判据没有 schema 校验 | 固定 tag；增加 `jq`/schema validator；测试成功、length 截断、schema 失败 |

### 5.2 采样策略页

| 位置 | 字段 | 级别 | 问题 | 最小改法 |
|---|---|---:|---|---|
| `sampling-strategies-deep-dive.mdx:25-33` | top_a 定义 | P0 | `p_i >= p_max-a` 很可能与主流实现语义相反；不能写成通用公式 | 改为“按目标实现定义；常见形式为 `p_i >= a·p_max`”，给版本/源码 |
| `:13-16,154-166` | processor 顺序 | P0 | softmax、重复惩罚、temperature、min_p 顺序混乱；min_p通常依 temperature 后概率 | 统一概念顺序：logits processors → temperature → softmax/probability truncation → RNG，并注明实现可变 |
| `:108-118` | 结构化 profile | P0 | “temperature/top_k/top_p/min_p 全部不起作用”错误；合法集合大于1时仍会影响分布 | 改为“mask 后若仍有多个合法 token，采样参数继续生效；单一后继或强制 greedy 才固定” |
| `:65-78` | cache/采样结论 | P1 | temperature不直接改变同一 prompt 的 KV 前缀命中；cache key 还可能含模型/adapter/租户/模板/版本 | 区分 prompt KV、后续多轮前缀和结果缓存；做同 prompt 不同 temperature A/B |
| `:80-166` | 投机/水印/约束 | P1 | 截断与 mask 后的接受率方向、watermark 顺序、阈值均非跨实现事实 | 固定算法/版本；报告合法率、α、S(k)、TPOT 和误报漏报 |

### 5.3 投机解码数学页

| 位置 | 字段 | 级别 | 问题 | 最小改法 |
|---|---|---:|---|---|
| `spec-decoding-math.mdx:13-51` | 公式/阈值 | P1 | `α≥0.6`不是数学必要条件；`S>1.15`是经验线而非来源 | 改“实验筛选起点”；任何配置都计算/实测 S(k) |
| `:53-66` | 数值表 | P1 | 理想模型算例，不代表 E2E/goodput | 标假设；实测单列 draft/verify 时间、batch、SLO |
| `:89-101` | 经验结论 | P1 | α 与温度/任务/位置/batch有关；“n-gram生产首选”无条件 | 改为待测假设，提供 α 曲线 |
| `:118-137` | 命令/指标 | P1 | flag 和 metrics 分母未固定；缺样本量、置信区间、失败路径 | 固定版本；报告 accepted/draft、α、TPOT、P99、goodput、方差 |
| `:152-157` | 边界条件 | P1 | 验证成本恒1、tokenizer必须逐字节一致过宽 | 限定为标准无损算法；按引擎兼容约束验证 |

### 5.4 半自回归前沿页

- **位置**：`half-autoregressive-spec-decoding-deep-dive.mdx:15-77,86-119`
- **级别**：P0
- **问题**：DFlash/DSpark、suffix decay、DeepSeek-V4 Flash/Pro、DeepSpec 等性能数字主要依赖二手 AI Beat；正文写成 DeepSeek 官方发布，但缺论文/官方原文、模型、硬件、ISL/OSL、并发、SLO、样本量。
- **最小替换**：

> 截至核验日期未找到可公开复核的一手论文或官方报告。以下只保留机制层摘要，不将性能数字用于生产决策。删除所有未逐项核实的百分比、延迟、TB 数字；若保留，必须补论文/官方 URL、模型、硬件、负载、SLO、样本量和统计方法。

- **验收**：一手来源与每个数字逐项对应；否则页面不含确定性能数字。toy 脚本另加 `alpha==1` 边界和 assert，并明确它只验证数学模型。

## 6. 统一逐段优化模板

每个高风险段落按以下字段重写：

```text
[字段类型] 定义 / 论断 / 数字 / 公式 / 命令 / 表格 / 代码 / 链接
[适用范围] 模型、引擎、版本、硬件、负载、SLO
[证据等级] derived / measured / paper / vendor / community
[原文问题] 具体指出过度外推、错误、缺条件或不可执行点
[替换文本] 一到三句可直接放回正文的版本
[验证动作] 命令、源码行、公式复算或实验
[通过标准] 读者能观察到什么；失败时查什么
```

### 性能数字字段的最小完整格式

```text
口径：vLLM <tag> / CUDA <x> / driver <x> / H100 SXM×8
模型：<model + revision>；量化：<dtype>
负载：ISL <分布> / OSL <分布> / concurrency <x>
SLO：TTFT P99 <x> ms；ITL P99 <x> ms
结果：<数字>；统计：n=<x>，中位数/置信区间
来源：官方/论文/本机复测 + 可访问链接
边界：不可外推到 <明确场景>
```

### 命令/代码字段的最小完整格式

每个代码块后必须有：

1. 环境与版本；
2. 预期输出；
3. 至少一条失败路径；
4. 产物或指标位置；
5. 若是伪代码，标题明确写“形状伪码/概念代码”，不能与可运行示例混排。

## 7. 本批次修复顺序

1. `attention-and-rope-deep-dive:63-70` FP16 溢出错误；
2. `modern-architectures:228-285` causal mask；
3. `kv-cache-management:208-234` BlockAllocator 同名遮蔽；
4. `sampling-strategies-deep-dive` 的 top_a、processor 顺序、结构化采样结论；
5. `mla-deep-dive:101-109` 权重分片口径；
6. `moe-architecture-deep-dive:158-170` EP 样本错配；
7. 第 1–2 章 TL;DR 的无条件数字；
8. 半自回归页所有未经一手核实的性能数字；
9. 统一版本快照和性能数字模板；
10. 再做第 5–6 章和全书其它部分的同级字段审阅。

## 8. 当前分区评分

| 页面/分区 | A结构 | B扫读 | C语气 | D教学 | E单一事实来源 | F链接/锚点 |
|---|---:|---:|---:|---:|---:|---:|
| 第 1 章主章 | 4 | 4 | 4 | 3 | 2 | 4 |
| 第 2 章主章 | 4 | 4 | 4 | 3 | 3 | 4 |
| 第 3 章主章 | 4 | 4 | 4 | 3 | 3 | 4 |
| 第 4 章主章 | 4 | 4 | 4 | 3 | 2 | 4 |
| 第 1 章深挖集合 | 4 | 4 | 4 | 3 | 2–3 | 4 |
| 第 3–4 章深挖集合 | 4 | 4 | 4 | 3 | 1–3 | 4 |

任一维低于 4 都是必修项；当前最严重的是：可执行性 D=3、单一事实来源 E≤3。

## 9. 第 5 章字段清单：长上下文

| 位置 | 字段 | 级别 | 问题 | 最小改法 | 验收 |
|---|---|---:|---|---|---|
| `long-context.mdx:19-24` | TL;DR数字 | P0 | `1M=128 GiB`、`CP=4约30ms`、`10–15ms计算`、`FP8基本不变`缺硬件/拓扑/实现口径；“需≥2张80GB卡专放KV”还忽略权重和预留 | 改为指定 Llama-3.1-8B/FP16/纯KV算例；明确部署卡数必须再加权重、workspace、KV水位 | 每个数字可由正文前提复算；不再写“专放KV”作为部署建议 |
| `:51-64` | 成本公式/数字 | P1 | 30k交叉点、32k→128k总FLOPs约10×没有逐项FLOP推导；MLA与8B GQA跨模型比较 | 增加 attention/linear FLOP分解和假设；将4–5×标成跨模型纯账本，不作性能结论 | 读者可用脚本复算交叉点和增长倍数 |
| `:66-81` | FlashAttention表 | P1 | v1–v4与硬件映射、d=64/256收益没有版本/论文/实测；“所有现代引擎默认后端”过宽 | 加版本/硬件/源码来源；“默认”改“常见后端” | 每代至少一个官方/论文链接和测量条件 |
| `:83-96` | 稀疏路线 | P1 | “生产成熟”“ACL Best Paper”“DSA k=2048”混合论文事实和部署状态；不区分模型原生支持与引擎支持 | 表增加模型版本、引擎支持、来源等级和是否生产实测 | 不把论文结果写成生产成熟度 |
| `:98-122` | CP通信估算 | P0/P1 | 12 GiB/step与30ms假设了通信量、NVLink有效带宽、TP/CP布局和同步方式；“CP主要砸decode”不适用于所有实现 | 标为数量级模型，列 topology、有效带宽、重叠、同步；补 Nsight/通信 benchmark | 给出单卡/CP=2/4的实测对照，或删除硬数字 |
| `:124-138` | FP8 KV结论 | P1 | “性价比最高”“几乎无损”“单步时延基本不变”依模型、后端、scale和版本；`calculate-kv-scales`字段敏感 | 改“候选低风险起点”；把精度/时延写成待测结果 | 固定引擎版本，报告质量、ITL、显存三项结果 |
| `:140-162` | YaRN推导 | P1 | `factor=4/8`温度14%/21%、频段占比和“4倍后每一步”是特定公式/实现，不是普遍边界 | 写明 base、dim、训练长度、YaRN版本和公式来源；改“示例计算” | 公式可独立复算；换模型时不自动套用 |
| `:164-174` | 质量验收 | P1 | needle任务只测检索，不能代表生成质量/安全/格式；“用召回率定容量”过窄 | 增加任务集、位置深度、答案质量、P99和成本维度 | 通过多档长度×深度×任务集，而非单一needle |
| `:191-211` | 启动命令/验证 | P1 | rope schema、FP8 flag、日志字段和prefix hit依版本；重复64k prompt未说明缓存开启、块对齐和实例亲和 | 固定版本；先查询`--help`/`/metrics`；成功判据同时查OOM、KV容量、命中率和schema | 成功/失败/缓存未命中三条路径均可判断 |

## 10. 第 6 章字段清单：量化与压缩

| 位置 | 字段 | 级别 | 问题 | 最小改法 | 验收 |
|---|---|---:|---|---|---|
| `quantization.mdx:19-24` | TL;DR数字/阈值 | P0 | group size元数据、MSE范围、`<2%/2–5%/>5%`、token一致率95%被写成通用门槛；缺模型/任务/量化实现 | 将数字改“本章示例起点”；阈值拆成离线质量、格式合法率、SLO和成本门禁 | 每个阈值有任务、样本量、基线和置信区间，或删掉 |
| `:38-51` | 格式表 | P1 | FP8/NVFP4/MXFP硬件支持和缩放细节版本敏感；“全平台”/“Blackwell+”过宽 | 每行增加硬件、库版本和官方支持矩阵；“全平台”改“需按后端确认” | 在目标硬件执行 capability check |
| `:57-65` | 元数据公式 | P1 | 只按FP16 scale计算，未说明zero-point、group padding、scale dtype | 增加对称/非对称两种公式和padding假设 | 公式与实际checkpoint大小误差可解释 |
| `:67-77` | 算法质量表 | P1 | “QuaRot理论4bit无损”“QAT最好”过度概括，质量依模型和校准 | 改“论文/实验中报告的条件”；补模型、数据、指标 | 结论不能脱离论文设置复用 |
| `:79-92` | 组件精度分配 | P1 | “专家95%+”“Router极高”“Embedding高”缺模型级ablation；把经验排序写成规律 | 改为候选优先级，给逐组件 ablation 方法 | 量化前后按专家/层/组件报告质量与负载 |
| `:94-131` | KV粒度/合成MSE | P0/P1 | 合成实验表缺代码、数据、完整随机种子和实现；MSE不是任务质量；K/V离群结构不能跨模型推广 | 把表标题改“可复现合成演示”；提供脚本和输入分布；生产结论移到评测页 | 第三方可运行脚本并复现表格；另给真实模型任务指标 |
| `:133-152` | K/V误差结论 | P1 | “K/V输出误差1:1”“K只因更难量化”依误差模型、注意力分布和实现 | 标为各向同性误差的数学示例，不作一般性质量结论 | 给随机/结构化离群两种反例 |
| `:154-166` | 残差窗口/RoPE | P1 | 组32、R=128、pre-RoPE K和“decode根本跑不起来”依KIVI/后端实现 | 明确这是KIVI或指定实现约束；区分算法要求和引擎能力 | 固定实现跑prefill/decode，报告每阶段scale/吞吐 |
| `:167-179` | vLLM FP8 KV | P0/P1 | “当前不融合反量化”“per-head只在校准路径开放”“FP8注意力Q也量化”均版本/backend敏感 | 固定 vLLM/FA/CUDA tag 和源码；改为“该版本观察到” | 用源码/日志确认路径，并测显存、ITL、质量 |
| `:181-200` | 残差窗口公式 | P1 | 4×→3.37×等只覆盖特定2bit/FP16/scale假设；不能外推所有格式 | 公式旁写位宽、scale、zero、padding、窗口假设 | 代码输出与表格逐项一致 |
| `:210-220` | 选择矩阵 | P1 | “per-tensor就够”“短于4k先别量化”“缺一项明显掉点”没有统一证据 | 改为候选起点；按模型/上下文/质量门禁选择 | 矩阵每格给验证入口，不给普遍默认 |
| `:222-249` | FP8校准 | P1 | 1M token、10万方差拐点、DeepSeek标准等缺来源/统计；校准集规则应绑定工具版本 | 给工具版本、数据集构成、amax统计方法和误差区间 | 校准产物、配置、版本可复现 |
| `:251-269` | 验收阈值 | P0/P1 | 相对掉点阈值和95% token一致率未定义任务、样本、置信度；baseline=0时百分比也会失真 | 定义指标、样本量、统计检验；增加baseline为0处理和置信区间 | 量化门禁在至少两类任务上稳定运行 |
| `:271-302` | 配置/验收脚本 | P1 | `load_engine`、`score`、`eval_set`均伪代码但未明确；flag和NVFP4支持未固定 | 标题写“伪代码”或提供完整可运行依赖；固定模型revision和引擎 | 读者能知道不可直接运行，或能在固定环境运行 |

## 11. 第 5–6 章统一修复原则

1. 所有“硬件/引擎支持”字段必须改为 `组件 + 版本/tag + 硬件 + 官方链接`。
2. 所有性能/压缩/质量数字必须区分 `公式推导 / 论文结果 / 厂商规格 / 本机实测 / 合成演示`。
3. 所有质量阈值必须给任务、样本量、基线、统计方法和失败处置；“2%”“95%”“10万 token”不能裸写。
4. 所有“默认、必须、几乎无损、成熟、最优、翻倍”先改成条件句，直到有一手证据和复现实验。
5. 长上下文实验必须同时验收：容量、TTFT/ITL、goodput、召回/任务质量、缓存命中和成本。

## 12. 第 5–6 章直接服务页补充清单

### P0

| 位置 | 字段 | 问题 | 最小替换 | 验收 |
|---|---|---|---|---|
| `quantization.mdx:98-110` | KV metadata公式/表格 | 表中元数据数字隐含同时保存 scale+zero，但表头只说 scale；若只有 FP16 scale，数字应减半，和后文 3 bit/5 bit 账不一致 | 明确“每个 K/V 组同时存 FP16 scale+FP16 zero”；若对称量化只有 scale，说明元数据和 bit/element 减半 | 表头、6.5.2、6.5.6 的 scale/zero 假设一致，逐项可复算 |
| `kv-compression-and-eviction.mdx:115,153` | 合成仿真输出/结论 | 第 6 节写“30–50%通常覆盖80%+”，第 9 节同 seed 实际约为 30%=75%、50%=88%，正文自相矛盾 | 改为“在本示例 σ=1.2 合成重尾分布中，30%约覆盖75%、50%约覆盖88%；不能外推任务质量” | 两段代码输出一致；golden set 另行验收 |
| `diffusion-llm-inference.mdx:58-64` | 公式定义 | `N/T` 是每步平均提交 token 数，不是“每个位置平均被提交次数” | 改为“平均每步提交 token 数=N/T；等效前向次数=T；理想吞吐≈N/(T×单步耗时)” | N=512,T=32 输出 16 token/step |
| `tokenizer-deep-dive.mdx:26-31` | 复杂度定义 | 将 softmax/采样对词表的 O(V) 逐元素计算误写为“V 次指数”，会把线性复杂度误导成指数复杂度 | 改为“对 V 个 logit 做 max、exp 和归一化，时间/带宽复杂度为 O(V)；exp 是逐元素非线性，不代表指数级复杂度” | 全文不再用指数级表述描述词表遍历 |
| `determinism-and-batch-invariance.mdx:68-83` | 命令/验收判据 | 正文说哈希 token 序列，脚本实际哈希 message 文本；JSON 含 `<固定 prompt>` 占位符；temperature=0/seed 不保证 5 行完全相同 | 若 API 返回 token_ids，哈希 token_ids；否则明确是文本哈希代理。把“完全相同”改为“在固定 backend、batch、确定性模式下相同；否则记录分叉率” | JSON 可运行；哈希字段与接口一致；固定条件、版本和 batch 组成写明 |

### P1：服务页和数学页

| 位置 | 字段 | 问题 | 最小替换 |
|---|---|---|---|
| `kv-compression-and-eviction.mdx:15-19,32,41` | 机制分类/结论 | “所有驱逐必须保留 sink”“MLA 唯一无损”“先 FP8 再驱逐、事后压缩最后”均过强 | 限定为 StreamingLLM/KVQuant 等具体方法；MLA 改“架构级低 KV 路线之一”；优先级改为待按任务评测 |
| `kv-compression-and-eviction.mdx:46-78` | 生产原则 | pre-RoPE K、PD 禁用驱逐、绝不穿 connector 是特定实现政策，不是通用协议 | 改为“若 decode/connector 不携带驱逐元数据则禁用；协议显式携带策略版本、掩码和分组信息时才可支持” |
| `kv-compression-math-deep-dive.mdx:69-82` | 量化公式 | `Δ=(max-min)/(2^q-1)`只在区间和量化定义明确时成立 | 同时给一般 `[a,b]` 公式和对称 `[-A,A]` 公式；SQNR注明满量程/波峰因子假设 |
| `kv-compression-math-deep-dive.mdx:103-124` | 低秩/组合公式 | `低秩字节∝r+d/r`忽略矩阵形状、投影共享与摊销；“量化后再驱逐更稳”无实验 | 按每层矩阵形状给字节账；将组合收益改为待验证假设 |
| `kv-compression-math-deep-dive.mdx:136-140` | 性能模型 | `max(read/bw,dequant FLOPs/compute)+fixed`漏 gather、launch、重排、cache miss | 标为一阶下界，并列出实测需要加入的项 |
| `sparsity-pruning-deep-dive.mdx:23-37,57,73` | 2:4理论/兼容 | 2×只是理想上界；1.3–1.7×和 NVFP4/引擎支持缺硬件、shape、batch、版本 | 区分稀疏格式与量化格式；绑定 cuSPARSELt/TensorRT/具体引擎版本 |
| `sparsity-pruning-deep-dive.mdx:61-89` | 伪代码/命令 | CUDA 代码像可编译代码但其实是伪码；Python未检查 N%4；缺真正评测命令 | 围栏注释写“伪代码”；加 `assert N % 4 == 0`；给目标任务、基线命令和预期输出 |
| `distillation-deep-dive.mdx:33-90` | 成本/合规结论 | batch 5×、成本1/5、α≈0.9、成本随参数平方级、API条款限制均缺条件；Transformer成本并非参数平方级 | 改为按结构、batch、序列长度和硬件实测；合规结论绑定具体服务条款和日期 |
| `distillation-deep-dive.mdx:98-156` | 部署表/伪代码 | 5–8× batch、1/20成本、接受率等像实测但无口径；代码函数未定义 | 标“占位示例”，真实实验输出 CSV、质量 CI、同卡同 dtype 同负载结果 |
| `diffusion-llm-inference.mdx:9-54,92-124` | 定义/系统断言 | 将所有 dLLM 简化为 LLaDA 式 mask；T固定比例、每步改写、双向注意力、LLaDA事实标准等并非模型族普遍性质，且正文存在“定稿单向”与“可微调”冲突 | 页首明确“以下以 LLaDA/LLaDA2 采样器为例”；按模型族区分 mask、editing、状态缓存和注意力方向 |
| `diffusion-llm-inference.mdx:128-154` | 性能表 | 1.79×、6.32×、18.2×、892 tok/s 等缺模型、硬件、batch、SLO、端到端/单 kernel口径，不能横比 | 每行补模型/硬件/ISL/OSL/batch/基线/指标分母/样本量；不完整则删除数字 |
| `hybrid-linear-attention.mdx:17-63` | 定义/模型账 | GDN/KDA机制、Qwen3-Next比例、状态36 MiB和1/4账本需绑定具体 config/commit | 标注“指定 config 的算例”，部署前读取 config 复算 |
| `hybrid-linear-attention.mdx:84-149` | 论文结果/引擎行为 | Kimi/Qwen 10×、dasc 2.63×/−42.6%、vLLM混合管理器和 CUDA Graph 默认行为缺一手锚点 | 每个数字/flag绑定论文表格或引擎 commit；消融结果不能外推到所有模型 |
| `determinism-and-batch-invariance.mdx:9-66,100-116` | 因果断言/判定树 | 同 seed 不同输出不必然“不是 bug”；batch=1稳定也不能排除 kernel/cache；batch=1不稳定也不必然是驱动 | 改为候选原因树，固定采样、版本、缓存、backend 后逐项隔离 |
| `tokenizer-deep-dive.mdx:14-76` | 定义/复杂度/数字 | SentencePiece（库）与 Unigram（算法）层级混列；embedding lookup、LM head访存和中文2–4×缺条件 | 表格拆成“模型/算法/实现库”；区分 O(V) 复杂度与权重访存；语言倍率绑定 tokenizer、语料和分位数 |
| `tokenizer-deep-dive.mdx:90-118` | 脚本/前缀命中 | 脚本只是字符/token和 LM-head 上界，不含真实 kernel；字符前缀比例不能代表 token/block 命中；Rust“标配”无来源 | 明确脚本边界；用渲染后的 token IDs 和引擎 block 粒度测命中率 |

## 13. 第一部分字段级审阅的统一验收标准

完成修改后，逐条检查：

- **定义字段**：术语与模型/实现边界清楚，不能把库名、算法名、模型名放在同一层级。
- **数字字段**：每个数字就近有模型、版本、硬件、负载、SLO、样本量和来源；否则改成公式或删除。
- **公式字段**：变量、单位、适用条件、忽略项和一个可复算示例齐全。
- **代码字段**：区分可运行代码、伪代码、概念公式；可运行代码必须有依赖、输入、预期输出、失败路径。
- **命令字段**：固定版本；成功判据必须是日志、指标、文件或 HTTP 响应；不能只写“应该更快”。
- **表格字段**：表头写清口径；不能把不同模型、不同硬件、不同指标放在同一列横比。
- **引用字段**：性能和兼容性结论必须回到论文、官方文档、源码或本机复测；二手来源只能作线索。
