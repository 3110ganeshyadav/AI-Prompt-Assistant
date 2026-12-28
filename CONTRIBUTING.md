# Contributing

This is an early-stage student project. Feedback from people who try the app is welcome; no external user or contributor community is claimed.

## Try it first
Open the project's hosted demo or download the source and open `index.html` in a browser. Prompt construction does not require a model, account or API key. Review the README for optional AI and local server setup.

## Report a reproducible problem
Open a GitHub issue with the browser/OS, reproducible steps, expected result, actual result and whether you used the offline or optional AI mode. Include only fictional or sanitized example prompts. Never attach credentials, personal records, or private model output.

## Proposed changes
Start with an issue or a clear explanation of a small, focused improvement. Keep the offline workflow operational, avoid mandatory services or API keys, preserve accessible keyboard interactions and provide regression tests for logic changes. Do not submit third-party material unless you are authorized to do so.

The original project code is available under the [MIT License](LICENSE). By submitting code, confirm you have the right to contribute it under that license. Keep applicable third-party notices intact, and document any new dependencies or assets and their licenses. See [Third-party notices](THIRD_PARTY_NOTICES.md).

## Validation
Run the following commands from the repository root:
```sh
node --test tests/prompt.test.js tests/answers.test.js
python -m unittest discover -s tests -v
```
No model download, API key or paid service is required by these automated checks. For UI changes, also try the offline example, custom inputs, history and copy/download controls in a browser; document what you tested.

## Review process
The repository owner reviews proposed changes, verifies the results, and decides whether to merge. Please keep review conversations respectful and focused on the software.