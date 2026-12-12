import mlPages from "./sample-pages.json";
import type { CardColor, Material, Page, Topic } from "./types";

/**
 * Starter materials offered at onboarding, so a new learner can try the path straight away.
 * The machine learning deck is also the sample document linked in the README
 * (public/sample/intro-to-machine-learning.pdf). Topics are prepared, so these load instantly;
 * questions, marking and the tutor still run live on the text.
 */
export const SAMPLE_ID = "sample-intro-ml";

export interface Starter {
  id: string;
  title: string;
  subject: string;
  blurb: string;
  color: CardColor;
  kind: "sample" | "text";
  source?: string;
  pages: Page[];
  topics: Topic[];
}

const t = (id: string, title: string, summary: string, pageStart: number, pageEnd: number): Topic => ({ id, title, summary, pageStart, pageEnd });
const pages = (texts: string[]): Page[] => texts.map((text, i) => ({ n: i + 1, text }));

export const STARTERS: Starter[] = [
  {
    id: SAMPLE_ID,
    title: "Introduction to Machine Learning",
    subject: "Computer science",
    blurb: "29 lecture slides: learning from data, evaluation, overfitting, k-NN and trees.",
    color: "sky",
    kind: "sample",
    source: "/sample/intro-to-machine-learning.pdf",
    pages: mlPages as Page[],
    topics: [
      t("t1", "What machine learning is", "Mitchell's definition with experience, task and performance, and how learning rules from data differs from writing rules by hand.", 1, 5),
      t("t2", "Types of machine learning", "Supervised, unsupervised and reinforcement learning, classification versus regression, clustering, and the vocabulary of features and labels.", 6, 9),
      t("t3", "Workflow and data splits", "The steps of an ML project and why data is split into training, validation and test sets.", 10, 12),
      t("t4", "Linear regression and gradient descent", "Fitting a line by minimising mean squared error, and how the learning rate affects gradient descent.", 13, 14),
      t("t5", "Evaluating classifiers", "The confusion matrix, accuracy, precision, recall and F1, and why accuracy misleads on imbalanced data.", 15, 17),
      t("t6", "Overfitting, bias and variance", "Underfitting versus overfitting, the bias–variance trade-off, and how to read training and validation loss curves.", 18, 22),
      t("t7", "Reducing overfitting", "More data, simpler models, regularisation, early stopping, dropout, and k-fold cross-validation.", 23, 24),
      t("t8", "k-NN and decision trees", "How k-nearest neighbours and decision trees make predictions, and how each can overfit.", 25, 29),
    ],
  },
  {
    id: "sample-photosynthesis",
    title: "Photosynthesis",
    subject: "Biology",
    blurb: "Study notes: chloroplasts, the light-dependent reactions, the Calvin cycle and limiting factors.",
    color: "leaf",
    kind: "text",
    pages: pages([
      `What photosynthesis is
Photosynthesis is the process in which plants, algae and some bacteria use light energy to turn carbon dioxide and water into glucose, releasing oxygen as a by-product. The overall equation is: 6CO2 + 6H2O + light energy → C6H12O6 + 6O2.
Organisms that make their own food in this way are called autotrophs. Photosynthesis matters far beyond the plant itself: it produces almost all of the oxygen in the atmosphere, and the glucose it makes is the starting point of nearly every food chain on land.`,
      `Where photosynthesis happens
In plants, photosynthesis takes place mainly in the leaves, inside organelles called chloroplasts. A chloroplast contains stacks of flattened membrane discs called thylakoids (a stack is a granum), surrounded by a fluid called the stroma.
The thylakoid membranes hold chlorophyll, the green pigment that captures light. Chlorophyll absorbs mostly red and blue light and reflects green light, which is why leaves look green.
Carbon dioxide enters the leaf through small pores called stomata, and water reaches the leaf from the roots through the xylem.`,
      `The light-dependent reactions
The first stage of photosynthesis happens in the thylakoid membranes and needs light. Light energy excites electrons in chlorophyll in photosystem II and then photosystem I. The electrons pass along an electron transport chain.
To replace the electrons lost from photosystem II, water molecules are split. This splitting of water by light is called photolysis, and it releases oxygen gas as a by-product.
The energy from the moving electrons is used to pump hydrogen ions into the thylakoid. As the ions flow back out through the enzyme ATP synthase, ATP is made. At the end of the chain the electrons are used to make NADPH. ATP and NADPH carry energy to the second stage.`,
      `The Calvin cycle (light-independent reactions)
The second stage takes place in the stroma and does not use light directly, although it depends on the ATP and NADPH made in the light-dependent reactions.
1. Carbon fixation: the enzyme RuBisCO joins carbon dioxide to a five-carbon sugar called RuBP. The product immediately splits into two molecules of 3-phosphoglycerate (3-PG).
2. Reduction: ATP and NADPH are used to convert 3-PG into a three-carbon sugar called G3P.
3. Regeneration: most of the G3P is used, with more ATP, to rebuild RuBP so the cycle can continue.
For every three turns of the cycle, three molecules of CO2 are fixed and one G3P leaves the cycle. Plants use G3P to build glucose, sucrose and starch.`,
      `Limiting factors
The rate of photosynthesis depends on light intensity, carbon dioxide concentration and temperature. Whichever factor is in shortest supply limits the rate; this is the law of limiting factors. Increasing the other factors will not speed up photosynthesis until the limiting factor is increased.
On a graph of rate against light intensity, the rate rises at first and then levels off (plateaus), because another factor such as CO2 concentration or temperature has become limiting.
Temperature affects the enzymes of the Calvin cycle. The rate increases with temperature up to an optimum, but at very high temperatures the enzymes begin to denature and the rate falls.`,
      `Photosynthesis and respiration
Plants respire all the time, day and night: cellular respiration in the mitochondria breaks glucose down to release energy, using oxygen and producing carbon dioxide and water. Photosynthesis only happens when there is light.
At low light intensity, the oxygen made by photosynthesis can exactly equal the oxygen used in respiration, so there is no net gas exchange. This light intensity is called the compensation point. Above it, the plant releases oxygen overall; below it, the plant takes oxygen in.`,
    ]),
    topics: [
      t("t1", "What photosynthesis is and where", "The overall equation, why photosynthesis matters, and the parts of the chloroplast and leaf involved.", 1, 2),
      t("t2", "Light-dependent reactions", "How light excites electrons, why water is split, and how ATP and NADPH are made in the thylakoids.", 3, 3),
      t("t3", "The Calvin cycle", "Carbon fixation by RuBisCO, reduction to G3P, and regeneration of RuBP in the stroma.", 4, 4),
      t("t4", "Limiting factors and respiration", "Light, CO2 and temperature as limiting factors, and how respiration relates to the compensation point.", 5, 6),
    ],
  },
  {
    id: "sample-supply-demand",
    title: "Supply and Demand",
    subject: "Economics",
    blurb: "Lecture notes: demand, supply, market equilibrium, price controls and elasticity.",
    color: "sun",
    kind: "text",
    pages: pages([
      `Demand and the law of demand
Demand is the quantity of a good that buyers are willing and able to buy at each possible price over a period of time. The law of demand states that, other things being equal (ceteris paribus), when the price of a good rises, the quantity demanded falls, and when the price falls, the quantity demanded rises.
This is why a demand curve slopes downward from left to right. Two effects explain it: the substitution effect (when a good becomes more expensive, buyers switch to cheaper alternatives) and the income effect (a higher price reduces how much buyers can afford with the same income).`,
      `Movements along versus shifts of the demand curve
A change in the good's own price causes a movement along the demand curve, called a change in quantity demanded. A change in any other factor shifts the whole curve, called a change in demand.
Factors that shift demand include: buyers' income (for a normal good demand rises when income rises; for an inferior good demand falls when income rises); the prices of related goods (a rise in the price of a substitute increases demand, while a rise in the price of a complement decreases it); tastes and preferences; expectations about future prices; and the number of buyers in the market.`,
      `Supply and the law of supply
Supply is the quantity of a good that sellers are willing and able to sell at each possible price. The law of supply states that, other things being equal, a higher price leads to a greater quantity supplied, because selling becomes more profitable. The supply curve therefore slopes upward.
As with demand, a change in price moves along the supply curve, while other factors shift it. Supply shifts with the cost of inputs (higher costs reduce supply), technology (better technology increases supply), the number of sellers, sellers' expectations, and taxes or subsidies on production.`,
      `Market equilibrium
The equilibrium price is the price at which the quantity demanded equals the quantity supplied; the matching quantity is the equilibrium quantity. On a graph it is where the demand and supply curves cross.
If the price is above equilibrium, quantity supplied is greater than quantity demanded, creating a surplus; sellers cut prices to sell their extra stock, which pushes the price down. If the price is below equilibrium, quantity demanded is greater than quantity supplied, creating a shortage; buyers compete for the limited goods, which pushes the price up. In both cases the market moves towards equilibrium.`,
      `How equilibrium changes
When demand increases (the demand curve shifts right) while supply stays the same, both the equilibrium price and quantity rise. When demand decreases, both fall.
When supply increases (the supply curve shifts right) while demand stays the same, the equilibrium price falls and the equilibrium quantity rises. When supply decreases, the price rises and the quantity falls.
If demand and supply shift at the same time, the effect on one of the two variables is certain but the effect on the other depends on which shift is larger. For example, if both demand and supply increase, quantity definitely rises, but the price could rise, fall or stay the same.`,
      `Price controls and elasticity
Governments sometimes set prices by law. A price ceiling is a maximum legal price; when it is set below the equilibrium price it causes a shortage, as with rent control. A price floor is a minimum legal price; when it is set above the equilibrium price it causes a surplus, as with a minimum wage in the labour market.
Price elasticity of demand measures how strongly quantity demanded responds to a price change: it equals the percentage change in quantity demanded divided by the percentage change in price. Demand is elastic when the value (ignoring the minus sign) is greater than 1 and inelastic when it is less than 1. Necessities with few substitutes, such as basic medicines, tend to have inelastic demand; luxuries and goods with many substitutes tend to have elastic demand.`,
    ]),
    topics: [
      t("t1", "Demand", "The law of demand, why demand curves slope down, and what shifts demand rather than moving along it.", 1, 2),
      t("t2", "Supply", "The law of supply, the upward-sloping supply curve, and the factors that shift supply.", 3, 3),
      t("t3", "Market equilibrium", "Where demand meets supply, surpluses and shortages, and how shifts change price and quantity.", 4, 5),
      t("t4", "Price controls and elasticity", "Price ceilings and floors, and what price elasticity of demand measures.", 6, 6),
    ],
  },
  {
    id: "sample-ww1-causes",
    title: "Causes of the First World War",
    subject: "History",
    blurb: "Revision notes: the MAIN causes, the alliance system, the Balkans and the July Crisis of 1914.",
    color: "grape",
    kind: "text",
    pages: pages([
      `Overview: the trigger and the long-term causes
The First World War began in the summer of 1914. Its immediate trigger was the assassination of Archduke Franz Ferdinand, heir to the throne of Austria-Hungary, in Sarajevo on 28 June 1914. He was shot by Gavrilo Princip, a Bosnian Serb linked to the Serbian nationalist group known as the Black Hand.
Historians explain why one assassination led to a European war through long-term causes, often remembered as MAIN: Militarism, Alliances, Imperialism and Nationalism. These causes had built up tension between the great powers for decades.`,
      `The alliance system
By 1914 Europe was divided into two armed groups. The Triple Alliance, formed in 1882, linked Germany, Austria-Hungary and Italy. The Triple Entente was built from three agreements: the Franco-Russian Alliance (1894), the Entente Cordiale between Britain and France (1904), and the Anglo-Russian Entente (1907).
The alliances were meant to deter attack, but they also meant that a conflict between two countries could quickly draw in others. In 1914 the alliance system helped turn a local quarrel between Austria-Hungary and Serbia into a general European war. Italy did not join its allies in 1914, and in 1915 it entered the war on the side of the Entente.`,
      `Militarism and the arms race
Militarism means a belief in building strong armed forces and being ready to use them. Before 1914 the great powers expanded their armies and made detailed plans for war.
Britain and Germany competed in a naval arms race. In 1906 Britain launched HMS Dreadnought, a battleship so powerful that it made earlier ships outdated, and Germany responded by building its own dreadnoughts.
Germany's main war plan, the Schlieffen Plan, aimed to defeat France quickly by marching through neutral Belgium, before turning east to fight Russia. Because mobilisation followed strict railway timetables, once a country began to mobilise it was hard to stop.`,
      `Imperialism
Imperialism is the policy of building an empire by taking control of other territories. The European powers competed for colonies, markets and raw materials, especially in Africa and Asia.
Germany, which became a unified country only in 1871, wanted a larger empire to match Britain and France. Two crises over Morocco, in 1905 and 1911, saw Germany challenge French influence there. Both times Britain supported France, which increased distrust between Germany and the Entente powers.`,
      `Nationalism and the Balkans
Nationalism is a strong belief in the interests and independence of one's own nation. In the Balkans, many Slavic peoples wanted independence from Austria-Hungary and the Ottoman Empire, and Serbia hoped to unite the South Slavs. Russia saw itself as the protector of Slavic peoples, an idea known as Pan-Slavism.
In 1908 Austria-Hungary annexed Bosnia, which angered Serbia because many Serbs lived there. The Balkan Wars of 1912–1913 made Serbia larger and more confident. Because of these rivalries, the Balkans were called the "powder keg of Europe".`,
      `The July Crisis
After the assassination, Germany promised Austria-Hungary its full support on 5–6 July 1914, a promise later called the "blank cheque". On 23 July Austria-Hungary sent Serbia an ultimatum with demands designed to be hard to accept. Serbia accepted most but not all of them, and on 28 July Austria-Hungary declared war on Serbia.
Russia began to mobilise to support Serbia. Germany declared war on Russia on 1 August and on France on 3 August, and its armies entered Belgium as the Schlieffen Plan required. On 4 August Britain declared war on Germany, citing the 1839 Treaty of London, under which Britain had promised to protect Belgium's neutrality.`,
    ]),
    topics: [
      t("t1", "The trigger and the MAIN causes", "The assassination in Sarajevo and the four long-term causes historians use to explain the war.", 1, 1),
      t("t2", "The alliance system", "The Triple Alliance and the Triple Entente, and how alliances widened a local conflict.", 2, 2),
      t("t3", "Militarism, imperialism and nationalism", "The naval race and the Schlieffen Plan, the Moroccan crises, and tensions in the Balkans.", 3, 5),
      t("t4", "The July Crisis", "From the blank cheque and the ultimatum to the declarations of war in August 1914.", 6, 6),
    ],
  },
];

/** Wikipedia articles offered on the home shelf. Their topics are made by the AI when a learner adds one. */
export const SUGGESTED: { title: string; subject: string; color: CardColor }[] = [
  { title: "Photoelectric effect", subject: "Physics", color: "bubblegum" },
  { title: "Solar System", subject: "Astronomy", color: "grape" },
  { title: "Chemical bond", subject: "Chemistry", color: "orange" },
  { title: "Human digestive system", subject: "Biology", color: "sun" },
  { title: "French Revolution", subject: "History", color: "sky" },
  { title: "Plate tectonics", subject: "Geography", color: "leaf" },
  { title: "Operating system", subject: "Computer science", color: "bubblegum" },
  { title: "Inflation", subject: "Economics", color: "sky" },
  { title: "Memory", subject: "Psychology", color: "grape" },
];

export function starterMaterial(id: string): Material | null {
  const s = STARTERS.find((x) => x.id === id);
  if (!s) return null;
  return {
    id: s.id,
    title: s.title,
    kind: s.kind,
    source: s.source,
    pages: s.pages,
    topics: s.topics,
    createdAt: Date.now(),
    color: s.color,
    subject: s.subject,
  };
}

export function sampleMaterial(): Material {
  return starterMaterial(SAMPLE_ID)!;
}
