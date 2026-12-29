# IIPA analytics foundation

The P1 FastAPI service provides `GET /health` and `GET /ready`, with the service
name and phase in each JSON response. Readiness means this health-only process
can serve requests. It does not attest to market data, database access, trained
models, or any future analytics capability.

This service needs Python 3.13 and uses an installable `src/` package. It has no
required environment variables, API credentials, datasets, or database connection.
FastAPI's `/docs` and `/openapi.json` describe the two health routes.

From `services/analytics`, create a project-local environment and install:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip==26.2.1
.\.venv\Scripts\python.exe -m pip install -e ".[dev]"
.\.venv\Scripts\python.exe -m uvicorn ifms_analytics.app:app --host 127.0.0.1 --port 8001 --reload
```

On Linux/macOS, replace `.\.venv\Scripts\python.exe` with `.venv/bin/python`.
Use port `8001` locally; stop the process with Ctrl+C. The development command
binds to loopback. Configure deployment binding explicitly if a future approved
deployment requires it.

Run validation from the same directory:

```powershell
.\.venv\Scripts\python.exe -m pytest
.\.venv\Scripts\python.exe -m ruff check .
.\.venv\Scripts\python.exe -m ruff format --check .
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe -m pip_audit --skip-editable --progress-spinner off
```

Direct runtime, development, and build dependencies are pinned in
`pyproject.toml`. Transitive dependencies are resolved by pip during installation.
The development extra also pins patched `certifi` and `filelock` releases so
existing environments do not retain the vulnerable versions found by the audit.
Add a reviewed lock strategy when deployment reproducibility is defined.

Financial and ML endpoints are deferred. Introducing those features requires a
new preflight for their actual dependencies, input validation, authorization,
datasets, and failure behavior.

## Academic sentiment benchmark

Run from this directory in a local Python 3.13 environment. Install the
benchmark dependencies separately from the application and CI environment.

~~~powershell
python -m pip install scikit-learn==1.8.0 numpy==2.4.4 scipy==1.17.1
$env:PYTHONPATH = "src"
$env:OPENBLAS_NUM_THREADS = "1"
python -m ifms_analytics.phrasebank
~~~

The command downloads one checksum-pinned archive in memory from the
[Financial PhraseBank mirror](https://huggingface.co/datasets/takala/financial_phrasebank),
without credentials. No application data goes to the provider. Network errors,
throttling or changed bytes stop the run. The app can still read the
[aggregate report](benchmark.json). Pass an absolute filename as the sole
argument only to retain model parameters in a private, access-controlled
directory outside Git. Never distribute the vocabulary or weights via CI.
No live model is activated by this benchmark.

Credit to Malo, Sinha, Korhonen, Wallenius and Takala,
[Good debt or bad debt](https://arxiv.org/abs/1307.5336). Financial PhraseBank
v1.0 is licensed under [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/).
Keep use noncommercial, credit the authors, identify changes and apply
ShareAlike to shared adaptations.

Version fpb-v1 uses only the 2,264 unanimously human-labeled English sentences.
Case and whitespace normalization removes five duplicates. SHA-256 buckets
group identical alphabetic token sequences across numerical and punctuation
variants. Buckets 0 through 6 train, 7 validates and 8 through 9 test. No
story IDs or dates are available to guarantee story or time separation.
Related stories may overlap. Results cover high-agreement sentences and do
not establish accuracy for Pakistani news, market direction or future periods.

Vectorizers fit only the 1,558 training sentences. Count-based multinomial
naive Bayes wins on macro F1 across 229 validation sentences. Keep this
choice despite higher test scores from the balanced TF-IDF unigram/bigram
logistic model. The test set has 472 examples. Rows are true labels and
columns predictions in report order. Precision, recall and F1 use equal
class weights, with zero for undefined scores. Durations measure fit time
including vectorization and vary by machine. [ProsusAI FinBERT](https://huggingface.co/ProsusAI/finbert)
already trained on PhraseBank, so an independent comparison needs other labels.

## Local headline inference

Use the benchmark command above with an absolute, new private output filename.
Set the API's IIPA_SENTIMENT_MODEL to that file and select a real local news
feed with IIPA_NEWS_MODE. Restart the development API, sign in and open
/intelligence/sentiment. Unset the model path and restart to disable it.

The authenticated GET /api/v1/intelligence/sentiment scores up to 50 canonical
titles from the selected feed without persisting predictions. The isolated
Python worker checks the exact fpb-v1 model digest excluding training durations.
It uses the validation-selected unigram counts and multinomial naive Bayes
weights, abstaining when every token is unknown. The score is an uncalibrated
posterior over sentiment classes. Pakistan-specific accuracy is unknown.
No article text or model parameters are sent to an external provider.
