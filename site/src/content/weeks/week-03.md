---
week: 3
section: understand
title: "Models, harnesses, and agents"
kind: Lecture
summary: "The model is only one part of the tool you use. Students learn to tell the layers apart."
skills:
  - "Separate the model from the product built around it"
  - "Describe the plan, act, observe loop behind AI agents"
  - "Explain what a context window is and why it has limits"
slides: true
---

Two products can use the same model and behave completely differently. To judge an AI tool, you need to know which layer you’re looking at.

## Three layers people call “AI”

- **The model** is a very large file of numbers. Given text, it returns probabilities for the next token. On its own it has no memory, no tools, and no internet.
- **The harness** is everything around it: the chat window, instructions, conversation history, file access, and safety filters. Much of what feels like product quality lives here.
- **The agent** is a harness with a goal and a loop. It plans, uses a tool, looks at what came back, and repeats until the job is done.

## The context window

This is how much text a model can hold at once: your prompt plus everything written so far. Modern windows hold hundreds of pages, but bigger isn’t free.

## Why it matters

An agent doesn’t just write text for you to read. It changes things: files, databases, code. Small errors can also compound over many steps, which is why people stay in the loop for anything consequential.
