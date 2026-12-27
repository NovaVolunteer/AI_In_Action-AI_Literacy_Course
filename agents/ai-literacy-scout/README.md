# AI literacy scout

An agent that reads about AI literacy each morning, writes a short brief, and keeps a sourced knowledge base. It runs on Anthropic's Managed Agents service (beta), not on your computer.

"Training" here means building up notes. The underlying model doesn't change; the agent reads its notes at the start of each run and adds to them.

**Status: defined, not running.** Nothing has been created in an Anthropic account, and the schedule is off.

| File | What it sets |
| --- | --- |
| `agent.md` | What the agent looks for, its rules, and its tools |
| `deployment-daily.yaml` | The daily task, quality checklist, spending limit, and schedule |
| `memory_store-knowledge.yaml` | The knowledge base |
| `environment.yaml` | Where it runs |

## Turn it on

1. Install the `ant` command-line tool, 2.18.0 or later: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
2. Sign in with a Claude Console account: `ant auth login   # or set ANTHROPIC_API_KEY`
3. From the top folder of this repository, preview and then create it:

   ```sh
   ant apply --dry-run -v agents/ai-literacy-scout/deployment-daily.yaml
   ant apply agents/ai-literacy-scout/deployment-daily.yaml
   ```

4. Commit the `claude-lock.json` file this creates. It holds the IDs of what was created.
5. Start one test run, using the deployment ID from `claude-lock.json`, and read the brief:

   ```sh
   ant beta:deployments run --deployment-id <deployment ID>
   ```

6. If the brief is useful, uncomment `schedule` in `deployment-daily.yaml` and repeat step 3.

## Cost

Each run is limited to about $2 at list price, so a daily schedule could cost up to roughly $60 a month. Change `budget` to raise or lower the limit. A run that reaches the limit stops, possibly before its brief is finished.

## Before the knowledge base feeds the public topic board

The notes come from the open web and can contain mistakes. Review them before the topic reviewer uses them.
