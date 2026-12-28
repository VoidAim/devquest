# 案例记录（含剧透）

故事、时间、同事和奖励均为虚构。主线包含三种局部行为模型。商店来自可执行示例，后两个来自真实开发中的发布前缺陷。没有声称它们造成过线上事故。

| 工单 | 原始证据 | 有效反例 |
|---|---|---|
| 消失的包邮 | [Greenflip 商店](https://github.com/VoidAim/greenflip/blob/42c203439c64238229181f6816721cdbdd792f9e/greenflip/demo.py#L10-L87) | 把测试金额从 50 换成 51 后，错误地去掉等号也能通过。整份回滚会使最后一件库存再次无法售出。游戏自行设定了 6 元运费。 |
| 错位的存档 | [LoopQuench 浏览器测试](https://github.com/VoidAim/loopquench/blob/0b1af2d8840932563f5348eb753d560c5bbca6fa/tools/browser.cjs#L110-L127) | 参数 49 层正常，50 层旧版解析通过而分析失败，51 层解析就会拒绝。先校验和分析，再把新对象设为当前文件。游戏只模拟状态切换，没有把模拟文件写进用户存储。 |
| 第四次读取 | [修复和回归测试](https://github.com/VoidAim/loopquench/commit/0b1af2d8840932563f5348eb753d560c5bbca6fa) | 以前只按开始顺序检查。若一次较早发起的写入在三次连续读取期间或之后才完成，修复版返回空决定，交给宿主判断。游戏聚焦单文件串行读取，省略真实钩子的其他格式和权限检查。 |

## 复核实验

`npm test` 会验证 [src/cases.js](../src/cases.js) 的对照组和错误补丁，以及手动修复的可达方案、进度、重玩、补丁解析和网络请求边界。

如需对照原项目，在可信的隔离环境准备 Python 3.9+、Git、tar 和 Node.js 22+。以下命令假设当前在 DevQuest 根目录，两个上游项目放在同级且目标路径尚不存在。请先确认两个上游代码版本可信。此命令仅供维护者执行，**会运行指定提交中的测试代码**。游戏不会调用该脚本。

```sh
git clone https://github.com/VoidAim/greenflip.git ../greenflip
git clone https://github.com/VoidAim/loopquench.git ../loopquench
node scripts/verify-lineage.mjs
```

脚本从指定的 Git 对象中提取固定版本到临时目录。

- Greenflip `42c203439c64238229181f6816721cdbdd792f9e` 的四格示例。按旧代码旧测试、旧代码新测试、新代码旧测试、新代码新测试，包邮用例为通过、通过、失败、通过。
- LoopQuench `14f888bb94869ba230e79c46481bb52ab6915ff3` 与 `0b1af2d8840932563f5348eb753d560c5bbca6fa` 的解析、分析与读取钩子。比较三种嵌套深度、四种写入完成顺序。这里仅复核解析和分析的异常阶段，界面与持久化的真实浏览器测试在原仓库中。

## 仓库挑战的范围

`src/repo.js` 从统一差异中读取相邻的删除块和新增块。优先挑选源文件，单侧不超过 8 行，每行不超过 160 个字符。通常练习辨认改后的片段。`src/practice.js` 仅识别简单变量名与同一个十进制整数间的单个比较符变化，例如 `return total > 50` 到 `return total >= 50`。题目假定变量是整数，仅问该条件的真假。不会解析任意表达式、推断实际数据类型或执行代码。
