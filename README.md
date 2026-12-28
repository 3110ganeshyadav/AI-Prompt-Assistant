# AI Prompt Assistant

Turn a short question into a structured prompt, compare two answers and decide what to ask next. The prompt builder works offline. A model is optional.

**Ganesh Yadav** · Prompt Engineering & ChatGPT · Community Service Project (mini project)

[Open the live prompt builder](https://prompt-assistant-csp-7vx4.earlychutney512.chatgpt.site/) · [Run it offline](#run-without-installation)

![Prompt Builder turning a Java inheritance question into instructions for a computer science tutor](docs/demo.png)

## Try the example

1. Choose **Code → Download ZIP** on GitHub. Extract the archive and open **index.html**.
2. Enter `Explain inheritance in Java.` Select **Computer science tutor**, **Beginners** and **Code & notes**.
3. In **Context**, enter `Use Animal and Dog classes. Show what the program prints.` Select **Generate prompt**.
4. Switch between **Original** and **Generated**. Before running either prompt, check which one specifies the audience, example and expected output.

See the [Windows quick start](START_HERE.txt) and [presentation guide](VIVA.txt).

## Run without installation

Extract the entire ZIP, keep the files together and open **index.html** in a modern browser. The CSS, JavaScript, illustrations and fonts are included. No build process or API key is required. Internet access is optional for the core application.

## Generate an answer

1. Type a task in **Prompt Builder**. Try “Java lo inheritance ante enti?” and set the audience and format. Choose **Generate prompt**. Alternatively paste an existing request into **Improve Prompt** and refine it.
2. Read the selected prompt. **Generate answer** uses that exact version as the user message. A ready model runs immediately. If **Enable AI** opens, select **Download & generate** to load Qwen and run the prompt in one step. No manual paste or API key is needed.
3. Use **Stop generation** to cancel or wait for the result. You can copy, download, regenerate or review the answer. Check factual claims against a textbook or a reliable source before using them.
4. For a comparison, select **View prompt**, switch to **Original**, then **Generate answer** and **Compare answers**. The review checklist records your judgment. Select the criteria you verified and add a note. **Create follow-up** prepares an instruction for further revision.
5. To choose another model, use **Answer options**. If an offline example appears, select **Use an AI model** for a fresh response.

## Answer options

| Option | How it works |
| --- | --- |
| Qwen2.5 · 0.5B | Runs a quantized model in a browser worker via Transformers.js 3.8.1 and WebAssembly. Allow about 550 MB over Wi-Fi. jsDelivr supplies the runtime and Hugging Face supplies the model. The app passes the prompt to the local worker. Keep the tab open to reuse the loaded model. Browser storage may save some files between visits. |
| Browser AI | Uses the browser's own language model when available. The browser may request a separate, larger download. |
| Local Ollama | Uses a locally installed model via the optional Python launcher below. |
| Offline example | Unchanged templates can show a labeled prewritten answer when a model is unavailable. Use **Try example → Generate prompt → Answer options → Compare sample answers** for the two prewritten review examples. |
| Extractive summary | For a summary with supplied source text, the offline tool selects key sentences from the input. It does not write new sentences. |
| External chat | Optional. Copy the prompt and open ChatGPT from **Answer options**. You decide what to paste and send. The app has no access to your ChatGPT conversations. |

The prompt builder and improver use JavaScript rules. A separate model generates the answer. The app displays the answer source. Qwen works best on short English tasks and can make factual mistakes. This version limits its inputs to 3,500 tokens including instructions and its answers to 480 new tokens. Long answers may end early. If your browser restricts downloads from a file URL or your phone runs out of memory, try the hosted app on a laptop or launch the local server below.

## Optional Python and Ollama setup

Use this option for an installed Ollama model. To serve the app locally for Qwen, install Python only and go to step 3. Model files, Python and Ollama are separate installations. Use a model that fits your laptop and keep sufficient free storage. The initial model download requires internet access.

1. Install [Python](https://www.python.org/downloads/) 3.10 or newer and [Ollama](https://ollama.com/download) from their official websites. Start Ollama. No pip packages are needed.
2. If you already have a local text model, check it with `ollama list`. Otherwise choose a small, locally runnable text model. For example, run `ollama pull llama3.2:1b` in a terminal. Review the model license before use.
3. On Windows, open the extracted folder, click the File Explorer address bar, enter `cmd` and press Enter. Run `py local_ai.py` or `python local_ai.py`. On macOS or Linux run `python3 local_ai.py` in that folder.
4. Keep the terminal open. The launcher opens [the local application](http://127.0.0.1:8765/). Use this tab to access Ollama. The static hosted site and the direct file do not connect to this server.
5. Generate a prompt, click **Answer options**, choose a model and click **Generate with Ollama**. Read the result, then click **Review answer**.
6. Press Ctrl + C in the terminal to stop. If the port is busy, run `py local_ai.py --port 8766`. Use `--no-browser` to skip automatic browser launch.

The optional launcher binds to the loopback address only. It serves a fixed list of project assets. It reads model names from the local Ollama endpoint and forwards one generation request at a time. Choose a locally installed model, avoid remote aliases and check your Ollama configuration before using sensitive data. Stopping a request closes the browser's wait. The model may finish its current work before accepting the next request.

## Files and design

| File | Responsibility |
| --- | --- |
| `index.html` | App shell and script loading order |
| `styles.css` | Responsive layout, focus indicators, light and dark themes |
| `engine.js` | Input validation, task detection, rules, prompt assembly, review metrics and follow-up generation |
| `templates.js` | Twelve editable templates and two clearly labeled sample answers |
| `answers.js` | Model selection, browser worker, streamed text, cancellation and requests to local Ollama |
| `offline.js` | Exact template examples and extractive sentence selection |
| `app.js` | UI events, navigation, storage, clipboard, text downloads and response options |
| `icons.js` and `assets/` | Local vector artwork, line icons and DM Sans under the included SIL Open Font License |
| `local_ai.py` | Optional local HTTP server and Ollama adapter using the Python standard library |
| `tests/` | Automated JavaScript and Python checks |

## Data and limitations

- The app uses the browser profile's local storage for up to 60 distinct history entries, saved prompts and settings. This includes supplied source text. History can be paused. Clearing history preserves bookmarks, which can be removed separately.
- Storage is isolated by origin. The hosted site, a file opened from disk and the Python server can each have a different history. Private browsing, file URLs and restrictive browser settings can limit persistence. Export anything important before leaving.
- Answers, reviews and unsaved drafts are held in memory. Download anything you need before refreshing. Do not paste passwords, personal records or confidential source material.
- Keyword inference supports English and a small set of common Telugu phrases typed in English letters. Set the task type manually when needed. A language selection changes the requested answer language. It does not translate the app interface.
- Check the final text for conflicting requirements, especially when you paste long instructions. Model output quality and input limits depend on your chosen model.

## Tests

From the extracted folder, use Node.js 18 or newer for the JavaScript checks and Python 3.10 or newer for the optional launcher tests.

```sh
node --test tests/prompt.test.js tests/answers.test.js
python -m unittest discover -s tests -v
```

The first command checks prompt rules, templates, model selection, prompt transfer, offline answers and cancellation. The second sends requests through the Python handler in memory and uses simulated Ollama responses. These tests do not download models or make paid requests. Verify a live model separately on the computer that will run the demo.

## License and contributions

The project's original software and associated documentation are available under the [MIT License](LICENSE). You may use, modify and redistribute the original code under its terms, including retaining the required notices. Third-party fonts and optional external models or runtimes are not relicensed; see [third-party notices](THIRD_PARTY_NOTICES.md).

This is an early-stage student project. Try the app, report reproducible problems, or propose a small improvement using the [contributing guide](CONTRIBUTING.md) and [feedback roadmap](docs/feedback-and-roadmap.md). Please do not share private prompts or credentials in issues.

## Official references

- [Transformers.js installation](https://huggingface.co/docs/transformers.js/v3.8.1/en/installation)
- [Qwen2.5 0.5B ONNX model](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct)
- [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api)
- [Ollama model listing](https://docs.ollama.com/api/tags)
- [Ollama generation](https://docs.ollama.com/api/generate)
