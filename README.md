# dsh-fox-carrot（狐萝卜）

DeepSeek Harness 插件「狐萝卜」——把用户说的目标挂成一个**同会话 goal**，交互式设最大轮数，
之后由 DSH 内建的 goal 轮驱每轮自动继续，直到完成或轮数用完。避免远程/长会话里一遍遍发「下一步」。

- 工具：`fox_carrot`（objective，可选 max_rounds）
- 内嵌技能：`fox-carrot`（触发词「狐萝卜」）
- 依赖 DSH 内建 `goals` 服务（dsh-goal + dsh-goal-round-driver）

## 用法

用户说「狐萝卜，把 X 做完」→ 主代理调用 `fox_carrot`，弹窗让用户选轮数（5/10/20/50 /
由你自动选择），随后 `ctx.goals.create(agent, { objective, maxGoalRounds })` 挂上目标。

## 测试

```bash
node --test test/*.test.mjs
```
