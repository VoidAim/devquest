# 真实提交能练到什么

[试玩班前训练](https://voidaim.github.io/devquest/#training) · [题型定义](cases.md#仓库挑战的范围) · [逐条清单](drills.csv) · [复算脚本](../scripts/replay-drills.mjs)

我们记录了一个玩家打开仓库后最直接的问题。随便挑一条最近的提交，有多大机会练到推理？

先在五个仓库各取十个提交，复现旧版只能出记忆题的问题。开发新版时看过这批结果。随后固定出题代码，换五个仓库再取五十个提交。以下是两个版本对完全相同的差异文本的结果。每份补丁最多三道题，任何内置模拟题都不计入。

| 提交样本 | 版本 | 有题的提交 | 有推理题的提交 | 比较两版的题 | 只看新行的题 | 记忆题 |
|---|---|---:|---:|---:|---:|---:|
| 首批 50 | 0.1.0 | 39 | 0 | 0 | 0 | 85 |
| 首批 50 | 0.2.0 | 41 | 17 | 10 | 19 | 39 |
| 第二批 50 | 0.1.0 | 39 | 0 | 0 | 0 | 90 |
| 第二批 50 | 0.2.0 | 39 | 9 | 0 | 14 | 77 |

第二批 50 次提交中，9 次只生成了新行推理和可能同时存在的记忆题，30 次只能练记忆，11 次无法出题。一次 Vite 差异超过 512 KiB，保留在分母内。两批都没有发生下载错误。

[固定规则后的首次测量](https://github.com/VoidAim/devquest/blob/70ebda413cc9232563373b1bda9ee31c21d8a8ee/docs/drills.csv)中，两批记忆题分别为 38 和 75 道。复查发现，同名嵌套调用可能没有正确选项，含 `conversion` 的代码也会被误当成版本更新。修正后用相同的 100 份差异重放，表中记忆题变为 39 和 77 道，推理题数量和覆盖到的提交没有变化。另选的 LoopQuench 试玩示例不计入这两批。

## 哪些仓库更适合这组规则

| 每仓取 10 次提交 | 新版有题 | 新版有推理 | 比较两版的题 | 只看新行的题 | 记忆题 |
|---|---:|---:|---:|---:|---:|
| more-itertools/more-itertools | 6 | 3 | 2 | 1 | 6 |
| mahmoud/boltons | 8 | 7 | 8 | 6 | 2 |
| hukkin/tomli | 8 | 0 | 0 | 0 | 10 |
| psf/requests | 10 | 1 | 0 | 1 | 11 |
| colinhacks/zod | 9 | 6 | 0 | 11 | 10 |
| pallets/flask | 10 | 0 | 0 | 0 | 24 |
| python-attrs/attrs | 7 | 4 | 0 | 5 | 15 |
| pydantic/pydantic | 9 | 0 | 0 | 0 | 18 |
| sindresorhus/ky | 10 | 5 | 0 | 9 | 15 |
| vitejs/vite | 3 | 0 | 0 | 0 | 5 |

第一批有 7 个提交能比较两版，11 个能推演新行，1 个同时包含两类题。按差异文件的 SHA-256 去重，第一批为 16/46 个有推理，28 道推理、38 道记忆。第二批为 9/48 个有推理，14 道推理、71 道记忆。内容相近但不完全相同的提交仍可能重复。

- 比较两版要求有具体答案。例如找出一个整数，让前后两个范围只在其中一个包含它。
- 只看新行的题要求按明示的假设代入输入或推演短路求值，无法据此断定新旧行为有别。
- 记忆题只还原加号行。换到模拟训练不会增加真实提交的推理题数量。

仓库按维护者选择，日期和语言都有限，结果与提交内容高度相关。没有对学习效果、补丁质量、用户留存或题目对真实业务的解释力做测量。

## 如何复算

取样日为 2026-12-29，UTC 02:44 开始第一批，03:26 锁定第二批。对每个公开仓库请求 `/repos/{owner}/{repo}/commits?per_page=10`，保留默认分支返回顺序和合并提交。用 `application/vnd.github.diff` 获取各提交差异。清单只有仓库名、Git 对象名、字节摘要和计数，未收录源码。脚本把差异作为文本读取，不执行外部项目代码。

从本仓库根目录运行。需要 Node.js 22+。首次使用 `--download` 时需配置好 GitHub CLI，最多读取 100 次公共 API。可复用已下载目录，省略该参数时不会联网。GitHub 可能变更差异的序列化方式或限制请求。指纹不符将停止，不会替换原始样本。

```sh
samples="$(mktemp -d)"
node scripts/replay-drills.mjs "$samples" --download
node scripts/replay-drills.mjs "$samples"
```

对照旧版时先确认本项目下列固定版本可信。把同一份脚本和清单复制到旧版临时目录，重新统计旧版的 `boundary` 和 `makeDrill`。

```sh
legacy="$(mktemp -d)"
git archive f9884eb4898c65f6ed585140094190587a101243 src package.json | tar -x -C "$legacy"
mkdir -p "$legacy/scripts" "$legacy/docs"
cp scripts/replay-drills.mjs "$legacy/scripts/"
cp docs/drills.csv "$legacy/docs/"
node "$legacy/scripts/replay-drills.mjs" "$samples" --legacy
```

脚本逐行核对哈希、题数和类型，打印按提交及按差异去重的统计。另用 `node --test tests/questions.test.js` 检查支持的条件、答案唯一性与不能推演的反例。
