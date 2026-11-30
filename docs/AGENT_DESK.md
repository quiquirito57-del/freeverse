# Agent Desk

## Set up a local worker

1. Install and start Ollama on this computer.
2. Download a code-capable model yourself (for example, with `ollama pull <model>`). FREEVERSE never downloads a model automatically.
3. Start the backend and frontend using the development commands in the main README.
4. In Projects, create a project and optionally enter the full path to an existing software folder.
5. Open Agent Desk, select the project, choose an installed Ollama model, add tasks, then start one or more queued tasks. At most two workers run at once.

Workers read a limited set of text files. Common secret files, dependency/build folders, and symlinks are excluded. A worker returns a suggested unified diff; it does not execute commands or edit project files itself.

## Use another AI in Chrome

Choose **Manual handoff to a browser AI**, add the task, and choose **Copy handoff**. Confirm that you want the project context copied, paste it into an AI service you choose, then paste its reply back into the task. The selected AI website may receive the code you send it.

This is a manual fallback. FREEVERSE cannot see another provider's credit balance or safely control every AI website through a general browser API. Local Ollama work does not use cloud credits.

## Apply a suggested patch

1. Open **Review AI output** and inspect the change.
2. Patch apply is available only when the selected folder is the root of a Git repository.
3. Choose **Apply patch…** and confirm. FREEVERSE checks the diff with Git and backs up changed existing files before applying it.

If Git rejects the patch or the output is not a unified diff, download the output and apply it manually. The app never runs project build, test, install, or shell commands.
