<div align="center">

# ⚡ Code Runner

### Write, run, and test code in your browser

Choose from ten languages, start from a working example, and see output and errors alongside your code.

[Live Demo](https://coding-platform-backend-ruby.vercel.app/) • [Report Bug](https://github.com/om-muddapur7/Coding-platform/issues) • [Request Feature](https://github.com/om-muddapur7/Coding-platform/issues)

</div>

---

## 📖 Overview

Code Runner is a browser-based coding workspace for testing snippets and practicing programming. Sign in with email through Clerk, choose a language, and run code with your own input. Each language has a starter program and its own browser draft. When Supabase is configured, you can save a private cloud copy and load it on another device.

## ✨ Features

- Ten languages, up from C++, JavaScript, and Python in the original version
- Starter programs, per-language browser drafts, and optional cloud copies saved to your account in Supabase
- Custom standard input, program output, compiler diagnostics, and runtime errors
- Clerk email sign-in and account controls

## 🎨 Coding Workspace

The redesigned dark workspace places the editor beside the console on wider screens and stacks the panels on smaller screens.

| Panel | What you can do |
| --- | --- |
| **Editor** | Choose a language, edit its starter file with line numbers, and use **Reset code** to restore the sample. Switching languages keeps your draft for each one. |
| **Cloud drafts** | Once signed in, use **Save to cloud** to store a copy of the current language and **Load cloud copy** to retrieve it on another device. |
| **Console** | Follow the run status and switch between **Output** and **Errors**. When a run produces errors and no standard output, the console opens the **Errors** tab automatically. |
| **Standard input** | Enter the text your program should read during the next run. |

To try the workspace, sign in, keep **JavaScript** selected, and click **Run code**. You can also press **Ctrl+Enter** on Windows or Linux or **⌘+Enter** on macOS while editing. The starter prints `Hello, world!` in **Output**.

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

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Bun](https://img.shields.io/badge/Bun-231F20?style=for-the-badge&logo=bun&logoColor=white)
![Clerk](https://img.shields.io/badge/Clerk-6C47FF?style=for-the-badge&logo=clerk&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-181818?style=for-the-badge&logo=supabase&logoColor=3ECF8E)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

- **Frontend** · React, TypeScript, CSS, and Bun
- **Hosting and authentication** · Vercel static hosting and Node.js Functions with Clerk authentication
- **Data backend** · Supabase Postgres with per-account row-level security
- **Code execution** · Wandbox by default, with an optional server-side Judge0 CE integration

## 🏗️ Architecture

```mermaid
flowchart LR
    User --> Workspace["React workspace on Vercel"]
    Workspace <-->|Email sign-in| Clerk
    Workspace -->|Public app configuration| Session["Vercel /api/session"]
    Workspace <-->|Private cloud drafts| Supabase["Supabase Postgres with RLS"]
    Workspace <-->|Default code execution| Wandbox
    Workspace -->|Optional execution| Runner["Vercel /api/run"]
    Runner -->|Verify session| Clerk
    Runner <--> Judge0["Judge0 CE"]
```

## ⚡ How It Works

1. Sign in with email to unlock code execution.
2. Choose a language, edit its starter program, and add any standard input.
3. Select **Run code**, then read the result in **Output** or **Errors**. Wandbox runs by default and the app does not request a permalink.
4. Use **Save to cloud** when you want to keep a copy in your account.

With Judge0 CE configured, the Vercel Function verifies the Clerk session token, submits the program, and polls for the result.

## 📁 Project Structure

```text
.
├── frontend/
│   ├── src/
│   │   ├── App.tsx          # Editor, console, and sign-in controls
│   │   ├── languages.ts     # Language metadata and starter programs
│   │   ├── cloud-drafts.ts  # Supabase requests with Clerk session tokens
│   │   └── wandbox.ts       # Default execution client
│   ├── build-site.ts        # Builds the hosted application
│   └── preview-site.ts      # Runs the local preview
├── server/
│   ├── auth.ts             # Clerk session verification
│   ├── clerk-origin.ts     # Clerk Frontend API origin for the page security policy
│   └── index.ts            # Session API and Judge0 integration
├── api/index.ts            # Vercel Function entry point
├── supabase/migrations/    # Private draft table and row-level security policies
├── backend/                # Original Express API and Prisma schema
├── worker/                 # Original Redis-backed execution worker
├── vercel.json             # Build output, API routing, and response headers
└── .env.example            # Authentication, storage, and runner settings
```

The original Express, PostgreSQL, Prisma, and Redis implementation is kept for reference. The original worker launches programs directly on its machine and is unsuitable for running untrusted submissions.

## ⚙️ Local Setup

Install Node.js 24 and [Bun](https://bun.sh/), then clone and start the upgraded branch.

```sh
git clone --branch upgrade/coding-workspace https://github.com/om-muddapur7/Coding-platform.git
cd Coding-platform
npm ci
npm ci --prefix frontend --ignore-scripts
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). To run code locally, start the preview with `LOCAL_RUNNER=1`. If the preview is already running, stop it before restarting with one of the commands below. This setting simulates a signed-in session on your machine.

**PowerShell**

```powershell
$env:LOCAL_RUNNER = "1"
npm run dev
```

**Bash or Zsh**

```sh
LOCAL_RUNNER=1 npm run dev
```

Run `npm run build` from the repository root to generate the static site in `dist/client`.

## 🚀 Deploy to Vercel

1. Import this GitHub repository in Vercel. Use the repository root and select **Other** as the framework preset. If this work is only on `upgrade/coding-workspace`, deploy that branch or merge it before deploying from `main`. The repository's `vercel.json` supplies the build and output settings.
2. In [Clerk Dashboard](https://dashboard.clerk.com/), create or open the Clerk application. Under **User & authentication → Email**, enable email sign-up, email verification at sign-up, and email sign-in with a verification code. Disable GitHub sign-in under **SSO connections** if it was enabled.
3. Copy the matching Clerk keys from **API keys** into **Vercel → Project Settings → Environment Variables** and redeploy. The secret key stays on the server.

| Variable | Value |
| --- | --- |
| `CLERK_PUBLISHABLE_KEY` | Clerk publishable key. It determines the Frontend API host allowed by the browser. |
| `CLERK_SECRET_KEY` | Clerk secret key for the same instance. |
| `CLERK_ALLOWED_ORIGINS` | Optional comma-separated origins for the Judge0 API. By default the API uses Vercel's deployment domains or the local preview origins. |

For live Clerk keys, configure the production domain in Clerk. Configure restricted sign-up or invitations in Clerk if the workspace is for a limited audience. You can test sign-in locally by putting the Clerk development keys in the root `.env.local` and running `npm run dev`.

## ☁️ Supabase cloud drafts

1. Create or select a Supabase project. Connect the same Clerk instance in **Supabase → Authentication → Third-Party Auth**. Complete [Clerk's Supabase integration](https://supabase.com/docs/guides/auth/third-party/clerk), which enables the `authenticated` role in Clerk session tokens.
2. Apply [the draft migration](supabase/migrations/20261203000000_code_drafts.sql) in the project's SQL Editor or through your Supabase migrations workflow. Each draft belongs to one Clerk account and language.
3. Add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` to the same Vercel environment as the Clerk keys and redeploy. The browser uses the publishable key and the signed-in user's Clerk token. The page build uses the configured project URL for its Content Security Policy.

Cloud saves are explicit, so edits stay in the current browser until you select **Save to cloud**.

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
