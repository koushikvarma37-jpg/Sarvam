# Lab Viva Coach

**Live app:** https://lab-viva-coach.vercel.app

Take a photo of your handwritten lab record. The app reads the code, runs it, and tells you if the output you wrote in your record is right.

Built for the Sarvam Year-End Hackathon 2026, Learn a New Skill track.

## The problem

Engineering students in India write every lab program by hand in a record book. Before the exam, they face a viva where the examiner asks about that code.

But nobody checks the handwritten record. A small copying mistake, like a missing colon or a wrong output line, stays there until the examiner finds it.

## Who it is for

- Engineering and diploma students with a lab record and a viva coming up.
- Lab teachers who check many records by hand.

## What it does

1. **Read the page.** Take or upload a photo of a lab record page. Sarvam Document AI reads the handwritten code.
2. **Fix misread lines.** The code opens in an editor with line numbers, so you can fix anything that was read wrong.
3. **Run it.** The Python code runs right in your browser. Type the input values, press Run, and see the real output. Endless loops stop after 5 seconds.
4. **Check the record.** The output you wrote under "Output:" on the page goes into the record checker by itself (or paste it). The app marks every line that does not match the real run.

## Sarvam product used

| Product | What it does here |
|---|---|
| Document AI (Sarvam Vision) | Reads the handwritten code from the photo |

The API key stays on the server. The browser never sees it.

## Run it on your computer

You need Node.js 20 or newer and a Sarvam API key from the Indus dashboard.

```bash
npm install
cp .env.example .env.local   # paste your key in this file
npm run dev                  # open http://localhost:3000
```

Read one photo from the command line:

```bash
npm run read-photo -- path/to/photo.jpg handwritten
```

## Tests

```bash
npm test
```

87 tests cover: cleaning the text Sarvam reads, running Python with real Pyodide (input, errors, exit(), long output, Telugu text), the 5-second limit, splitting a record page into code and written output, the record checker, photo checks, and the Sarvam calls with a fake client. No key is needed to run them.

## How the code is laid out

- `app/page.tsx`: the page you see.
- `app/api/read/route.ts`: sends the photo to Sarvam Document AI and starts a read job.
- `app/api/read/[jobId]/route.ts`: checks the job until the code is ready.
- `lib/extractCode.js`: turns what Sarvam read into clean code (right order, straight quotes, no stray symbols).
- `public/py-worker.js` and `public/run-core.js`: run Python in the browser with Pyodide.
- `lib/compareOutput.js`: the record checker.

## Ideas for later

- A practice viva: questions about your own code, answered by voice.
- Explanations in Telugu, Hindi and other Indian languages.
- C programs, since many labs use C.

## Deploy

Push to GitHub, import the repo in Vercel, and add `SARVAM_API_KEY` in the project's environment variables.
