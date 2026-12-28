# 贡献关卡

先描述故障现象，再给出至少一个能复现的输入、一个正常对照和一个能推翻错误修复的测试。用原创样例或允许分享的公开资料，写明实际观察与故事改编的区别。请不要提交公司日志、用户记录或私人仓库片段。

- 在 `src/cases.js` 中维护主线故事和局部模型，在 `src/progress.js` 中维护进度，在 `src/lab.js` 中维护加练。在本版，关卡数量与奖励上限固定，扩展时需要版本化旧存档。
- 主线运行必须离线，允许键盘操作和失败重试。不得求值导入的代码。仅仓库挑战可按用户操作读取 GitHub REST API。
- 使用 Node 22+，运行 `npm ci`、`npm run check`、`npm run browser`。UI 改动请附观察到的桌面和手机结果。发布前重跑本地和 GitHub Pages 检查。

[新关卡建议](https://github.com/VoidAim/devquest/issues/new?template=new-case.md) · [反馈问题](https://github.com/VoidAim/devquest/issues/new?template=incident.md)
