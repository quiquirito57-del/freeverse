# Progress — Milestone 1

## Verified (Linux sandbox)
- Backend: health, hardware snapshot, project create/list/search/update/duplicate/backup/delete, file listing, settings, Ollama status and model listing (reports unavailable honestly when Ollama is absent). 7 pytest tests pass; live server smoke-tested with curl; CORS rejects foreign origins.
- Frontend: TypeScript typecheck and production build pass.

## Not verified
- The UI has not been viewed in a browser or WebView.
- The Tauri shell is an untested scaffold (no Rust toolchain here). Nothing has run on Windows.
- The frontend has no automated tests yet.

## Not implemented
- Milestones 2-10. BuildZero, Image, 3D, Audio, Video, Code and Asset Library are labelled placeholders with no controls.
- No auto-save yet (nothing editable exists yet).

## Agent Desk implementation (not yet verified on this machine)
- Projects may point at an existing software folder. The app keeps its own project directory separate and never deletes the registered folder.
- Added a local Ollama provider adapter and a persistent project task queue. Up to two local workers can generate reviewable unified-diff output at once.
- Added filtered project context and a manual browser-AI handoff packet, including a place to save the other AI's response.
- Workers do not run commands. Applying a reviewed patch requires a separate confirmation, is limited to a selected Git repository root, checks the diff with Git first, and creates a backup of changed existing files. Automatic Chrome control and credit-balance polling are not implemented.
- This machine has not run the backend/frontend build after these edits; Windows/Tauri packaging remains unverified.
