import { CombatPlanner, CombatPlannerArgs, CombatPlannerCharacter, CombatPlannerWeapon } from '@lunareclipse/design';
import createI18n, { toSupportedLanguage } from '@lunareclipse/i18n';
import { Hono } from 'hono';
import { raw } from 'hono/html';
import { AppBar } from '../templates/appBar';
import { Layout } from '../templates/layout';

const weapons: CombatPlannerWeapon[] = [
  {
    value: "wooden-dagger",
    label: "Holz-Dolch (Training)",
    actions: [
      { base: "A", },
      { base: "A", tempo: 1 },
      { base: "A", impact: 3 },
      { base: "V", },
      { base: "V", tempo: 1 },
      { base: "N", },
      { base: "N", tempo: 1, impact: 1 },
      { base: "Na", tempo: 1, impact: 1 },

    ],
  },
  {
    value: "dagger",
    label: "Dolch",
    actions: [
      { base: "A", tempo: 4 },
      { base: "A", tempo: 3, impact: 1 },
      { base: "V", tempo: 3, impact: 1 },
      { base: "N", tempo: 1 },
      { base: "Na", tempo: 1, impact: 1 },
      { base: "Nv", tempo: 1, impact: 1 },
    ],
  },
  {
    value: "schwert",
    label: "Schwert",
    actions: [
      { base: "A", tempo: 2, impact: 2 },
      { base: "A", tempo: 2, impact: 1 },
      { base: "V", tempo: 2, impact: 2 },
      { base: "V", tempo: 1, impact: 3 },
      { base: "N", tempo: 1 },
      { base: "Na", tempo: 1, impact: 1 },
      { base: "Nv", impact: 2 },
    ],
  },
  {
    value: "axt",
    label: "Axt",
    actions: [
      { base: "A", tempo: 1, impact: 5 },
      { base: "A", tempo: 1, impact: 4 },
      { base: "V", tempo: 1, impact: 4 },
      { base: "N", tempo: 1 },
      { base: "Na", tempo: 1, impact: 2 },
      { base: "Nv", tempo: 1, impact: 2 },
    ],
  },
];

const character: CombatPlannerCharacter = { name: "Kaelen", description: "Level 12, Kämpfer", initials: 'Ka' };

const planner: CombatPlannerArgs = {
  character,
  weapons,
  weapon: weapons[2]?.value,
  id: 'demo-combat-planner',
  patterns: [
    {
      chance: 60,
      actions: [
        { base: "A", tempo: 2, impact: 2 },
        { base: "A", tempo: 2, impact: 1 },
        { base: "V", tempo: 2, impact: 2 },
      ],
    },
    {
      chance: 40,
      actions: [
        { base: "Nv", impact: 2 },
        { base: "V", tempo: 1, impact: 3 },
        { base: "Na", tempo: 1, impact: 1 },
      ],
    },
  ],
  combos: [
      { id: "n-a-a", name: "Nachsetzen", actions: [{ base: "N" }, { base: "A" }, { base: "A" }], unlock: { current: 10, total: 10 } },
      { id: "a-n-a", name: "Wechselschlag", actions: [{ base: "A" }, { base: "N" }, { base: "A" }], unlock: { current: 4, total: 10 } },
      { id: "n-a-a3", name: "Aufgeladener Schlag", actions: [{ base: "N" }, { base: "A" }, { base: "A", impact: 3 }], unlock: { current: 10, total: 10 }, mastery: 105 },
    ],
};

export const defaultRouter = new Hono().get('/', async (c) => {
  const language = toSupportedLanguage(c.get('language'));
  const i18n = await createI18n(language, ['common']);
  const t = i18n.t.bind(i18n);

  return c.html(
    <Layout title="Demo: Prototyp Kampfbericht">
      <AppBar currentLang={language} currentPath={c.req.path} />
      <div class="flex flex-col md:flex-row justify-center p-5 gap-5 w-full">
        <div class="flex w-1/2 justify-center">
          {raw(CombatPlanner(planner))}
        </div>
      </div>

    </Layout>
  );
});
