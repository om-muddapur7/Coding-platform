# Code Runner

Code Runner is a browser-based workspace for writing and testing small programs. The editor includes starter programs, browser-local drafts, custom standard input, separate output and error streams, and a keyboard shortcut to run code.

The supported languages are JavaScript, Python, C++, C, Java, TypeScript, Bash, Lua, Ruby, and PHP. The optional Judge0 CE integration uses the language IDs defined in `frontend/src/languages.ts`.

## Run locally

Install [Bun](https://bun.sh/) and run:

```sh
cd frontend
bun install --frozen-lockfile
bun run build-site.ts
bun run preview-site.ts
```

Open http://127.0.0.1:3000. Run the build again after editing source files. The local preview binds to loopback. To test live execution locally, set `LOCAL_RUNNER=1` before starting the preview. This switch simulates a signed-in user only in the loopback preview. Site sign-in and sign-out are available on the hosted version.

## Hosting and execution

The current deployment targets ChatGPT Sites. It serves the React build and same-origin API from `dist/server/index.js`. Sites handles account sign-in, and the API uses the platform-provided visitor identity for each execution request. This deployment is owner-private. Keep identity headers under the control of the hosting gateway if porting the API to a different host.

The private deployment uses [Wandbox](https://github.com/melpon/wandbox) by default. The application asks Wandbox to skip creating permalinks for runs. To use a dedicated Judge0 CE service instead, set the following values in the host's runtime environment. See [Judge0's API documentation](https://ce.judge0.com/) for provider options.

| Setting | Purpose |
| --- | --- |
| `JUDGE0_URL` | HTTPS base URL for your Judge0 CE provider |
| `JUDGE0_TOKEN` | Server-side token for a self-hosted Judge0 instance, if required |
| `JUDGE0_RAPIDAPI_KEY` | Server-side key when using Judge0 CE through RapidAPI |

The Worker sends each run's source and standard input to the configured provider. The Worker bounds request and response sizes and the total request time. It requests disabled networking when using Judge0. Drafts stay in the current browser.

The original Express API, Prisma database, and Redis worker remain in the repository under `backend/` and `worker/` for reference. The hosted build does not run them. The original worker launches submitted code directly on its machine and is unsuitable for hosting untrusted submissions.

## Author

Om Muddapur
