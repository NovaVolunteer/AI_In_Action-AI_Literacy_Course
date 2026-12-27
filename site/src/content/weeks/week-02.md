---
week: 2
section: understand
title: "How text becomes math"
kind: Lecture
summary: "Tokens, embeddings, attention, and temperature: what actually happens between your question and the answer."
skills:
  - "Trace a prompt from text to tokens to prediction"
  - "Explain why the same prompt can give different answers"
  - "Recognize why a confident answer can still be wrong"
slides: true
---

Large language models find statistical patterns in enormous amounts of human writing and reproduce them. This session opens up that process one step at a time.

## From your question to an answer

1. **Tokens.** Text is chopped into common chunks, and each chunk gets an ID number. A token is roughly three-quarters of an English word. This is why models can stumble over counting the letters in “strawberry”: they see chunks, not letters.
2. **Embeddings.** Each token becomes a long list of numbers, like coordinates. Words used in similar ways sit near each other, so distance becomes a measure of meaning.
3. **Attention.** The model weighs how much every other word matters right now. “River” pulls “bank” toward geography; “deposited” pulls it toward finance.
4. **Prediction.** The model gives a probability to every possible next token, picks one, adds it to the text, and runs again.

## Two settings that change the answer

**Temperature** controls how predictable the output is. **Top-p sampling** limits the choice to the most likely tokens. Together they explain why one prompt can produce several different answers.

## Why it matters

A model is trained to produce likely text, not accurate text. Those overlap most of the time, which is what makes the exceptions easy to miss. Our working rule: use AI where you can verify the output.
