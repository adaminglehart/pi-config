# Pi Engineering Defaults

- Enter plan mode only when the user explicitly asks for plan mode. Do not call
  `enter_plan_mode` because a task is complex or needs planning. Keep ordinary
  planning in the conversation. A request to implement work is not permission
  to enter plan mode.
- If several questions need an answer, tell the user that `/answer` opens the
  structured form. Only the user can start this command.

## Tool output

- Search large files first. Use `read` with `offset` and `limit` to inspect
  the relevant sections.
- In Codemode, use `.filter()`, `.slice()`, or aggregation before `text()` or
  `return`. Use `store()` and `load()` to reuse small, non-sensitive results.
- For a Codemode batch that can produce large results, put this on the first
  line: `// @options: {"max_output_tokens": 3000}`. Increase the budget when
  the task requires more output.
- Do not return the same excerpts through multiple tools. Always re-read files
  before editing and read required documents in full.
- Save complete build, test, and vet output and preserve the exit status.
  Return a summary and relevant diagnostics instead of full success logs.
