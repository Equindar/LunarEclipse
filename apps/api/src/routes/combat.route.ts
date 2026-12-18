import { zValidator } from '@hono/zod-validator';
import { runCombat } from '@lunareclipse/features/combat';
import { createSeed, SeededRng, WinstonCombatLog } from '@lunareclipse/helpers';
import { Hono } from 'hono';
import logger from "../utils/logger.js";
import { startCombatSchema } from '../validations/combat.schema.js';

const app = new Hono();

app.post('/', zValidator('json', startCombatSchema), (c) => {
  const body = c.req.valid('json');
  const seed = body.seed ?? createSeed();

  const result = runCombat(
    { seed, maxRounds: body.maxRounds, fighters: body.fighters },
    {
      sink: new WinstonCombatLog(logger),
      createRng: (s) => new SeededRng(s),
    },
  );

  return c.json(result, 200);
});


export default app;
