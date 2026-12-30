/**
 * 狐萝卜（fox-carrot）—— 挂在面前的目标：把用户的目标变成一个同会话 goal，
 * 交互式问最大轮数，然后交给 DSH 内建的 goal 轮驱（dsh-goal-round-driver）
 * 每轮自动继续，直到完成或轮数用完。关键词「狐萝卜」由内嵌技能触发，以区分
 * 普通 create_goal 流程。
 */
export const QUESTION_ID = 'fox-carrot-max-rounds';
export const DEFAULT_MAX_ROUNDS = 20;
export const MAX_ROUNDS_CEILING = 200;

const OPTIONS = [
  { label: '5 轮', description: '小任务（一般一轮就够/很快结束）' },
  { label: '10 轮', description: '一般任务' },
  { label: '20 轮', description: '较长的多步任务（默认）' },
  { label: '50 轮', description: '很长的大任务' },
  { label: '由你自动选择', description: '让智能体按任务自己定轮数（默认 20）' },
];

const STRING_OUTPUT = {
  schema: { type: 'string' },
  render: (_args, value) => [{ type: 'text', text: String(value ?? '') }],
};

function parseSelectedRounds(answer) {
  const item = Array.isArray(answer?.answers)
    ? (answer.answers.find((a) => a?.id === QUESTION_ID) ?? answer.answers[0])
    : answer;
  if (item === undefined || item === null) return null;
  const selected = Array.isArray(item.selected) ? item.selected : [];
  const custom = typeof item.custom === 'string' ? item.custom.trim() : '';
  for (const label of selected) {
    if (label === '由你自动选择') return { rounds: DEFAULT_MAX_ROUNDS, auto: true };
    const m = /(\d+)/.exec(String(label));
    if (m) return { rounds: Number(m[1]), auto: false };
  }
  if (custom !== '') {
    const m = /(\d+)/.exec(custom);
    if (m) return { rounds: Number(m[1]), auto: false };
    if (/(?:auto|自动|你(?:来)?定|你选|智能体)/i.test(custom)) return { rounds: DEFAULT_MAX_ROUNDS, auto: true };
  }
  return null;
}

function validRounds(value) {
  return Number.isInteger(value) && value > 0 && value <= MAX_ROUNDS_CEILING;
}

export function registerFoxCarrot(ctx, config, { defineTool, skillProvider } = {}) {
  ctx.tools.register(defineTool({
    name: 'fox_carrot',
    description:
      '狐萝卜：把用户说出的目标挂成一个同会话 goal（最多 N 轮自动继续）。'
      + '只有用户明确说「狐萝卜」时调用；普通目标请用 create_goal。'
      + '未传 max_rounds 时，会弹交互式提问让用户设最大轮数（含「由你自动选择」）。',
    parameters: {
      objective: { type: 'string', required: true, description: '目标（来自用户的话，具体、可验证）。' },
      max_rounds: { type: 'number', description: '最大轮数；省略时弹交互式提问让用户选。' },
    },
    output: STRING_OUTPUT,
    timeoutMs: 120_000,
    async execute(args, exec) {
      const objective = String(args.objective ?? '').trim();
      if (objective === '') throw new Error('objective 不能为空：把用户说的目标写进去。');
      let rounds;
      let auto = false;
      if (args.max_rounds !== undefined) {
        if (!validRounds(args.max_rounds)) throw new Error(`max_rounds 必须是 1..${MAX_ROUNDS_CEILING} 的整数。`);
        rounds = args.max_rounds;
      } else {
        const answer = await ctx.userQuestions.ask({
          questions: [{
            id: QUESTION_ID,
            header: '狐萝卜',
            question: `要挂多少轮？\n目标：${objective}`,
            options: OPTIONS,
          }],
          ...(exec.agent === undefined ? {} : { agent: exec.agent }),
          signal: exec.signal,
        });
        const parsed = parseSelectedRounds(answer);
        if (parsed === null) {
          return '没有读懂你选的轮数。请再说一次（5/10/20/50 或在自定义里写数字）；还没有挂上狐萝卜。';
        }
        rounds = parsed.rounds;
        auto = parsed.auto;
      }
      if (!validRounds(rounds)) throw new Error(`轮数必须是 1..${MAX_ROUNDS_CEILING} 的整数（拿到 ${rounds}）。`);
      const goal = ctx.goals.create(exec.agent, { objective, maxGoalRounds: rounds });
      return `狐萝卜挂上了：目标「${objective}」，最多 ${rounds} 轮${auto ? '（由智能体自动选择）' : ''}。每轮结束会自动继续；要停就 pause/complete 这个 goal（id ${goal?.id ?? '?'}）。`;
    },
  }));
  // DSH 的 registerProvider 收的是工厂 `create(control)`，不是 provider 对象本身
  // （2026-12-30 实测：传对象 → TypeError: create is not a function，技能从 12-28 起没挂上）。
  if (skillProvider !== undefined) ctx.skills.registerProvider(() => skillProvider);
}
