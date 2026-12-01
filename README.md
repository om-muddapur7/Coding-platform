# 🚀 Online Code Runner

Online Code Runner is a LeetCode-inspired workspace for writing and running code in ten programming languages. Start from a sample, add standard input, and see program output and errors in the browser.

**Live app** · [Code Runner](https://om-coding-platform.goofydog.chatgpt.site/) is hosted privately on ChatGPT Sites. The site owner can open it with their ChatGPT account.

## ✨ Features

- Responsive editor with line numbers and a starter program for each language
- Drafts saved per language in the current browser
- Custom standard input and separate **Output** and **Errors** tabs
- Execution status and a **Ctrl / ⌘ + Enter** shortcut to run code
- ChatGPT sign-in and sign-out on the hosted app

## 💻 Supported Languages

| Language | Default compiler or runtime |
| --- | --- |
| Bash | Bash |
| C | GCC |
| C++ | GCC |
| Java | OpenJDK |
| JavaScript | Node.js |
| Lua | Lua |
| PHP | PHP |
| Python | CPython |
| Ruby | Ruby |
| TypeScript | TypeScript |

## 🛠️ Tech Stack

- **Frontend** · React, TypeScript, CSS, and Bun
- **Hosting and authentication** · ChatGPT Sites with a Worker that serves the app and its same-origin API
- **Code execution** · Wandbox by default, with an optional server-side Judge0 CE integration

## 🏗️ Architecture

```text
ChatGPT Sites
  └─ Worker serves the React app and GET /api/session
       └─ Signed-in coding workspace
            ├─ Browser → Wandbox → Console
            └─ Browser → POST /api/run → Judge0 CE → Console (optional)
```

1. Choose a language, edit its starter program, and add any standard input.
2. Select **Run code** to send the program and its input to the execution provider.
3. Read the result in the console. With the default Wandbox integration, the browser sends the request directly without creating a permalink.
4. When Judge0 CE is configured, the Worker checks the signed-in session, submits the program, and polls for the result.

## 📁 Project Structure

```text
.
├── frontend/
│   ├── src/
│   │   ├── App.tsx          # Editor, console, and sign-in controls
│   │   ├── languages.ts     # Language metadata and starter programs
│   │   └── wandbox.ts       # Default execution client
│   ├── build-site.ts        # Builds the hosted application
│   └── preview-site.ts      # Runs the local preview
├── server/
│   └── index.ts            # Hosting Worker, session API, and Judge0 integration
├── backend/                # Original Express API and Prisma schema
├── worker/                 # Original Redis-backed execution worker
├── .openai/hosting.json    # ChatGPT Sites hosting configuration
└── .env.example            # Optional provider settings
```

The original Express, PostgreSQL, Prisma, and Redis implementation is kept for reference. The original worker launches programs directly on its machine and is unsuitable for running untrusted submissions.

## ⚙️ Local Setup

Install [Bun](https://bun.sh/), then clone and start the upgraded branch.

```sh
git clone --branch upgrade/coding-workspace https://github.com/om-muddapur7/Coding-platform.git
cd Coding-platform/frontend
bun install --frozen-lockfile
bun run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). To enable code execution in the loopback preview, set `LOCAL_RUNNER=1` before starting it. This simulates a signed-in session locally.

**PowerShell**

```powershell
$env:LOCAL_RUNNER = "1"
bun run dev
```

**Bash or Zsh**

```sh
LOCAL_RUNNER=1 bun run dev
```

Run `bun run build` from `frontend/` to generate the deployment Worker at `dist/server/index.js` in the repository root.

## 🔑 Optional Judge0 Configuration

The default Wandbox integration requires no API key. To use a dedicated [Judge0 CE](https://ce.judge0.com/) service, set the following in the hosted site's runtime environment. For local testing, set them in your shell before starting the preview.

| Variable | Purpose |
| --- | --- |
| `JUDGE0_URL` | HTTPS base URL of the Judge0 CE service |
| `JUDGE0_TOKEN` | Authentication token if required by your Judge0 instance |
| `JUDGE0_RAPIDAPI_KEY` | API key if using Judge0 through RapidAPI |

Drafts stay in the current browser. Running a program sends its code and standard input to the selected provider.

## 🔮 Future Improvements

- Saved submission history
- Syntax highlighting and multiple-file editing
- Test case management and judging against hidden cases
- Leaderboards

## 📄 License

This project is licensed under the MIT License.

## 👤 Author

**Om Muddapur**

If you found this project helpful, consider giving it a ⭐ on GitHub.
