# DevQuest · Night Shift

[Play in the browser](https://voidaim.github.io/devquest/) · [Standalone HTML](https://github.com/VoidAim/devquest/releases/latest/download/DevQuest.html)

The game fits in one offline HTML file of about 0.55 MB, including its illustrations and fonts. Open the downloaded file in a modern browser with AVIF support.

A rainy-night debugging game. The current game text is in Simplified Chinese. Start with **接单调查**. Open the evidence tabs, ask a teammate for a hint, choose an input, and press **运行模拟**. Reproduce a failure, run a proposed fix against four checks, then answer a changed scenario. A mistake costs no currency.

The three stories cover a shop boundary condition, a stale file selection after a failed import, and an interrupted sequence of reads. The first is a fictional Greenflip demo. The others adapt actual pre-release LoopQuench fixes. Each uses a small local model with [documented limits](cases.md).

**事故档案** holds solved cases and bonus hands-on drills. Open [**仓库挑战**](https://voidaim.github.io/devquest/#training) and pick **商城发版** (shop release) or **缓存排查** (cache debugging) for four offline questions each. Try a wrong answer to see a specific explanation. The result shows first-attempt scores and lets you replay only missed questions. These drills leave campaign progress and rewards unchanged.

You can also select a public GitHub commit or paste a local unified patch up to 512 KiB. **用 LoopQuench 试玩** fetches [one fixed public diff](https://github.com/VoidAim/loopquench/commit/f17d95b4919d6a03c36c861afcb9ea3094d83c3e) for three short-circuit exercises. The game selects up to three questions per patch. It prioritizes small, testable changes such as Python range boundaries and assertion behavior. Some questions predict a newly added branch with hypothetical inputs. Other short replacements use a clearly labeled recall exercise. The [question models](../src/questions.js) cannot establish the correctness of an entire patch.

Across [two fixed, non-random samples](drills.md), 17 of the first 50 commits and 9 of the following 50 generated reasoning questions. The latter only asked about a new condition. If a patch yields only recall, **改练模拟推理** switches to the fictional shop pack. No learning effects have been measured.

The browser never runs imported code. Only remote GitHub input requires network access once you have the offline HTML. Leaving the exercise clears the imported text and missed questions. Campaign progress stays in local storage. No user accounts, model keys or analytics.

To build, use Node.js 22+, run `npm ci` then `npm run check`. Open `dist/site/index.html`. With Google Chrome installed, run `npm run browser`. Changes are welcome with a small reproducible case and a negative control.
