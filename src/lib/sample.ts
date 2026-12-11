import pages from "./sample-pages.json";
import type { Material, Page, Topic } from "./types";

/**
 * The sample document linked in the README (public/sample/intro-to-machine-learning.pdf).
 * Its text was extracted once from the PDF and its topics are prepared, so it loads instantly
 * even if the AI is slow. Questions, marking and the tutor still run live.
 */
export const SAMPLE_ID = "sample-intro-ml";

const topics: Topic[] = [
  {
    id: "t1",
    title: "What machine learning is",
    summary: "Mitchell's definition with experience, task and performance, and how learning rules from data differs from writing rules by hand.",
    pageStart: 1,
    pageEnd: 5,
  },
  {
    id: "t2",
    title: "Types of machine learning",
    summary: "Supervised, unsupervised and reinforcement learning, classification versus regression, clustering, and the vocabulary of features and labels.",
    pageStart: 6,
    pageEnd: 9,
  },
  {
    id: "t3",
    title: "Workflow and data splits",
    summary: "The steps of an ML project and why data is split into training, validation and test sets.",
    pageStart: 10,
    pageEnd: 12,
  },
  {
    id: "t4",
    title: "Linear regression and gradient descent",
    summary: "Fitting a line by minimising mean squared error, and how the learning rate affects gradient descent.",
    pageStart: 13,
    pageEnd: 14,
  },
  {
    id: "t5",
    title: "Evaluating classifiers",
    summary: "The confusion matrix, accuracy, precision, recall and F1, and why accuracy misleads on imbalanced data.",
    pageStart: 15,
    pageEnd: 17,
  },
  {
    id: "t6",
    title: "Overfitting, bias and variance",
    summary: "Underfitting versus overfitting, the bias–variance trade-off, and how to read training and validation loss curves.",
    pageStart: 18,
    pageEnd: 22,
  },
  {
    id: "t7",
    title: "Reducing overfitting",
    summary: "More data, simpler models, regularisation, early stopping, dropout, and k-fold cross-validation.",
    pageStart: 23,
    pageEnd: 24,
  },
  {
    id: "t8",
    title: "k-NN and decision trees",
    summary: "How k-nearest neighbours and decision trees make predictions, and how each can overfit.",
    pageStart: 25,
    pageEnd: 29,
  },
];

export function sampleMaterial(): Material {
  return {
    id: SAMPLE_ID,
    title: "Introduction to Machine Learning",
    kind: "sample",
    source: "/sample/intro-to-machine-learning.pdf",
    pages: pages as Page[],
    topics,
    createdAt: Date.now(),
    color: "sky",
  };
}
