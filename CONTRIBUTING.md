# Contributing — Git workflow for Team SafeDrive-04

Every change reaches `main` through a pull request reviewed by a teammate.
These are the exact terminal commands for the daily cycle (PowerShell, Git Bash or the VS Code terminal).

---

## 1. One-time setup (each member, each computer)

```bash
# Use the SAME email as your GitHub account, or your commits will not be linked to you
git config --global user.name  "Your Full Name"
git config --global user.email "the-email-on-your-github-account@example.com"

# Check
git config --global --list
```

Clone the repository:

```bash
cd "C:\path\where\you\keep\projects"
git clone https://github.com/AshrafAwwad96/safedrive-04.git
cd safedrive-04
```

The first push opens a GitHub sign-in window in the browser. Sign in with your own account.

Backend setup after cloning: see [`backend/README.md`](backend/README.md) (user secrets, run with F5).

---

## 2. Start a ticket

1. Open the issue on GitHub, assign it to yourself, and move its card to **In Progress** on the project board.
2. Get the latest `main` and create a branch named after the issue:

```bash
git checkout main
git pull origin main
git checkout -b feature/<issue-number>-<short-name>
# example: git checkout -b feature/4-create-accounts
```

Branch names:

| Type | Pattern | Example |
| --- | --- | --- |
| New feature | `feature/<issue>-<name>` | `feature/19-trip-score` |
| Bug fix | `fix/<issue>-<name>` | `fix/47-dismissed-event-score` |
| Documentation | `docs/<issue>-<name>` | `docs/34-readme-setup` |

---

## 3. Commit while you work

Commit small and often — at least once on every day you work.

```bash
git status                      # see what changed
git add <file-or-folder>        # stage specific files (avoid "git add ." if unsure)
git commit -m "feat: add trip score calculation service (#19)"
```

Commit message format: `<type>: <what changed> (#<issue>)`

| Type | Use for |
| --- | --- |
| `feat` | new behaviour |
| `fix` | bug fix |
| `refactor` | code change without new behaviour |
| `docs` | README, comments, documentation |
| `chore` | setup, configuration, packages |
| `test` | tests |

Never commit: `bin/`, `obj/`, `node_modules/`, `.vs/`, `appsettings.Development.json`, passwords, keys,
connection strings. The `.gitignore` already blocks most of these — check `git status` before committing.

---

## 4. Push and open a pull request

```bash
git push -u origin feature/<issue-number>-<short-name>    # first push of the branch
git push                                                  # later pushes
```

Then on GitHub:

1. Click **Compare & pull request**.
2. Title: same as the issue, for example `FR-01 Admin creates accounts with a temporary password`.
3. Description: what changed, how to test it, a screenshot for UI changes, and the line `Closes #<issue>`.
4. Add a teammate as **Reviewer** and move the card to **In review**.

---

## 5. Review and merge

- The reviewer pulls the branch, runs it, leaves at least one comment, then approves:

```bash
git fetch origin
git checkout feature/<issue-number>-<short-name>
```

- After approval, the author clicks **Merge pull request** (never merge your own PR without a review).
- Delete the branch on GitHub, then clean up locally:

```bash
git checkout main
git pull origin main
git branch -d feature/<issue-number>-<short-name>
```

The issue closes automatically (because of `Closes #<issue>`) and the card moves to **Done**.

---

## 6. Keep your branch up to date

If `main` changed while you were working:

```bash
git checkout main
git pull origin main
git checkout feature/<issue-number>-<short-name>
git merge main
# fix any conflicts, then:
git add <fixed-files>
git commit
git push
```

---

## Rules

- Never push directly to `main`, and never force-push (`git push --force`).
- Each member commits their own work from their own account. For pair programming, add this last line
  to the commit message: `Co-authored-by: Partner Name <partner-github-email@example.com>`
- One issue = one branch = one pull request.
- If a secret is committed by mistake, tell the team leader and the instructor and change the secret —
  deleting the file does not remove it from Git history.
