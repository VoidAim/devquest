# DevQuest · Night Shift

[Play in the browser](https://voidaim.github.io/devquest/) · [Standalone HTML](https://github.com/VoidAim/devquest/releases/latest/download/DevQuest.html)

A rainy-night debugging game. The current game text is in Simplified Chinese. Start with **接单调查**. Open the evidence tabs, ask a teammate for a hint, choose an input, and press **运行模拟**. Reproduce a failure, run a proposed fix against four checks, then answer a changed scenario. A mistake costs no currency.

The three stories cover a shop boundary condition, a stale file selection after a failed import, and an interrupted sequence of reads. The first is a fictional Greenflip demo. The others adapt actual pre-release LoopQuench fixes. Each uses a small local model with [documented limits](cases.md).

**事故档案** holds solved cases and bonus hands-on drills. **仓库挑战** makes a separate recall exercise from short replacements in a public GitHub commit or a local unified patch. The browser never executes this code. Only selecting remote GitHub input requires the network. Game progress stays in local storage. No user accounts, model keys or analytics.

To build, use Node.js 22+, run `npm ci` then `npm run check`. Open `dist/site/index.html`. With Google Chrome installed, run `npm run browser`. Changes are welcome with a small reproducible case and a negative control.
