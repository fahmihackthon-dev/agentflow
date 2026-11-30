# PUSH.md — AgentFlow: create repo, push, deploy

Repo target (public, account `fahmihackthon-dev`):
- Repo: `agentflow`
- Live URL after Pages: `https://fahmihackthon-dev.github.io/agentflow/`

## 1. Create the repo (browser, GitHub already logged in)

1. Open `https://github.com/new`
2. Repository name: `agentflow`
3. Description: `AgentFlow — Multi-agent task orchestrator: Researcher, Coder and Reviewer agents working in parallel. Zyrelyx Global AI Hackathon.`
4. Visibility: **Public**
5. Do NOT tick Add a README / .gitignore / license (repo must start empty)
6. Create repository

## 2. Push the code

From the parent agent, use the GitHub connector `push_files` (same flow as
kiroween / studybuddy-ai / cmc-pulse — it worked, no 403 on fresh repos).
Push these files from `~/workspace/hackathon/agentflow/` to branch `main`:

- `index.html`, `styles.css`, `app.js`, `README.md`, `PUSH.md`, `.gitignore`

Verify with `get_file_contents` that all 6 files exist on GitHub.

## 3. Enable GitHub Pages (browser)

1. Open `https://github.com/fahmihackthon-dev/agentflow/settings/pages`
2. Source: **Deploy from a branch**, Branch: **main**, folder: **/ (root)**
3. Save, wait ~60 s, then open `https://fahmihackthon-dev.github.io/agentflow/`
   and confirm the app loads (not a 404).

## 4. Submit to Zyrelyx (Devpost)

- Hackathon: https://zyrelyx-global-ai-hackathon.devpost.com/
- Deadline: 7 Dec 2026 12:00 WIB — solo verified: individually or in teams of up to 4. Submissions open 1 Dec 12:00 WIB, judging 8-12 Dec, winners 13 Dec.
- Submission needs: public repo link, live demo URL, description, demo video.
