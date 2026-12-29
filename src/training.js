// Fictional night-shift snippets. Both the built-in drills and imported patches
// use questionFor(), including explanations and controls. No answer key here.
const scene = (file, story, before, after) => ({ file, story, before, after });

export const training = [
  {
    title: "商城发版",
    cards: [
      scene(
        "checkout.py",
        "客服说免邮门槛变了。选一笔能复现差异的订单。",
        "return total > 80",
        "return total >= 80",
      ),
      scene(
        "retry.py",
        "扣款失败时要重试。哪一次尝试只会在一版出现？",
        "for attempt in range(1, 3):",
        "for attempt in range(1, 4):",
      ),
      scene(
        "test_stock.py",
        "库存检查改成了判断返回值是否为 None。试着让两次测试出现不同结果。",
        "self.assertTrue(in_stock(1))",
        "self.assertIsNotNone(in_stock(1))",
      ),
      scene(
        "receipt.py",
        "发票通知多了一个开关。写个替身，跑测试时别发真邮件。",
        "receipt = notify()",
        "receipt = notify(email=True)",
      ),
    ],
  },
  {
    title: "缓存排查",
    cards: [
      scene(
        "cache.py",
        "缓存时长允许填 0。哪些配置会被当成没填？",
        "if not entry.ttl:",
        "if entry.ttl is None:",
      ),
      scene(
        "config.py",
        "老配置没有调试开关。查查升级后还会不会报错。",
        "if task.trace:",
        'if getattr(task, "trace", None):',
      ),
      scene(
        "refresh.ts",
        "刷新前要过三道检查。能省掉最后一次检查吗？",
        "",
        "if (offline || stale || expired) return;",
      ),
      scene(
        "queue.js",
        "任务列表有时为空。看清哪种输入会进入等待分支。",
        "",
        "if (!jobs) return;",
      ),
    ],
  },
];
