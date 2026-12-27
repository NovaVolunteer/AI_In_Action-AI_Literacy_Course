---
week: 6
section: understand
title: "Open models, closed models, and your own laptop"
kind: Lecture
summary: "Who controls the model, what that means for your data, and how to run one yourself."
skills:
  - "Compare open-weight and closed-weight models for a given need"
  - "Run an AI model locally with Ollama"
  - "Use zero-shot and few-shot prompting"
slides: true
---

Who controls the model affects privacy, cost, and whether your results can be repeated.

## Open weight or closed weight?

- **Open-weight models** can be downloaded and run on your own hardware. Your data stays with you, and you can keep the exact version you tested. You supply the equipment and the know-how.
- **Closed-weight models** are reached through an app or a service. They’re usually the most capable and need no setup, but your data goes to a third party, and the model can change or be retired.

“Open weight” isn’t the same as “open source.” You usually get the finished numbers, not the training data or the code.

## Start with the simplest thing that works

Most tasks can be solved with better prompting. If the model lacks knowledge, give it the right documents. Tuning a model is needed less often, and training one from scratch almost never.

## In class

Students run a model on their own machines with Ollama and compare asking cold (zero-shot) with giving a few examples first (few-shot).
