import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerFoxCarrot, QUESTION_ID, DEFAULT_MAX_ROUNDS } from '../lib/register.js';

function setup({ answer } = {}) {
  const tools = new Map();
  const asked = [];
  const created = [];
  const registeredSkills = [];
  const ctx = {
    tools: { register(tool) { tools.set(tool.name, tool); return () => {}; } },
    skills: {
      registerProvider(create) {
        // DSH 的真实签名是 registerProvider(create)：它把 create 当工厂调用。
        // 传对象进来会得到「create is not a function」（2026-12-28 起每次都发生）。
        if (typeof create !== 'function') throw new TypeError('create is not a function');
        registeredSkills.push(create({ signal: new AbortController().signal, invalidate() {} }));
        return () => {};
      },
    },
    userQuestions: {
      async ask(request) {
        asked.push(request);
        if (typeof answer === 'function') return answer(request);
        return answer ?? { answers: [] };
      },
    },
    goals: {
      create(agent, request) { created.push({ agent, request }); return { id: 'goal-fox-1', ...request }; },
    },
  };
  registerFoxCarrot(ctx, {}, {
    defineTool: (d) => d,
    skillProvider: { name: 'fox-carrot', list: async () => [], get: async () => ({}) },
  });
  return { ctx, tools, asked, created, registeredSkills };
}

const exec = () => ({ agent: { id: 'agent-1' }, signal: new AbortController().signal });

test('fox_carrot asks for max rounds interactively and creates a goal', async () => {
  const env = setup({ answer: { answers: [{ id: QUESTION_ID, selected: ['10 轮'] }] } });
  const out = await env.tools.get('fox_carrot').execute({ objective: '把登录页改完' }, exec());
  assert.equal(env.asked.length, 1);
  assert.equal(env.asked[0].questions[0].id, QUESTION_ID);
  assert.ok(env.asked[0].questions[0].options.some((o) => o.label === '由你自动选择'));
  assert.deepEqual(env.created[0].request, { objective: '把登录页改完', maxGoalRounds: 10 });
  assert.match(out, /狐萝卜挂上了/);
  assert.match(out, /10 轮/);
});

test('auto option and custom number both work', async () => {
  const a = setup({ answer: { answers: [{ id: QUESTION_ID, selected: ['由你自动选择'] }] } });
  await a.tools.get('fox_carrot').execute({ objective: 'x' }, exec());
  assert.equal(a.created[0].request.maxGoalRounds, DEFAULT_MAX_ROUNDS);
  assert.match(await a.tools.get('fox_carrot').execute({ objective: 'x', max_rounds: 7 }, exec()), /7 轮/);
  const b = setup({ answer: { answers: [{ id: QUESTION_ID, selected: [], custom: '用 30 轮' }] } });
  await b.tools.get('fox_carrot').execute({ objective: 'y' }, exec());
  assert.equal(b.created[0].request.maxGoalRounds, 30);
});

test('unknown answer refuses to create a goal', async () => {
  const env = setup({ answer: { answers: [{ id: QUESTION_ID, selected: [], custom: '随便' }] } });
  const out = await env.tools.get('fox_carrot').execute({ objective: 'z' }, exec());
  assert.equal(env.created.length, 0);
  assert.match(out, /没有读懂/);
});

test('skill provider is registered as a factory (DSH registerProvider(create))', () => {
  const env = setup();
  assert.equal(env.registeredSkills.length, 1);
  assert.equal(env.registeredSkills[0].name, 'fox-carrot');
  assert.equal(typeof env.registeredSkills[0].get, 'function');
});
