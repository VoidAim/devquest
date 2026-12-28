# DevQuest · 今晚你值班

**23:47，客服发来消息。顾客刚好买了 50 元，却被多收了运费。测试全绿。你先查什么？**

[开始值班](https://voidaim.github.io/devquest/) · [下载离线 HTML](https://github.com/VoidAim/devquest/releases/latest/download/DevQuest.html) · [English guide](docs/english.md) · [验证方法与出处](docs/cases.md)

[![夜班办公室。点屏幕的叹号，接手第一个工单。](docs/office.png)](https://voidaim.github.io/devquest/)

三起模拟故障，一个雨夜。读需求、看提交、问同事，用实验找出故障发生的条件。选错修复方案会看到具体失败的测试。交班前，主管还会换个条件追问一次。

- **23:47 · 消失的包邮**　库存修复上线后，为什么只有一笔订单出了问题？
- **01:13 · 错位的存档**　标题显示 A，刷新却读到了 B。到底保存了谁？
- **03:26 · 第四次读取**　写入和读取交错时，阻止重复读取的规则还能生效吗？

无需账号、付费模型或密钥。第一次打开就可以接单。每通一关晋升一级，打开值班币商店布置工位。去「事故档案」完成三次手动修复，看看窗边的猫有什么变化。重玩不重复结算。

## 用自己的代码练习

打开「仓库挑战」，选择一种输入。

1. 输入公开仓库地址，例如 `https://github.com/VoidAim/loopquench`。选一次提交，查看替换前后的代码。也可以直接点「用 LoopQuench 试玩」。
2. 在项目目录中运行 `git diff HEAD~1 HEAD`，把完整输出粘贴到「本地补丁」，或选择 UTF-8 文件。也可以先点「填入包邮示例」。

每次最多挑选 3 处短替换。先走读，再还原提交后的片段。遇到支持的简单整数比较符变化，会改为推算边界值。只核对变更内容和受支持的条件，不会执行仓库代码，也无法判断任意补丁的业务正确性。纯新增、纯删除、二进制、超长或不完整的差异可能无法出题。每份补丁上限 512 KiB。

**隐私。** 主线和本地补丁可离线使用。点击读取公开仓库才会请求 GitHub API，匿名额度、网络和仓库改名都可能影响访问。页面不保存补丁。主线进度使用当前浏览器的本地存储，不跨设备同步。点设置可清空存档。详见[数据边界](SECURITY.md)。

## 本地开发

需要 Node.js 22+ 和 npm。构建会把脚本、像素字体和插图内嵌进 `dist/site/index.html`，双击该文件即可开始。

```sh
git clone https://github.com/VoidAim/devquest.git
cd devquest
npm ci
npm run check
npm run browser
```

浏览器测试要求机器上已有 Google Chrome。`CHECK_PUBLIC=1 npm run browser` 额外从公开 GitHub API 读取示例提交。核对原项目的可选步骤见[案例记录](docs/cases.md)。

## 如何判断这款游戏有用

修复结果由小型、可检查的本地规则计算。测试能证明游戏按这些规则运行。玩家是否能在一周后独立解释另一个故障，需要新的用户实验。欢迎[反馈一处不合理的判定](https://github.com/VoidAim/devquest/issues/new?template=incident.md)，或[贡献一关](CONTRIBUTING.md)。请用最小合成示例，保留一个会反驳错误修复的输入。

代码与文档采用 [MIT](LICENSE)。办公室与角色是为本作生成的原创 AI 插图。内嵌 Silkscreen 和缝合像素字体各自遵循 SIL OFL 1.1，构建文件附带许可。第一关使用 Greenflip 的虚构商店设定，其余两关改编自 LoopQuench 的发布前修复。
