/**
 * Makes `__()` a global, as it is in the Vue app (window.__). Imported once from the
 * root layout (server) and the providers (browser), so both runtimes have it.
 */
import { translate } from './translate'

globalThis.__ = translate
