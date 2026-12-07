import type { Hooks, Plugin, PluginModule } from "@opencode-ai/plugin"
import { resolveOptions } from "./config.js"
import {
  SESSION_HOOK_NAMES,
  buildSessionContextInjector,
  buildSystemTransformHandler,
  type SessionContextInput,
} from "./server/system-transform.js"

/**
 * opencode <= 1.x plugin contract: default export `{ server: (input, options) => Hooks }`.
 * The system prompt is edited through the `experimental.chat.system.transform` hook.
 */
const server: Plugin = async (_input, options) => {
  const opts = resolveOptions(options)
  if (!opts.enabled) return {}

  const hooks: Hooks = {}
  if (opts.systemPrompt) {
    hooks["experimental.chat.system.transform"] = buildSystemTransformHandler(opts.locale)
  }
  return hooks
}

/**
 * opencode >= 2.4 plugin contract (packages/plugin/src/promise/plugin.ts):
 * default export `{ id, setup(context) }`. `setup` registers hooks on the
 * session domain instead of returning a Hooks object, and the plugin options
 * arrive on `context.options`.
 *
 * These types are structural on purpose: the 2.4 plugin SDK types are not
 * published under `@opencode-ai/plugin` yet, so we avoid depending on them.
 */
interface OpenCodeV2Session {
  hook(
    name: string,
    callback: (input: SessionContextInput) => void,
    options?: unknown,
  ): Promise<unknown>
}
export interface OpenCodeV2Context {
  options?: Record<string, unknown>
  session: OpenCodeV2Session
}

export const setup = async (ctx: OpenCodeV2Context): Promise<void> => {
  const opts = resolveOptions(ctx?.options)
  if (!opts.enabled || !opts.systemPrompt) return

  const inject = buildSessionContextInjector(opts.locale)
  for (const name of SESSION_HOOK_NAMES) {
    await ctx.session.hook(name, inject)
  }
}

/**
 * Dual-export module, compatible with both loader generations:
 * - opencode <= 1.x reads `mod.server` (extra keys ignored).
 * - opencode >= 2.4 validates `mod.id` + `mod.setup` / `mod.effect`.
 */
const mod = {
  id: "opencode-zh-plugin",
  server,
  setup,
} as unknown as PluginModule

export default mod
export { server }
