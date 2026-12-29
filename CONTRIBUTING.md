# 贡献关卡

先描述故障现象，再给出至少一个能复现的输入、一个正常对照和一个能推翻错误修复的测试。用原创样例或允许分享的公开资料，写明实际观察与故事改编的区别。请不要提交公司日志、用户记录或私人仓库片段。

- 在 `src/cases.js` 中维护主线故事和局部模型，在 `src/progress.js` 中维护进度，在 `src/lab.js` 中维护加练。在本版，关卡数量与奖励上限固定，扩展时需要版本化旧存档。
- 主线运行必须离线，允许键盘操作和失败重试。不得求值导入的代码。仅仓库挑战可按用户操作读取 GitHub REST API。
- 使用 Node 22+，运行 `npm ci`、`npm run check`、`npm run browser`。UI 改动请附观察到的桌面和手机结果。发布前重跑本地和 GitHub Pages 检查。

[新关卡建议](https://github.com/VoidAim/devquest/issues/new?template=new-case.md) · [反馈问题](https://github.com/VoidAim/devquest/issues/new?template=incident.md)

## 更新离线素材

日常运行 `npm ci` 和 `npm run check` 即可。构建直接读取仓库里的 `art/web/`，把游戏、图片和字体放进同一个 HTML，大小限制为 1 MiB。0.2.0 使用同尺寸 AVIF 和像素字体子集，保留两张原始 PNG 供维护。

替换 `art/office.png`、`art/team.png` 或添加新的像素字体文案后，可重建这些文件。下列步骤在已运行 `npm ci` 的仓库根目录执行。示例使用 macOS 或 Linux、Node 22.23、Python 3.12 和独立临时工具目录。安装工具时需要联网。

```sh
tools="$(mktemp -d)"
npm install --prefix "$tools" --ignore-scripts --no-audit --no-fund sharp@0.35.6
python3 -m venv "$tools/font"
"$tools/font/bin/python" -m pip install fonttools==4.69.1 brotli==1.2.1
PATH="$tools/font/bin:$PATH" NODE_PATH="$tools/node_modules" node scripts/pack-assets.cjs
npm run check
npm run browser
```

- `scripts/pack-assets.cjs` 保持 2060×763 的办公室和 1254×1254 的角色图尺寸，使用 AVIF 有损压缩（质量 65，4:4:4，保留像素边缘的颜色细节）。不同平台的编码器可能输出不同字节。浏览器测试会解码两张图并检查字体加载。请再目视核对角色轮廓、文字和移动布局。
- 缝合像素字体的子集取自项目锁定的 Fontsource 字体，保留 `src/` 下 JS、CSS、HTML 文本与可打印 ASCII 中原字体已有的字符。运行时输入的补丁和标题使用常规字体。请保留 `art/web/OFL.txt` 及嵌入的两份字体许可。字体子集沿用 SIL OFL 1.1。
