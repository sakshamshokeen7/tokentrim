/** The intake needs a key, and AI_INTAKE_ENABLED=false turns it off without removing the key. */
export function intakeKey(env: NodeJS.ProcessEnv = process.env): string | null {
  return env.AI_INTAKE_ENABLED === "false" ? null : env.GEMINI_API_KEY || null;
}
