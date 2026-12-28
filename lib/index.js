import { fileURLToPath } from 'node:url';
import { defineTool } from '@deepseek-ai/dsh-tools';
import { BUNDLED_SKILL_RANK } from '@deepseek-ai/dsh-skill';
import { createSkillProvider } from './skill.js';
import { registerFoxCarrot } from './register.js';

export const name = 'fox-carrot';
export const inject = ['tools', 'skills', 'userQuestions', 'goals'];

const SKILL_NAME = 'fox-carrot';
const SKILL_DESCRIPTION =
  '用户说「狐萝卜」时使用：把用户的目标挂成一个同会话 goal，并弹交互式提问让用户设最大轮数（或由你自动选择），'
  + '之后 DSH 的 goal 轮驱每轮结束自动继续，直到完成或轮数用完——避免在远程/长会话里一遍遍发「下一步」。';

export function apply(ctx, rawConfig) {
  const config = rawConfig !== null && typeof rawConfig === 'object' ? rawConfig : {};
  if (config.enabled === false) return;
  const skillDir = fileURLToPath(new URL('../skills/fox-carrot/', import.meta.url));
  const skillBody = new URL('../skills/fox-carrot/SKILL.md', import.meta.url);
  const skillProvider = createSkillProvider({
    name: SKILL_NAME,
    description: SKILL_DESCRIPTION,
    bodyUrl: skillBody,
    resourceBasePath: skillDir,
    rank: BUNDLED_SKILL_RANK,
  });
  registerFoxCarrot(ctx, config, { defineTool, skillProvider });
}
