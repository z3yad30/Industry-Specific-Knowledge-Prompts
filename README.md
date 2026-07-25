# Industry-Specific Knowledge Prompts

A vanilla JavaScript web app for generating and evaluating domain-specific prompt templates across marketing, legal, medical, finance, and education.

## Features

- Switch between multiple domains
- Generate prompt-based outputs from a real model endpoint
- Parse JSON, table, and text responses
- Score generations for creativity, relevance, and clarity
- Save API key locally in browser storage
- Review generation history and evaluation results

## Project Files

- index.html — app structure and UI
- style.css — responsive styling
- app.js — app logic, templates, API calls, parsing, and evaluation

## How to Run

1. Open the project folder in a browser, or serve it locally with a simple static server.
2. Enter your API key in the Settings modal.
3. Choose a domain, fill in the required variables, and click Generate.

Example local server:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

## Notes

- The app uses the OpenRouter API endpoint specified in the code.
- API keys are stored in browser localStorage.
- The app is designed for educational and demonstration purposes.
