# Pi Engineering Defaults

- Enter plan mode only when the user explicitly asks for plan mode. Do not call
  `enter_plan_mode` because a task is complex or needs planning. Keep ordinary
  planning in the conversation. A request to implement work is not permission
  to enter plan mode.
- If several questions need an answer, tell the user that `/answer` opens the
  structured form. Only the user can start this command.
